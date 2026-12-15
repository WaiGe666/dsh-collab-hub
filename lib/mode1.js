/**
 * Mode 1: Studio roster → AgentTeams model captain.
 *
 * The hub creates a real captain session, hands it the roster and the goal, and
 * then only observes: durable team files (read-only), captain session events,
 * task-board mirroring, and termination. No canvas is rebuilt.
 * @module dsh-collab-hub/mode1
 */
import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { emptyState } from './storage.js';
import { buildKickoffPrompt } from './studio-adapter.js';
import { errorMessage } from './util.js';

const STATE_DIR = '.agent-teams';
const TICK_MS = 3_000;

export class Mode1Runner {
    constructor({ ctx, logger, config = {}, teams, store, events, isolation, board }) {
        this.ctx = ctx;
        this.logger = logger;
        this.config = config;
        this.teams = teams;
        this.store = store;
        this.events = events;
        this.isolation = isolation;
        this.board = board;
        this.monitors = new Map();
        this.captainSessions = new Map();
        this.captains = new Map();
        this.offEvent = undefined;
    }

    startEvents() {
        if (this.offEvent !== undefined) return;
        const off = this.ctx.on('session/event', (session, event) => {
            const sessionId = session?.id ?? session;
            const instanceId = this.captainSessions.get(sessionId);
            if (instanceId === undefined) return;
            this.onCaptainEvent(instanceId, event).catch((error) => {
                this.logger?.warn?.(`[collab-hub] mode1 captain event failed: ${errorMessage(error)}`);
            });
        });
        if (typeof off === 'function') this.offEvent = off;
    }

    async onCaptainEvent(instanceId, event) {
        const state = await this.store.loadState(instanceId);
        if (state === undefined || state.status !== 'running') return;
        if (event?.type === 'assistant/message') {
            const content = event.data?.message?.content;
            if (!Array.isArray(content)) return;
            const text = content.filter((block) => block?.type === 'text').map((block) => block.text).join('\n').trim();
            if (text === '') return;
            await this.appendLog(state, 'info', 'captain', text.slice(0, 1_200));
        } else if (event?.type === 'tool/call') {
            const name = event.data?.name ?? 'tool';
            await this.appendLog(state, 'debug', 'captain', `工具调用：${name}`);
        } else if (event?.type === 'turn/end') {
            const reason = event.data?.reason;
            if (reason?.kind === 'error') {
                this.events.emit('taskError', instanceId, {
                    code: 'captain-turn-error',
                    message: reason.error?.message ?? 'captain turn failed',
                });
                await this.appendLog(state, 'error', 'captain', `队长回合失败：${reason.error?.message ?? 'unknown'}`);
            }
            void this.tick(instanceId);
        }
    }

    async start({ roster, goal, workspace, title, leadAgentId }) {
        const instanceId = randomUUID();
        const teamName = `hub-studio-${instanceId.slice(0, 6)}`;
        const captain = await this.teams.createCaptain({
            workspace,
            title: `Studio-${instanceId.slice(0, 6)}`,
            model: this.defaultModel(),
            preset: this.config.captainPreset,
        });
        const state = emptyState({
            instanceId,
            mode: 'studio',
            templateId: 'studio-roster',
            templateName: title ?? 'Studio 名册',
            title: goal.slice(0, 120),
            goal,
            workspaceId: workspace.workspaceId,
            workspacePath: workspace.path,
            captainSessionId: captain.sessionId,
            nodeTotal: 0,
        });
        state.teamTasks = {};
        state.roster = roster.map((member) => ({
            name: member.name,
            role: member.role,
            provider: member.provider,
            model: member.model,
            toolAllow: member.toolAllow,
        }));
        state.leadAgentId = leadAgentId;
        await this.store.create(metaOf(state), state);
        if (typeof this.store.recordCaptain === 'function') await this.store.recordCaptain(captain.sessionId).catch(() => {});
        this.captainSessions.set(captain.sessionId, instanceId);
        this.captains.set(instanceId, captain.agent);
        this.isolation.registerInstance(instanceId, captain.agent, policyMap(roster));
        this.events.emit('instanceStarted', instanceId, { mode: 'studio', captainSessionId: captain.sessionId });
        await this.board.ensureCard(state).catch(() => {});
        await this.appendLog(state, 'info', 'hub', `Studio 名册已载入（${roster.length} 个角色），正在唤起队长`);
        const kickoff = buildKickoffPrompt({
            goal,
            roster,
            teamName,
            workspacePath: workspace.path,
        });
        await this.teams.prompt(captain.sessionId, kickoff);
        await this.store.saveState(state);
        this.startMonitor(instanceId);
        return state;
    }

    startMonitor(instanceId) {
        if (this.monitors.has(instanceId)) return;
        this.startEvents();
        const timer = setInterval(() => {
            void this.tick(instanceId).catch((error) => {
                this.logger?.warn?.(`[collab-hub] mode1 tick failed: ${errorMessage(error)}`);
            });
        }, TICK_MS);
        if (typeof timer.unref === 'function') timer.unref();
        this.monitors.set(instanceId, timer);
    }

