/**
 * Public hub service: templates, instances, Studio preview, HITL, termination,
 * and the event subscription other plugins consume via `ctx.get('collabHub')`.
 * @module dsh-collab-hub/hub-service
 */
import {
    listWorkspaces,
    probeCapabilities,
    readStudioConfig,
    resolveWorkspaceForRequest,
} from './capabilities.js';
import { mapStudioRoster } from './studio-adapter.js';
import { templateSummary } from './template-schema.js';
import { errorMessage } from './util.js';

const ACTIVE_STATUSES = new Set(['running', 'awaiting_human', 'queued']);

export class CollabHubService {
    constructor({ ctx, logger, config, templates, store, teams, events, isolation, board }) {
        this.ctx = ctx;
        this.logger = logger;
        this.config = config;
        this.templates = templates;
        this.store = store;
        this.teams = teams;
        this.events = events;
        this.isolation = isolation;
        this.board = board;
        this.engine = undefined;
        this.mode1 = undefined;
        this.cardIds = new Map();
        this.cardOwners = new Map();
        this.started = false;
    }

    attach({ engine, mode1, board }) {
        this.engine = engine;
        this.mode1 = mode1;
        if (board !== undefined) this.board = board;
    }

    async start() {
        if (this.started || !this.config.enabled) return;
        this.started = true;
        try {
            await this.engine?.resumeAll();
            await this.mode1?.resumeAll();
        } catch (error) {
            this.logger?.warn?.(`[collab-hub] resume failed: ${errorMessage(error)}`);
        }
    }

    capabilities() {
        const probe = probeCapabilities(this.ctx);
        const studio = readStudioConfig(this.ctx);
        return {
            ...probe,
            studio: studio.available,
            studioError: studio.available ? undefined : studio.error,
            enabled: this.config.enabled,
            mode1: this.config.enableMode1 && probe.teams && probe.sessionController,
            mode2: this.config.enableMode2 && probe.teams && probe.sessionController,
        };
    }

    listWorkspaces() {
        return listWorkspaces(this.ctx);
    }

    async listTemplates() {
        return await this.templates.list();
    }

    async getTemplate(id) {
        return await this.templates.get(id);
    }

    async saveTemplate(raw) {
        return await this.templates.save(raw);
    }

    async deleteTemplate(id) {
        await this.templates.delete(id);
        return { deleted: true, id };
    }

    async importTemplate(raw) {
        return await this.templates.save(raw);
    }

    async listInstances() {
        const instances = await this.store.listInstances();
        return instances.map((instance) => ({
            ...instance,
            cardId: this.cardIds.get(instance.instanceId),
        }));
    }

    async getInstance(instanceId) {
        const state = await this.store.loadState(instanceId);
        if (state === undefined) throw Object.assign(new Error(`instance "${instanceId}" not found`), { code: 'not-found', statusCode: 404 });
        return { ...state, cardId: this.cardIds.get(instanceId) };
    }

    async snapshot() {
        const captains = typeof this.store.listCaptains === 'function' ? this.store.listCaptains().catch(() => []) : Promise.resolve([]);
        const [templates, instances, captainSessionIds] = await Promise.all([
            this.templates.list().catch(() => []),
            this.listInstances().catch(() => []),
            captains,
        ]);
        const pendingHitl = instances.filter((instance) => instance.status === 'awaiting_human');
        return {
            ok: true,
            capabilities: this.capabilities(),
            workspaces: this.listWorkspaces(),
            templates,
            instances,
            captainSessionIds,
            pendingHitl: pendingHitl.length,
            active: instances.filter((instance) => ACTIVE_STATUSES.has(instance.status)).length,
            events: this.events.recent(50),
            config: {
                enableMode1: this.config.enableMode1,
                enableMode2: this.config.enableMode2,
                maxConcurrentInstances: this.config.maxConcurrentInstances,
            },
        };
    }

