/**
 * Task board adapter: registers the hub as a task-board extension (apiVersion
 * 1) and mirrors every pipeline instance onto one board card. No board UI is
 * reimplemented and no board file is written directly.
 * @module dsh-collab-hub/board-adapter
 */
import { getService } from './capabilities.js';
import { errorMessage } from './util.js';

const DEFAULT_EXTENSION_ID = 'collab-hub';

export class BoardAdapter {
    constructor({ ctx, logger, service, extensionId = DEFAULT_EXTENSION_ID, retryMs = 10_000 }) {
        this.ctx = ctx;
        this.logger = logger;
        this.service = service;
        this.extensionId = extensionId;
        this.retryMs = retryMs;
        this.host = undefined;
        this.disposeRegistration = undefined;
        this.timer = undefined;
        this.connected = false;
        this.offService = undefined;
    }

    start() {
        this.connect();
        this.timer = setInterval(() => {
            if (!this.connected) this.connect();
        }, this.retryMs);
        if (typeof this.timer.unref === 'function') this.timer.unref();
        try {
            this.offService = this.ctx.on('internal/service', (name) => {
                if (name === 'taskBoard') this.connect();
            });
        } catch {
            this.offService = undefined;
        }
    }

    connect() {
        if (this.connected) return true;
        const board = getService(this.ctx, 'taskBoard');
        if (typeof board?.registerExtension !== 'function') return false;
        const extension = {
            id: this.extensionId,
            apiVersion: 1,
            enabled: () => true,
            start: (host) => {
                this.host = host;
                this.connected = true;
                void this.reconcileAll().catch((error) => {
                    this.logger?.warn?.(`[collab-hub] board reconcile failed: ${errorMessage(error)}`);
                });
            },
            stop: () => {
                this.host = undefined;
                this.connected = false;
            },
            handleAction: async (request) => await this.handleAction(request),
        };
        try {
            this.disposeRegistration = board.registerExtension(extension);
            this.connected = true;
            return true;
        } catch (error) {
            this.logger?.warn?.(`[collab-hub] task board extension refused: ${errorMessage(error)}`);
            return false;
        }
    }

    /** Restore card links after a hub or board restart. */
    async reconcileAll() {
        if (this.host === undefined) return;
        const linked = this.host.tasks?.linked?.() ?? [];
        const byInstance = new Map();
        for (const entry of linked) {
            const instanceId = entry?.payload?.instanceId;
            if (typeof instanceId === 'string' && !byInstance.has(instanceId)) byInstance.set(instanceId, entry.task.id);
        }
        for (const instance of this.service.listInstances()) {
            const existing = byInstance.get(instance.instanceId);
            if (existing !== undefined) {
                this.service.rememberCard(instance.instanceId, existing);
                if (instance.status === 'running' || instance.status === 'awaiting_human') {
                    await this.sync(instance).catch(() => {});
                }
                continue;
            }
            if (instance.status === 'running' || instance.status === 'awaiting_human') {
                await this.ensureCard(instance).catch((error) => {
                    this.logger?.warn?.(`[collab-hub] create card failed: ${errorMessage(error)}`);
                });
            }
        }
    }

    async ensureCard(instance) {
        const host = this.host;
        if (host === undefined) return undefined;
        const knownCardId = instance.cardId ?? this.service.cardIdOf?.(instance.instanceId);
        const existing = knownCardId === undefined ? undefined : host.tasks?.get?.(knownCardId);
        if (existing !== undefined) return existing;
        if (knownCardId !== undefined) this.service.rememberCard(instance.instanceId, undefined);
        const title = this.titleFor(instance, false);
        const description = [
            `目标：${instance.goal}`,
            `模板：${instance.templateName ?? instance.templateId}`,
            `模式：${instance.mode === 'studio' ? 'Studio 名册' : '流水线模板'}`,
            `工作区：${instance.workspacePath ?? ''}`,
            '运行详情与完整日志见「协同枢纽」。',
        ].join('\n');
        const task = host.tasks.create({
            title,
            description,
            prompt: instance.goal,
            status: 'todo',
            ...(instance.workspaceId === undefined ? {} : { workspaceId: instance.workspaceId }),
        }, { payload: this.payloadFor(instance) });
        this.service.rememberCard(instance.instanceId, task.id);
        await this.safeSetStatus(task.id, 'running');
        return task;
    }