    stopMonitor(instanceId) {
        const timer = this.monitors.get(instanceId);
        if (timer !== undefined) clearInterval(timer);
        this.monitors.delete(instanceId);
    }

    async tick(instanceId) {
        const state = await this.store.loadState(instanceId);
        if (state === undefined) {
            this.stopMonitor(instanceId);
            return;
        }
        if (!['running', 'awaiting_human'].includes(state.status)) {
            this.stopMonitor(instanceId);
            return;
        }
        const found = await findTeamState(state.workspacePath, state.captainSessionId);
        if (found === undefined) {
            if (state.teamId !== undefined) {
                // The team was archived after being observed: the captain ended it.
                await this.complete(state, '团队已归档，模式一任务结束');
                return;
            }
            const age = Date.now() - (state.startedAt ?? Date.now());
            if (age > 5 * 60_000) {
                await this.fail(state, new Error('队长在 5 分钟内没有创建团队'));
            }
            return;
        }
        const team = found.team;
        let changed = false;
        if (state.teamId !== team.id) {
            state.teamId = team.id;
            state.teamName = team.name;
            changed = true;
            this.events.emit('teamCreated', instanceId, {
                teamId: team.id,
                name: team.name,
                mode: 'studio',
                captainSessionId: state.captainSessionId,
            });
            await this.appendLog(state, 'info', 'hub', `团队已创建：${team.name}`);
        }
        const members = Array.isArray(team.members) ? team.members : [];
        if (members.length > 0) this.isolation.learnMembers(instanceId, members);
        const tasks = Array.isArray(team.tasks) ? team.tasks : [];
        state.nodeTotal = tasks.length;
        state.nodeDone = tasks.filter((task) => task.status === 'completed').length;
        state.teamTasks = state.teamTasks ?? {};
        for (const task of tasks) {
            const previous = state.teamTasks[task.id];
            if (previous !== task.status) {
                state.teamTasks[task.id] = task.status;
                changed = true;
                this.events.emit('taskUpdate', instanceId, {
                    taskId: task.id,
                    subject: task.subject,
                    status: task.status,
                    assignee: task.assignee,
                });
                await this.appendLog(state, 'info', 'team', `${task.subject} → ${task.status}${task.assignee ? `（${task.assignee}）` : ''}`);
            }
        }
        const active = tasks.find((task) => task.status === 'in_progress' || task.status === 'claimed');
        const lastDone = [...tasks].reverse().find((task) => task.status === 'completed');
        state.current = active !== undefined
            ? { nodeId: active.subject, taskId: active.id, phase: active.status }
            : lastDone !== undefined
                ? { nodeId: lastDone.subject, taskId: lastDone.id, phase: lastDone.status }
                : state.current;
        state.phase = team.phase ?? 'running';
        state.halted = team.halted === true;
        if (state.halted) {
            state.status = 'awaiting_human';
            state.hitl = {
                nodeId: 'team-halted',
                prompt: '团队被暂停，请人工决定是否继续（通过队长会话）或终止。',
                reviewArtifacts: [],
                rejections: 0,
            };
            changed = true;
        } else if (state.status === 'awaiting_human' && state.hitl?.nodeId === 'team-halted') {
            state.status = 'running';
            state.hitl = undefined;
            changed = true;
        }
        if (found.archived) {
            await this.complete(state, '团队已归档，模式一任务结束');
            return;
        }
        if (changed) await this.store.saveState(state);
        await this.board.sync(state).catch(() => {});
    }

    async complete(state, message) {
        state.status = 'completed';
        state.endedAt = Date.now();
        state.hitl = undefined;
        state.nodeDone = state.nodeTotal;
        await this.appendLog(state, 'info', 'hub', message);
        await this.store.saveState(state);
        this.events.emit('taskFinished', state.instanceId, { outcome: 'completed', mode: 'studio' });
        await this.board.finish(state).catch(() => {});
        this.stopMonitor(state.instanceId);
        this.isolation.unregisterInstance(state.instanceId);
    }

    async fail(state, error) {
        state.status = 'failed';
        state.endedAt = Date.now();
        state.errors.push({ at: Date.now(), code: error?.code ?? 'mode1-failed', message: errorMessage(error) });
        await this.appendLog(state, 'error', 'hub', `模式一失败：${errorMessage(error)}`);
        await this.store.saveState(state);
        this.events.emit('taskError', state.instanceId, { code: error?.code ?? 'mode1-failed', message: errorMessage(error) });
        await this.board.finish(state).catch(() => {});
        this.stopMonitor(state.instanceId);
    }