    async startTemplateInstance({ templateId, goal, workspaceId, sessionId }) {
        if (!this.config.enableMode2) throw Object.assign(new Error('模式二未启用'), { code: 'mode-disabled', statusCode: 409 });
        const capabilities = this.capabilities();
        if (!capabilities.teams) throw Object.assign(new Error(`AgentTeams 未就绪：缺少 ${capabilities.missingTeamsTools.join(', ')}`), { code: 'unavailable', statusCode: 503 });
        if (!capabilities.sessionController) throw Object.assign(new Error('sessionController 未就绪'), { code: 'unavailable', statusCode: 503 });
        const trimmedGoal = typeof goal === 'string' ? goal.trim() : '';
        if (trimmedGoal === '') throw Object.assign(new Error('目标不能为空'), { code: 'invalid-goal', statusCode: 400 });
        await this.assertNotCaptainSession(sessionId);
        const template = await this.templates.get(templateId);
        const workspace = await resolveWorkspaceForRequest(this.ctx, { workspaceId, sessionId });
        if (workspace === undefined) {
            throw Object.assign(new Error(sessionId !== undefined ? '当前会话没有可用的工作区，请在协同枢纽中选择工作区启动' : '请选择一个已注册的工作区'), {
                code: 'workspace-required',
                statusCode: 400,
            });
        }
        const active = await this.activeCount();
        if (active >= this.config.maxConcurrentInstances) {
            throw Object.assign(new Error(`并发实例已达上限 ${this.config.maxConcurrentInstances}`), { code: 'too-many-instances', statusCode: 409 });
        }
        const state = await this.engine.start({ template, goal: trimmedGoal, workspace });
        return { ok: true, instance: this.summaryOf(state) };
    }

    /** A hub-created captain session must not start a nested pipeline. */
    async assertNotCaptainSession(sessionId) {
        if (typeof sessionId !== 'string' || sessionId === '') return;
        const instances = await this.store.listInstances();
        if (instances.some((instance) => instance.captainSessionId === sessionId)) {
            throw Object.assign(new Error('当前是协同枢纽队长会话，不能从该会话再启动流水线；请在普通工作区会话或协同枢纽页面启动'), {
                code: 'captain-session',
                statusCode: 409,
            });
        }
    }

    async previewStudio(document) {
        if (document !== undefined && document !== null) {
            const mapped = mapStudioRoster(document);
            return {
                ok: mapped.ok,
                source: 'import',
                ...(mapped.ok ? {} : { error: mapped.error }),
                roster: mapped.roster ?? [],
                warnings: mapped.warnings ?? [],
                leadAgentId: mapped.leadAgentId,
            };
        }
        const live = readStudioConfig(this.ctx);
        if (!live.available) {
            return { ok: false, source: 'live', error: live.error, roster: [], warnings: [] };
        }
        const mapped = mapStudioRoster(live.value);
        return {
            ok: mapped.ok,
            source: 'live',
            ...(mapped.ok ? {} : { error: mapped.error }),
            roster: mapped.roster ?? [],
            warnings: mapped.warnings ?? [],
            leadAgentId: mapped.leadAgentId,
        };
    }

    async startStudioTeam({ goal, workspaceId, sessionId, title, document, roster, source }) {
        if (!this.config.enableMode1) throw Object.assign(new Error('模式一未启用'), { code: 'mode-disabled', statusCode: 409 });
        const capabilities = this.capabilities();
        if (!capabilities.teams) throw Object.assign(new Error(`AgentTeams 未就绪：缺少 ${capabilities.missingTeamsTools.join(', ')}`), { code: 'unavailable', statusCode: 503 });
        if (!capabilities.sessionController) throw Object.assign(new Error('sessionController 未就绪'), { code: 'unavailable', statusCode: 503 });
        const trimmedGoal = typeof goal === 'string' ? goal.trim() : '';
        if (trimmedGoal === '') throw Object.assign(new Error('目标不能为空'), { code: 'invalid-goal', statusCode: 400 });
        await this.assertNotCaptainSession(sessionId);
        const workspace = await resolveWorkspaceForRequest(this.ctx, { workspaceId, sessionId });
        if (workspace === undefined) {
            throw Object.assign(new Error(sessionId !== undefined ? '当前会话没有可用的工作区，请在协同枢纽中选择工作区启动' : '请选择一个已注册的工作区'), {
                code: 'workspace-required',
                statusCode: 400,
            });
        }
        let mapped;
        if (Array.isArray(roster) && roster.length > 0) {
            mapped = { ok: true, roster: roster.map(sanitizeRosterEntry).filter(Boolean), warnings: [] };
        } else if (document !== undefined && document !== null) {
            mapped = mapStudioRoster(document);
        } else if (source === 'live' || (document === undefined && roster === undefined)) {
            const live = readStudioConfig(this.ctx);
            if (!live.available) throw Object.assign(new Error(`无法读取 Studio 配置：${live.error}`), { code: 'studio-unavailable', statusCode: 409 });
            mapped = mapStudioRoster(live.value);
        } else {
            throw Object.assign(new Error('缺少名册或 Studio 配置'), { code: 'roster-required', statusCode: 400 });
        }
        if (!mapped.ok) throw Object.assign(new Error(mapped.error ?? '名册无效'), { code: 'invalid-roster', statusCode: 400, warnings: mapped.warnings });
        if (mapped.roster.length === 0) throw Object.assign(new Error('名册为空'), { code: 'invalid-roster', statusCode: 400 });
        const active = await this.activeCount();
        if (active >= this.config.maxConcurrentInstances) {
            throw Object.assign(new Error(`并发实例已达上限 ${this.config.maxConcurrentInstances}`), { code: 'too-many-instances', statusCode: 409 });
        }
        const state = await this.mode1.start({
            roster: mapped.roster,
            goal: trimmedGoal,
            workspace,
            title: typeof title === 'string' && title.trim() !== '' ? title.trim() : undefined,
            leadAgentId: mapped.leadAgentId,
        });
        return { ok: true, instance: this.summaryOf(state), warnings: mapped.warnings ?? [] };
    }