    async sync(instance) {
        const host = this.host;
        if (host === undefined) return;
        let cardId = instance.cardId ?? this.service.cardIdOf?.(instance.instanceId);
        if (cardId === undefined) {
            const linked = host.tasks?.linked?.() ?? [];
            const match = linked.find((entry) => entry?.payload?.instanceId === instance.instanceId);
            if (match !== undefined) {
                cardId = match.task.id;
                this.service.rememberCard(instance.instanceId, cardId);
            }
        }
        if (cardId === undefined) {
            if (instance.status === 'running' || instance.status === 'awaiting_human') await this.ensureCard(instance);
            return;
        }
        const task = host.tasks?.get?.(cardId);
        if (task === undefined) {
            this.service.rememberCard(instance.instanceId, undefined);
            if (instance.status === 'running' || instance.status === 'awaiting_human') await this.ensureCard(instance);
            return;
        }
        const awaiting = instance.status === 'awaiting_human';
        const terminal = instance.status === 'completed' || instance.status === 'failed' || instance.status === 'terminated';
        const title = this.titleFor(instance, awaiting);
        try {
            if (task.title !== title) host.tasks.patchContent(cardId, { title });
        } catch (error) {
            this.logger?.debug?.(`[collab-hub] card title update skipped: ${errorMessage(error)}`);
        }
        try {
            host.integration.write(cardId, this.payloadFor(instance));
        } catch (error) {
            this.logger?.warn?.(`[collab-hub] card payload update failed: ${errorMessage(error)}`);
        }
        if (instance.status === 'completed') await this.safeSetStatus(cardId, 'done');
        else if (instance.status === 'failed' || instance.status === 'terminated') await this.safeSetStatus(cardId, 'failed');
        else await this.safeSetStatus(cardId, 'running');
    }

    async finish(instance) {
        await this.sync(instance);
    }

    titleFor(instance, awaiting) {
        const name = instance.templateName ?? instance.templateId ?? '流水线';
        const base = `${name} · ${shortId(instance.instanceId)}`;
        if (instance.status === 'failed') return `[已失败] ${base}`;
        if (instance.status === 'terminated') return `[已终止] ${base}`;
        if (awaiting) return `[人工待审核] ${base}`;
        if (instance.status === 'completed') return `[已完成] ${base}`;
        return `[协同枢纽] ${base}`;
    }

    payloadFor(instance) {
        const progress = progressOf(instance);
        return {
            instanceId: instance.instanceId,
            mode: instance.mode,
            templateId: instance.templateId,
            templateName: instance.templateName,
            phase: instance.status,
            nodeId: instance.current?.nodeId,
            round: instance.current?.round,
            progress,
            hitl: instance.status === 'awaiting_human' && instance.hitl !== undefined
                ? { nodeId: instance.hitl.nodeId, prompt: instance.hitl.prompt, rejections: instance.hitl.rejections ?? 0 }
                : null,
            ...(instance.errors?.length > 0 ? { lastError: instance.errors[instance.errors.length - 1]?.message } : {}),
            updatedAt: Date.now(),
        };
    }

    async safeSetStatus(cardId, status) {
        try {
            this.host?.tasks?.setStatus?.(cardId, status, this.extensionId);
            return true;
        } catch (error) {
            this.logger?.debug?.(`[collab-hub] card status ${status} skipped: ${errorMessage(error)}`);
            return false;
        }
    }

    async handleAction(request) {
        if (request === undefined || request === null) return { ok: false, error: 'missing request' };
        const taskId = typeof request.taskId === 'string' ? request.taskId : undefined;
        const instanceId = typeof request.payload?.instanceId === 'string'
            ? request.payload.instanceId
            : taskId === undefined
                ? undefined
                : this.host?.tasks?.get?.(taskId)?.integrations?.[this.extensionId]?.instanceId;
        if (typeof instanceId !== 'string' || instanceId === '') return { ok: false, error: 'instance not linked to this card' };
        if (request.action === 'approve-hitl') {
            await this.service.resolveHitl(instanceId, { decision: 'approve' });
            return { ok: true };
        }
        if (request.action === 'reject-hitl') {
            const comment = typeof request.payload?.comment === 'string' ? request.payload.comment : '';
            await this.service.resolveHitl(instanceId, { decision: 'reject', comment });
            return { ok: true };
        }
        if (request.action === 'instance-status') {
            return { ok: true, instance: this.service.getInstance(instanceId) };
        }
        return { ok: false, error: `unknown action "${request.action}"` };
    }

    onCardDeleted(taskId) {
        this.service.forgetCard(taskId);
    }

    dispose() {
        if (this.timer !== undefined) {
            clearInterval(this.timer);
            this.timer = undefined;
        }
        try {
            this.offService?.();
        } catch {
            // ignore
        }
        this.offService = undefined;
        try {
            this.disposeRegistration?.();
        } catch {
            // ignore
        }
        this.disposeRegistration = undefined;
        this.host = undefined;
        this.connected = false;
    }
}

function shortId(instanceId) {
    return String(instanceId).replace(/^session-/, '').slice(-8);
}

function progressOf(instance) {
    const done = instance.nodeDone ?? 0;
    const total = instance.nodeTotal ?? 0;
    return { done, total };
}