    async terminate(instanceId, reason = '用户手动终止') {
        this.stopMonitor(instanceId);
        const state = await this.store.loadState(instanceId);
        if (state === undefined) throw Object.assign(new Error('instance not found'), { code: 'not-found' });
        if (['completed', 'failed', 'terminated'].includes(state.status)) return { already: true };
        try {
            const captain = this.captains?.get?.(instanceId);
            if (captain !== undefined) await this.teams.terminateTeam(captain).catch(() => {});
            else {
                const resumed = await this.teams.resumeCaptain(state.captainSessionId).catch(() => undefined);
                if (resumed !== undefined) await this.teams.terminateTeam(resumed.agent).catch(() => {});
            }
        } catch {
            // best effort
        }
        try {
            const controller = this.ctx.get('sessionController');
            await controller?.cancel?.({ sessionId: state.captainSessionId });
        } catch {
            // best effort
        }
        state.status = 'terminated';
        state.endedAt = Date.now();
        state.hitl = undefined;
        state.errors.push({ at: Date.now(), code: 'terminated', message: reason });
        await this.appendLog(state, 'warn', 'human', `手动终止：${reason}`);
        await this.store.saveState(state);
        this.events.emit('taskFinished', instanceId, { outcome: 'terminated', reason });
        await this.board.finish(state).catch(() => {});
        this.isolation.unregisterInstance(instanceId);
        return { terminated: true };
    }

    async archiveTeam(instanceId) {
        const state = await this.store.loadState(instanceId);
        if (state === undefined) throw Object.assign(new Error('instance not found'), { code: 'not-found' });
        const captain = this.captains.get(instanceId) ?? (await this.teams.resumeCaptain(state.captainSessionId)).agent;
        return await this.teams.deleteTeam(captain);
    }

    async resumeAll() {
        const summaries = await this.store.listInstances();
        for (const summary of summaries) {
            if (summary.mode !== 'studio') continue;
            if (!['running', 'awaiting_human'].includes(summary.status)) continue;
            const state = await this.store.loadState(summary.instanceId);
            if (state === undefined) continue;
            this.captainSessions.set(state.captainSessionId, state.instanceId);
            try {
                const captain = await this.teams.resumeCaptain(state.captainSessionId);
                this.captains.set(state.instanceId, captain.agent);
                this.isolation.registerInstance(state.instanceId, captain.agent, new Map());
                this.startMonitor(state.instanceId);
            } catch (error) {
                await this.fail(state, error);
            }
        }
    }

    async appendLog(state, level, source, message) {
        const entry = { ts: Date.now(), level, source, message: String(message).slice(0, 2_000) };
        state.logs = state.logs ?? [];
        state.logs.push(entry);
        if (state.logs.length > 2_000) state.logs.splice(0, state.logs.length - 2_000);
        this.events.emit('taskUpdate', state.instanceId, { log: entry });
        await this.store.appendJournal(state.instanceId, { kind: 'log', level, source, message: entry.message }).catch(() => {});
    }

    defaultModel() {
        const provider = typeof this.config.defaultProvider === 'string' ? this.config.defaultProvider : '';
        const model = typeof this.config.defaultModel === 'string' ? this.config.defaultModel : '';
        if (provider !== '' && model !== '') {
            return { provider, model, reasoningEffort: this.config.defaultReasoningEffort };
        }
        return undefined;
    }

    dispose() {
        for (const instanceId of [...this.monitors.keys()]) this.stopMonitor(instanceId);
        try {
            this.offEvent?.();
        } catch {
            // ignore
        }
        this.offEvent = undefined;
        this.captainSessions.clear();
    }
}

function policyMap(roster) {
    const map = new Map();
    for (const member of roster) {
        if (Array.isArray(member.toolAllow) && member.toolAllow.length > 0) {
            map.set(member.name, { allow: member.toolAllow });
        }
    }
    return map;
}

function metaOf(state) {
    return {
        instanceId: state.instanceId,
        mode: state.mode,
        templateId: state.templateId,
        templateName: state.templateName,
        goal: state.goal,
        workspaceId: state.workspaceId,
        workspacePath: state.workspacePath,
        captainSessionId: state.captainSessionId,
        startedAt: state.startedAt,
    };
}

/** Find a teams state file (active or archived) by captain session id. */
export async function findTeamState(workspacePath, captainSessionId) {
    if (typeof workspacePath !== 'string' || typeof captainSessionId !== 'string') return undefined;
    const root = join(workspacePath, STATE_DIR);
    const roots = [
        { dir: root, archived: false },
        { dir: join(root, 'archive'), archived: true },
    ];
    for (const { dir, archived } of roots) {
        let entries;
        try {
            entries = await readdir(dir, { withFileTypes: true });
        } catch {
            continue;
        }
        for (const entry of entries) {
            if (!entry.isDirectory()) continue;
            try {
                const raw = JSON.parse(await readFile(join(dir, entry.name, 'team.json'), 'utf8'));
                if (raw?.captainSessionId === captainSessionId) return { team: raw, archived };
            } catch {
                // skip unreadable team
            }
        }
    }
    return undefined;
}