    async resolveHitl(instanceId, { decision, comment = '' }) {
        const state = await this.store.loadState(instanceId);
        if (state === undefined) throw Object.assign(new Error('instance not found'), { code: 'not-found', statusCode: 404 });
        if (state.mode === 'studio') throw Object.assign(new Error('模式一没有枢纽 HITL 节点'), { code: 'hitl-not-supported', statusCode: 409 });
        return await this.engine.resolveHitl(instanceId, { decision, comment });
    }

    async terminateInstance(instanceId, reason = '用户手动终止') {
        const state = await this.store.loadState(instanceId);
        if (state === undefined) throw Object.assign(new Error('instance not found'), { code: 'not-found', statusCode: 404 });
        if (state.mode === 'studio') return await this.mode1.terminate(instanceId, reason);
        return await this.engine.terminate(instanceId, reason);
    }

    async archiveTeam(instanceId) {
        const state = await this.store.loadState(instanceId);
        if (state === undefined) throw Object.assign(new Error('instance not found'), { code: 'not-found', statusCode: 404 });
        if (state.mode === 'studio') return await this.mode1.archiveTeam(instanceId);
        return await this.engine.archiveTeam(instanceId);
    }

    async listSnapshots(instanceId) {
        return await this.store.listSnapshots(instanceId);
    }

    async readSnapshot(instanceId, name) {
        return await this.store.readSnapshot(instanceId, name);
    }

    async journalTail(instanceId, limit = 200) {
        return await this.store.journalTail(instanceId, limit);
    }

    rememberCard(instanceId, cardId) {
        if (cardId === undefined) {
            const previous = this.cardIds.get(instanceId);
            if (previous !== undefined) this.cardOwners.delete(previous);
            this.cardIds.delete(instanceId);
            return;
        }
        this.cardIds.set(instanceId, cardId);
        this.cardOwners.set(cardId, instanceId);
    }

    cardIdOf(instanceId) {
        return this.cardIds.get(instanceId);
    }

    forgetCard(cardId) {
        const instanceId = this.cardOwners.get(cardId);
        this.cardOwners.delete(cardId);
        if (instanceId !== undefined && this.cardIds.get(instanceId) === cardId) this.cardIds.delete(instanceId);
    }

    async activeCount() {
        const instances = await this.store.listInstances();
        return instances.filter((instance) => ACTIVE_STATUSES.has(instance.status)).length;
    }

    subscribe(listener) {
        return this.events.subscribe(listener);
    }

    summaryOf(state) {
        return {
            instanceId: state.instanceId,
            mode: state.mode,
            templateId: state.templateId,
            templateName: state.templateName,
            title: state.title,
            status: state.status,
            startedAt: state.startedAt,
            captainSessionId: state.captainSessionId,
            cardId: this.cardIds.get(state.instanceId),
        };
    }
}

function sanitizeRosterEntry(entry) {
    if (entry === null || typeof entry !== 'object' || Array.isArray(entry)) return undefined;
    const name = typeof entry.name === 'string' ? entry.name.trim() : '';
    if (name === '') return undefined;
    return {
        id: typeof entry.id === 'string' ? entry.id : name,
        name,
        role: typeof entry.role === 'string' ? entry.role : name,
        prompt: typeof entry.prompt === 'string' ? entry.prompt : '',
        provider: typeof entry.provider === 'string' ? entry.provider : '',
        model: typeof entry.model === 'string' ? entry.model : '',
        reasoningEffort: typeof entry.reasoningEffort === 'string' ? entry.reasoningEffort : '',
        toolAllow: Array.isArray(entry.toolAllow) ? entry.toolAllow.filter((tool) => typeof tool === 'string') : [],
        children: Array.isArray(entry.children) ? entry.children.filter((child) => typeof child === 'string') : [],
        sourceAgentId: typeof entry.sourceAgentId === 'string' ? entry.sourceAgentId : name,
    };
}

export { templateSummary };
