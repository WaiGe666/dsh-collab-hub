/**
 * AgentTeams adapter. Everything goes through public services or the installed
 * model-facing tools; the upstream package is never imported.
 * @module dsh-collab-hub/teams-adapter
 */
import { randomUUID } from 'node:crypto';
import { TEAM_TOOL_NAMES, getService, probeCapabilities } from './capabilities.js';
import { errorMessage } from './util.js';

const TERMINAL_TASK_STATUSES = new Set(['completed', 'failed', 'cancelled']);

export class TeamsAdapter {
    constructor({ ctx, logger, config = {} }) {
        this.ctx = ctx;
        this.logger = logger;
        this.config = config;
    }

    capabilities() {
        return probeCapabilities(this.ctx);
    }

    assertAvailable() {
        const capabilities = this.capabilities();
        if (!capabilities.teams) {
            const error = new Error(`AgentTeams tools are missing: ${capabilities.missingTeamsTools.join(', ')}`);
            error.code = 'unavailable';
            throw error;
        }
        return capabilities;
    }

    sessionController() {
        const controller = getService(this.ctx, 'sessionController');
        if (typeof controller?.create !== 'function') {
            const error = new Error('sessionController is not mounted');
            error.code = 'unavailable';
            throw error;
        }
        return controller;
    }

    /**
     * Create a captain session. The session is an ordinary Host session; it is
     * renamed so the user can recognise it in the sidebar.
     */
    async createCaptain({ workspace, title, model, preset }) {
        const controller = this.sessionController();
        const sessionTitle = (title ?? 'collab-hub').trim().slice(0, 80) || 'collab-hub';
        const create = async (options) => {
            try {
                return await controller.create(options);
            } catch (error) {
                if (options.agentPreset !== undefined) return await controller.create({ ...options, agentPreset: undefined });
                throw error;
            }
        };
        const created = await create({
            // session.create accepts workspaceId OR cwd, never both.
            ...(workspace.workspaceId === undefined ? { cwd: workspace.path } : { workspaceId: workspace.workspaceId }),
            ...(preset === undefined || preset === '' ? {} : { agentPreset: preset }),
        });
        const sessionId = created.sessionId;
        try {
            await controller.rename({ sessionId, title: `协同枢纽 · ${sessionTitle}` });
        } catch (error) {
            this.logger?.warn?.(`[collab-hub] rename captain failed: ${errorMessage(error)}`);
        }
        const explicit = pickModelRoute(model);
        // A captain without any model selection forces every member's route to
        // be resolved from the deployment default, which can be slow or fail.
        // Pin the current default explicitly so members inherit a concrete route.
        const selection = explicit ?? pickModelRoute(getService(this.ctx, 'agentDefaultModel')?.currentSelection?.());
        if (selection !== undefined) {
            try {
                await controller.selectModel({ sessionId, ...selection });
            } catch (error) {
                this.logger?.warn?.(`[collab-hub] select captain model failed: ${errorMessage(error)}`);
            }
        }
        const resolved = await controller.resolveAgent(sessionId);
        if (resolved?.agent === undefined) {
            const message = resolved?.error?.message ?? 'resolveAgent returned no agent';
            const error = new Error(`cannot resolve captain agent: ${message}`);
            error.code = 'captain-unavailable';
            throw error;
        }
        return { sessionId, agent: resolved.agent };
    }

    /** Resolve an already-created captain session (restart recovery). */
    async resumeCaptain(sessionId) {
        const controller = this.sessionController();
        const resolved = await controller.resolveAgent(sessionId);
        if (resolved?.agent === undefined) {
            const message = resolved?.error?.message ?? 'resolveAgent returned no agent';
            const error = new Error(`cannot resume captain agent: ${message}`);
            error.code = 'captain-unavailable';
            throw error;
        }
        return { sessionId, agent: resolved.agent };
    }

    /** Admit one prompt into a session (mode 1 kickoff). */
    async prompt(sessionId, text, timeoutMs = 120_000) {
        const controller = this.sessionController();
        const signal = AbortSignal.timeout(timeoutMs);
        return await controller.prompt({
            requestId: `collab-hub-${randomUUID()}`,
            sessionId,
            mode: 'queue',
            content: [{ type: 'text', text }],
        }, signal);
    }

    /** Archive a captain session after the team ended. Best effort. */
    async archiveSession(sessionId) {
        try {
            const registry = getService(this.ctx, 'workspaceRegistry');
            if (typeof registry?.archiveSession === 'function') {
                await registry.archiveSession(sessionId);
                return true;
            }
        } catch (error) {
            this.logger?.warn?.(`[collab-hub] archive captain session failed: ${errorMessage(error)}`);
        }
        return false;
    }

    async call(captain, name, args = {}, timeoutMs = 120_000) {
        const tools = getService(this.ctx, 'tools');
        if (typeof tools?.execute !== 'function') {
            const error = new Error('tools service is not mounted');
            error.code = 'unavailable';
            throw error;
        }
        const result = await tools.execute({
            callId: randomUUID(),
            name,
            arguments: args,
            agent: captain,
            signal: AbortSignal.timeout(timeoutMs),
        });
        if (result.isError === true) {
            const error = new Error(`${name}: ${result.error?.message ?? 'tool failed'}`);
            error.code = result.error?.info?.code ?? 'upstream';
            error.info = result.error?.info;
            throw error;
        }
        return result.value;
    }

    async createTeam(captain, { name, description }) {
        this.assertAvailable();
        return await this.call(captain, 'agent_teams_create', {
            name,
            description,
            approval: 'automatic',
        });
    }

    async addMember(captain, member) {
        const args = {
            name: member.name,
            ...(member.role === undefined || member.role === '' ? {} : { role: member.role }),
            ...(member.executionPrompt === undefined || member.executionPrompt === '' ? {} : { executionPrompt: member.executionPrompt }),
            ...(member.provider === undefined || member.provider === '' ? {} : { provider: member.provider }),
            ...(member.model === undefined || member.model === '' ? {} : { model: member.model }),
            ...(member.reasoningEffort === undefined || member.reasoningEffort === '' ? {} : { reasoning_effort: member.reasoningEffort }),
            ...(member.toolPolicy === undefined ? {} : { tool_policy: member.toolPolicy }),
        };
        return await this.call(captain, 'agent_teams_add_member', args);
    }

    async createTask(captain, task) {
        return await this.call(captain, 'agent_teams_create_task', {
            subject: task.subject,
            description: task.description ?? '',
            ...(task.assignee === undefined || task.assignee === '' ? {} : { assignee: task.assignee }),
            ...(task.dependencies === undefined || task.dependencies.length === 0 ? {} : { dependencies: task.dependencies }),
        });
    }

    async updateTask(captain, { taskId, status, output }) {
        return await this.call(captain, 'agent_teams_update_task', {
            task_id: taskId,
            ...(status === undefined ? {} : { status }),
            ...(output === undefined ? {} : { output }),
        });
    }

    async status(captain) {
        return await this.call(captain, 'agent_teams_status', {});
    }

    async deleteTeam(captain) {
        return await this.call(captain, 'agent_teams_delete', {});
    }

    /** Terminate a running team: the delete tool interrupts members and archives. */
    async terminateTeam(captain) {
        try {
            return { deleted: true, value: await this.deleteTeam(captain) };
        } catch (error) {
            return { deleted: false, error: errorMessage(error) };
        }
    }

    /**
     * Poll the team until every expected task is terminal.
     * @returns the status document containing the finished tasks.
     */
    async waitForTasks(captain, taskIds, { timeoutMs = 3_600_000, pollMs = 2_500, onTick, signal, resolveCaptain } = {}) {
        const expected = new Set(taskIds);
        const deadline = Date.now() + timeoutMs;
        let delay = Math.max(500, pollMs);
        let last;
        while (Date.now() < deadline) {
            if (signal?.aborted) {
                const error = new Error('waitForTasks aborted');
                error.code = 'aborted';
                throw error;
            }
            let status;
            try {
                const live = typeof resolveCaptain === 'function' ? await resolveCaptain() : captain;
                status = await this.status(live);
            } catch (error) {
                if (error.code === 'unavailable') throw error;
                // A transient status failure must not kill a long-running node;
                // retry until the deadline, but surface the last error.
                last = error;
                await sleep(delay);
                continue;
            }
            last = status;
            const tasks = Array.isArray(status?.tasks) ? status.tasks : [];
            const byId = new Map(tasks.map((task) => [task.id, task]));
            onTick?.(status);
            const pending = [...expected].filter((id) => {
                const task = byId.get(id);
                return task !== undefined && !TERMINAL_TASK_STATUSES.has(task.status);
            });
            const missing = [...expected].filter((id) => !byId.has(id));
            if (missing.length > 0) {
                const error = new Error(`team tasks disappeared: ${missing.join(', ')}`);
                error.code = 'task-missing';
                error.status = status;
                throw error;
            }
            if (pending.length === 0) return status;
            delay = Math.min(Math.round(delay * 1.25), Math.max(2_500, pollMs * 4));
            await sleep(delay);
        }
        const error = new Error(`node timed out after ${timeoutMs}ms`);
        error.code = 'timeout';
        error.status = last;
        throw error;
    }
}

function pickModelRoute(model) {
    if (model === undefined || model === null) return undefined;
    if (typeof model.provider !== 'string' || model.provider === '') return undefined;
    if (typeof model.model !== 'string' || model.model === '') return undefined;
    return {
        provider: model.provider,
        model: model.model,
        ...(typeof model.reasoningEffort === 'string' && model.reasoningEffort !== '' ? { reasoningEffort: model.reasoningEffort } : {}),
    };
}

export function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export { TEAM_TOOL_NAMES, TERMINAL_TASK_STATUSES };
