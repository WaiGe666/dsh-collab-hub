/**
 * Deterministic pipeline engine.
 *
 * The engine is the captain: it creates exactly one AgentTeams team per
 * instance, adds members lazily, creates one task per node/branch, polls the
 * team's task state, parses structured outputs, and persists every transition.
 * The upstream engine is never imported or modified.
 * @module dsh-collab-hub/engine
 */
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { evaluateCondition } from './expr.js';
import { nodesById, rolesById } from './template-schema.js';
import { withLock, errorMessage } from './util.js';
import { emptyState } from './storage.js';

const TERMINAL_TASK_STATUSES = new Set(['completed', 'failed', 'cancelled']);
const MAX_STAGES = 800;
const MAX_LOGS = 2_000;

export class PipelineEngine {
    constructor({ ctx, logger, config = {}, teams, store, templates, events, isolation, board }) {
        this.ctx = ctx;
        this.logger = logger;
        this.config = config;
        this.teams = teams;
        this.store = store;
        this.templates = templates;
        this.events = events;
        this.isolation = isolation;
        this.board = board;
        this.captains = new Map();
        this.controllers = new Map();
        this.lastTaskStatus = new Map();
    }

    /** Start one template instance. */
    async start({ template, goal, workspace }) {
        const templateId = template.id;
        const instanceId = randomUUID();
        const teamName = makeTeamName(templateId, instanceId);
        const captain = await this.teams.createCaptain({
            workspace,
            title: `${template.name}-${instanceId.slice(0, 6)}`,
            model: this.modelRoute(template),
            preset: this.config.captainPreset,
        });
        let team;
        try {
            team = await this.teams.createTeam(captain.agent, { name: teamName, description: goal });
        } catch (error) {
            await this.teams.archiveSession(captain.sessionId).catch(() => {});
            throw error;
        }
        const state = emptyState({
            instanceId,
            mode: 'template',
            templateId,
            templateName: template.name,
            title: goal.slice(0, 120),
            goal,
            workspaceId: workspace.workspaceId,
            workspacePath: workspace.path,
            captainSessionId: captain.sessionId,
            nodeTotal: countNodes(template),
        });
        state.teamId = team.team_id ?? team.teamId;
        state.teamName = team.team_name ?? teamName;
        state.templateVersion = template.version;
        this.captains.set(instanceId, captain.agent);
        this.controllers.set(instanceId, new AbortController());
        await this.store.create(metaOf(state), state);
        if (typeof this.store.recordCaptain === 'function') await this.store.recordCaptain(captain.sessionId).catch(() => {});
        this.isolation.registerInstance(instanceId, captain.agent, policyMap(template));
        this.events.emit('teamCreated', instanceId, {
            teamId: state.teamId,
            name: state.teamName,
            mode: 'template',
            captainSessionId: captain.sessionId,
        });
        await this.board.ensureCard(state).catch(() => {});
        await this.log(state, 'info', 'hub', `实例已创建，团队 ${state.teamId}`);
        // Provision every role at start. A conditional role is still only
        // *scheduled* when its branch reaches it; provisioning it here avoids a
        // late add_member after the team has been idle through a HITL gate.
        await this.ensureMembers(state, template, template.roles, captain.agent, { provision: true });
        await this.captureMembers(state);
        await this.save(state);
        this.notify(state);
        void this.advance(instanceId).catch((error) => this.failInstance(instanceId, error));
        return this.publicInstance(state);
    }

    /** Resume every unfinished instance after a hub/restart. */
    async resumeAll() {
        const instances = await this.store.listInstances();
        for (const summary of instances) {
            if (summary.status !== 'running' && summary.status !== 'awaiting_human') continue;
            try {
                const state = await this.store.loadState(summary.instanceId);
                if (state === undefined) continue;
                const captain = await this.teams.resumeCaptain(state.captainSessionId);
                this.captains.set(state.instanceId, captain.agent);
                this.controllers.set(state.instanceId, new AbortController());
                const template = await this.templates.get(state.templateId);
                this.isolation.registerInstance(state.instanceId, captain.agent, policyMap(template));
                await this.captureMembers(state);
                if (state.status === 'running') {
                    void this.advance(state.instanceId).catch((error) => this.failInstance(state.instanceId, error));
                } else {
                    this.notify(state);
                }
            } catch (error) {
                await this.markRecoveryFailure(summary.instanceId, error);
            }
        }
    }

    async markRecoveryFailure(instanceId, error) {
        try {
            const state = await this.store.loadState(instanceId);
            if (state === undefined || state.status === 'completed' || state.status === 'failed' || state.status === 'terminated') return;
            state.status = 'failed';
            state.errors.push({ at: Date.now(), code: 'recovery-failed', message: errorMessage(error) });
            await this.log(state, 'error', 'hub', `恢复失败：${errorMessage(error)}`);
            state.endedAt = Date.now();
            await this.save(state);
            await this.board.finish(state).catch(() => {});
            this.events.emit('taskError', instanceId, { code: 'recovery-failed', message: errorMessage(error) });
        } catch (failure) {
            this.logger?.warn?.(`[collab-hub] recovery failure handling failed: ${errorMessage(failure)}`);
        }
    }

    async advance(instanceId) {
        return withLock(`engine:${instanceId}`, async () => {
            const state = await this.store.loadState(instanceId);
            if (state === undefined || state.status !== 'running') return;
            const template = await this.templates.get(state.templateId);
            let captain;
            try {
                captain = await this.getCaptain(state);
            } catch (error) {
                await this.failState(state, error);
                return;
            }
            const controller = this.controllers.get(instanceId) ?? new AbortController();
            this.controllers.set(instanceId, controller);
            try {
                await this.run(state, template, captain, controller.signal);
            } catch (error) {
                if (error?.code === 'aborted') return;
                await this.failState(state, error);
            }
        });
    }

    async run(state, template, captain, signal) {
        const nodes = nodesById(template);
        if (state.current === undefined || state.current.nodeId === undefined) {
            state.current = { nodeId: template.startNodeId, round: 1, phase: 'idle' };
            await this.save(state);
        }
        while (state.status === 'running') {
            if (signal.aborted) throw Object.assign(new Error('instance aborted'), { code: 'aborted' });
            state.hops = (state.hops ?? 0) + 1;
            if (state.hops > template.defaults.maxHops) {
                throw Object.assign(new Error(`pipeline exceeded ${template.defaults.maxHops} hops (possible cycle)`), { code: 'max-hops' });
            }
            const node = nodes.get(state.current.nodeId);
            if (node === undefined) throw Object.assign(new Error(`unknown node "${state.current.nodeId}"`), { code: 'unknown-node' });
            if (node.type === 'end') {
                await this.finish(state, node);
                return;
            }
            if (node.type === 'hitl') {
                await this.enterHitl(state, node);
                return;
            }
            if (node.type === 'loop') {
                if (state.current.nodeId !== node.id) state.current = { nodeId: node.id, phase: 'body', bodyIndex: 0, round: 1 };
                await this.loopStep(state, template, node, captain, signal);
                if (state.status !== 'running') return;
                continue;
            }
            this.events.emit('nodeEntered', state.instanceId, { nodeId: node.id, type: node.type });
            const next = await this.execSimple(state, template, node, captain, signal);
            state.current = { nodeId: next, round: 1, phase: 'idle' };
            await this.save(state);
            this.notify(state);
        }
    }

    async execSimple(state, template, node, captain, signal) {
        if (node.type === 'condition') {
            const branch = evaluateCondition(node.when, state) ? node.then : node.else;
            state.nodeDone = Math.min(state.nodeTotal, (state.nodeDone ?? 0) + 1);
            await this.log(state, 'info', 'hub', `条件 ${node.id} → ${branch}`);
            return branch;
        }
        if (node.type === 'agent') {
            const role = roleOf(template, node.role);
            await this.ensureMember(state, template, role, captain);
            const task = await this.createTaskFor(state, template, captain, {
                node,
                role,
                instruction: node.instruction,
                output: node.output,
                round: 1,
            });
            const taskView = await this.waitForTask(state, captain, task, signal);
            await this.recordResult(state, node, role, taskView, 1, node.output);
            state.feedback = undefined;
            state.nodeDone = Math.min(state.nodeTotal, (state.nodeDone ?? 0) + 1);
            await this.save(state);
            this.notify(state);
            return node.next;
        }
        if (node.type === 'parallel') {
            const branches = [];
            for (const branch of node.branches) {
                const role = roleOf(template, branch.role);
                await this.ensureMember(state, template, role, captain);
                branches.push({ branch, role });
            }
            const tasks = [];
            for (const { branch, role } of branches) {
                tasks.push({
                    role,
                    branch,
                    task: await this.createTaskFor(state, template, captain, {
                        node,
                        role,
                        instruction: branch.instruction,
                        output: branch.output,
                        round: 1,
                        nodeKey: branch.output?.key ?? `${node.id}:${role.name}`,
                    }),
                });
            }
            const status = await this.waitForTasks(state, captain, tasks.map((entry) => entry.task.taskId), signal);
            for (const { role, branch, task } of tasks) {
                const view = taskViewOf(status, task.taskId);
                await this.recordResult(state, node, role, view, 1, branch.output);
            }
            state.feedback = undefined;
            state.nodeDone = Math.min(state.nodeTotal, (state.nodeDone ?? 0) + 1);
            await this.save(state);
            this.notify(state);
            return node.next;
        }
        throw Object.assign(new Error(`node type "${node.type}" cannot run outside a loop`), { code: 'invalid-node' });
    }

    async loopStep(state, template, loop, captain, signal) {
        const current = state.current;
        if (current.phase === undefined || current.phase === 'idle') {
            current.phase = 'body';
            current.bodyIndex = 0;
            current.round = 1;
        }
        if (current.phase === 'body') {
            if (current.bodyIndex < loop.body.length) {
                const bodyNode = loop.body[current.bodyIndex];
                if (bodyNode.type === 'review') {
                    await this.execReview(state, template, loop, bodyNode, captain, signal, current.round);
                } else if (bodyNode.type === 'agent' || bodyNode.type === 'parallel') {
                    await this.execLoopBodyNode(state, template, loop, bodyNode, captain, signal, current.round);
                } else {
                    throw Object.assign(new Error(`unsupported loop body node "${bodyNode.type}"`), { code: 'invalid-node' });
                }
                current.bodyIndex += 1;
                await this.save(state);
                return;
            }
            const review = state.lastReview;
            if (review === undefined || review.loopId !== loop.id || review.round !== current.round) {
                throw Object.assign(new Error(`loop "${loop.id}" ended its body without a review result`), { code: 'loop-review-missing' });
            }
            if (review.passed) {
                state.nodeDone = Math.min(state.nodeTotal, (state.nodeDone ?? 0) + 1);
                state.current = { nodeId: loop.onPass, round: 1, phase: 'idle' };
                state.lastReview = undefined;
                await this.snapshot(state, `loop-${loop.id}-pass`);
                await this.log(state, 'info', 'hub', `循环 ${loop.id} 第 ${current.round} 轮全部通过`);
                return;
            }
            if (current.round < loop.maxIterations) {
                current.phase = 'repair';
                await this.save(state);
                return;
            }
            state.nodeDone = Math.min(state.nodeTotal, (state.nodeDone ?? 0) + 1);
            state.current = { nodeId: loop.onExhausted, round: 1, phase: 'idle' };
            state.lastReview = undefined;
            await this.snapshot(state, `loop-${loop.id}-exhausted`);
            await this.log(state, 'warn', 'hub', `循环 ${loop.id} 达到上限 ${loop.maxIterations} 轮，转人工`);
            return;
        }
        if (current.phase === 'repair') {
            const review = state.lastReview;
            const findings = review?.findings ?? [];
            await this.execRepair(state, template, loop, captain, signal, current.round, findings);
            current.round += 1;
            current.phase = 'body';
            current.bodyIndex = 0;
            state.iterations[loop.id] = current.round;
            state.lastReview = undefined;
            await this.snapshot(state, `loop-${loop.id}-round-${current.round}`);
            return;
        }
        throw Object.assign(new Error(`loop "${loop.id}" has an unknown phase "${current.phase}"`), { code: 'loop-phase' });
    }

    async execLoopBodyNode(state, template, loop, node, captain, signal, round) {
        if (node.type === 'agent') {
            const role = roleOf(template, node.role);
            await this.ensureMember(state, template, role, captain);
            const task = await this.createTaskFor(state, template, captain, {
                node,
                role,
                instruction: node.instruction,
                output: node.output,
                round,
            });
            const view = await this.waitForTask(state, captain, task, signal);
            await this.recordResult(state, node, role, view, round, node.output);
            return;
        }
        const branches = [];
        for (const branch of node.branches) {
            const role = roleOf(template, branch.role);
            await this.ensureMember(state, template, role, captain);
            branches.push({ branch, role });
        }
        const tasks = [];
        for (const { branch, role } of branches) {
            tasks.push({
                role,
                branch,
                task: await this.createTaskFor(state, template, captain, {
                    node,
                    role,
                    instruction: branch.instruction,
                    output: branch.output,
                    round,
                }),
            });
        }
        const status = await this.waitForTasks(state, captain, tasks.map((entry) => entry.task.taskId), signal);
        for (const { role, branch, task } of tasks) {
            const view = taskViewOf(status, task.taskId);
            await this.recordResult(state, node, role, view, round, branch.output);
        }
    }

    async execReview(state, template, loop, node, captain, signal, round) {
        const reviewers = [];
        for (const reviewerName of node.reviewers) {
            const reviewer = roleOf(template, reviewerName);
            await this.ensureMember(state, template, reviewer, captain);
            reviewers.push(reviewer);
        }
        const tasks = [];
        for (const reviewer of reviewers) {
            const instruction = [
                node.instruction,
                '',
                '请以 JSON 输出评审结论，且只输出一个 ```json 代码块：',
                '```json',
                '{"verdict":"pass|fail","findings":[{"id":"F1","severity":"blocker|high|medium|low","problem":"...","requiredFix":"...","file":"可选","line":0}]}',
                '```',
                '没有问题时 findings 为空数组；任何阻塞问题必须 verdict=fail。',
            ].join('\n');
            tasks.push({
                reviewer,
                task: await this.createTaskFor(state, template, captain, {
                    node: { id: `${node.id}:r${round}:${reviewer.name}`, type: 'review' },
                    role: reviewer,
                    instruction,
                    output: { key: `__review:${loop.id}:${round}:${reviewer.name}`, mode: 'json' },
                    round,
                    skipArtifact: true,
                }),
            });
        }
        const status = await this.waitForTasks(state, captain, tasks.map((entry) => entry.task.taskId), signal);
        const verdicts = {};
        const findings = [];
        let passed = true;
        for (const { reviewer, task } of tasks) {
            const view = taskViewOf(status, task.taskId);
            let parsed;
            try {
                parsed = parseJsonOutput(view?.output ?? '');
            } catch (error) {
                parsed = { parseError: errorMessage(error) };
            }
            const verdict = parsed?.verdict === 'pass' && view?.status === 'completed' ? 'pass' : 'fail';
            verdicts[reviewer.name] = { verdict, ...(parsed?.parseError === undefined ? {} : { parseError: parsed.parseError }) };
            if (verdict !== 'pass') passed = false;
            for (const finding of Array.isArray(parsed?.findings) ? parsed.findings : []) {
                findings.push({ reviewer: reviewer.name, ...finding });
            }
            state.stages.push({
                nodeId: node.id,
                role: reviewer.name,
                taskId: task.taskId,
                attempt: 1,
                status: view?.status ?? 'failed',
                round,
                startedAt: task.startedAt,
                endedAt: Date.now(),
                outputPreview: String(view?.output ?? '').slice(0, 500),
            });
            this.events.emit('taskUpdate', state.instanceId, {
                nodeId: node.id,
                role: reviewer.name,
                taskId: task.taskId,
                status: view?.status ?? 'failed',
                round,
            });
        }
        trimStages(state);
        state.lastReview = { loopId: loop.id, round, passed, findings };
        state.reviews.push({ loopId: loop.id, round, verdicts, findings, passed, at: Date.now() });
        if (state.reviews.length > 100) state.reviews.splice(0, state.reviews.length - 100);
        await this.log(state, passed ? 'info' : 'warn', 'hub', `评审 ${loop.id} 第 ${round} 轮：${passed ? '全部通过' : `${findings.length} 条问题`}`);
        await this.save(state);
        this.notify(state);
    }

    async execRepair(state, template, loop, captain, signal, round, findings) {
        const findingsText = findings.length === 0
            ? '（没有结构化 findings，请根据评审意见与当前代码修复明显缺陷。）'
            : JSON.stringify(findings, null, 2);
        for (const roleName of loop.repair.roles) {
            const role = roleOf(template, roleName);
            await this.ensureMember(state, template, role, captain);
            const instruction = [
                loop.repair.instruction,
                '',
                `第 ${round} 轮评审未通过。必须逐条修复以下 findings：`,
                '```json',
                findingsText,
                '```',
                '完成后说明修改的文件与验证方式。',
            ].join('\n');
            const task = await this.createTaskFor(state, template, captain, {
                node: { id: `${loop.id}:repair:${round}:${role.name}`, type: 'repair' },
                role,
                instruction,
                output: { key: `${loop.id}:repair:${round}:${role.name}`, mode: 'text' },
                round,
                skipArtifact: true,
            });
            const view = await this.waitForTask(state, captain, task, signal);
            if (view?.status !== 'completed') {
                throw Object.assign(new Error(`repair task ${task.taskId} ended as ${view?.status ?? 'unknown'}`), { code: 'repair-failed' });
            }
            state.stages.push({
                nodeId: loop.id,
                role: role.name,
                taskId: task.taskId,
                attempt: 1,
                status: 'completed',
                round,
                startedAt: task.startedAt,
                endedAt: Date.now(),
                outputPreview: String(view?.output ?? '').slice(0, 500),
            });
            this.events.emit('taskUpdate', state.instanceId, {
                nodeId: loop.id,
                role: role.name,
                taskId: task.taskId,
                status: 'completed',
                round,
                kind: 'repair',
            });
        }
        trimStages(state);
        await this.log(state, 'info', 'hub', `循环 ${loop.id} 第 ${round} 轮修复完成`);
        await this.save(state);
    }

    async createTaskFor(state, template, captain, { node, role, instruction, output, round, skipArtifact = false }) {
        captain = await this.getCaptain(state);
        const prompt = this.buildPrompt(state, template, role, node, instruction, output, round);
        const subject = `${node.id} · ${role.name}${round > 1 ? ` · 第${round}轮` : ''}`.slice(0, 120);
        const created = await this.withCaptainRetry(state, (live) => this.teams.createTask(live, {
            subject,
            description: prompt,
            assignee: role.name,
        }));
        const taskId = created.task_id;
        if (typeof taskId !== 'string' || taskId === '') {
            throw Object.assign(new Error(`create_task returned no task id for "${subject}"`), { code: 'task-create-failed' });
        }
        state.stages.push({
            nodeId: node.id,
            role: role.name,
            taskId,
            attempt: 1,
            status: 'pending',
            round,
            startedAt: Date.now(),
            skipArtifact,
        });
        trimStages(state);
        this.events.emit('taskUpdate', state.instanceId, {
            nodeId: node.id,
            role: role.name,
            taskId,
            status: 'created',
            round,
        });
        await this.save(state);
        return { taskId, startedAt: Date.now(), role, node };
    }

    async waitForTask(state, captain, task, signal) {
        const status = await this.waitForTasks(state, captain, [task.taskId], signal);
        return taskViewOf(status, task.taskId);
    }

    async waitForTasks(state, captain, taskIds, signal) {
        const template = await this.templates.get(state.templateId);
        const status = await this.teams.waitForTasks(captain, taskIds, {
            timeoutMs: template.defaults.maxNodeRuntimeMs,
            pollMs: this.config.pollIntervalMs ?? 2_500,
            signal,
            onTick: (tick) => this.onTaskTick(state, tick),
            resolveCaptain: () => this.getCaptain(state),
        });
        return status;
    }

    onTaskTick(state, status) {
        const tasks = Array.isArray(status?.tasks) ? status.tasks : [];
        for (const task of tasks) {
            if (typeof task.id !== 'string') continue;
            const key = `${state.instanceId}:${task.id}`;
            if (this.lastTaskStatus.get(key) === task.status) continue;
            this.lastTaskStatus.set(key, task.status);
            this.events.emit('taskUpdate', state.instanceId, {
                taskId: task.id,
                status: task.status,
                assignee: task.assignee,
            });
        }
        if (this.lastTaskStatus.size > 2_000) {
            const keys = [...this.lastTaskStatus.keys()].slice(0, 1_000);
            for (const key of keys) this.lastTaskStatus.delete(key);
        }
    }

    async recordResult(state, node, role, taskView, round, output) {
        if (taskView === undefined) throw Object.assign(new Error(`task for ${role.name} disappeared`), { code: 'task-missing' });
        if (!TERMINAL_TASK_STATUSES.has(taskView.status) || taskView.status !== 'completed') {
            throw Object.assign(new Error(`任务 ${taskView.id ?? ''} 未成功完成（${taskView.status}）`), {
                code: 'task-failed',
                task: taskView?.id,
            });
        }
        const text = String(taskView.output ?? '');
        let parsed;
        if (output?.mode === 'json') {
            parsed = parseJsonOutput(text);
            if (output.schema !== undefined) validateShape(parsed, output.schema);
        }
        if (output?.key !== undefined) {
            state.artifacts[output.key] = {
                kind: role.role,
                role: role.name,
                nodeId: node.id,
                round,
                text,
                ...(parsed === undefined ? {} : { json: parsed }),
                taskId: taskView.id,
                at: Date.now(),
            };
        }
        state.stages.push({
            nodeId: node.id,
            role: role.name,
            taskId: taskView.id,
            attempt: 1,
            status: 'completed',
            round,
            startedAt: taskView.startedAt ?? Date.now(),
            endedAt: Date.now(),
            outputPreview: text.slice(0, 500),
        });
        trimStages(state);
        this.events.emit('taskUpdate', state.instanceId, {
            nodeId: node.id,
            role: role.name,
            taskId: taskView.id,
            status: 'completed',
            round,
        });
        await this.save(state);
    }

    async ensureMember(state, template, role, captain, { provision = false } = {}) {
        if (state.members?.[role.name] !== undefined) return;
        captain = await this.getCaptain(state);
        if (!provision && role.activation === 'conditional' && role.condition !== undefined) {
            if (!evaluateCondition(role.condition, state)) {
                throw Object.assign(new Error(`角色「${role.name}」的唤起条件不满足，但节点需要它`), { code: 'role-unavailable' });
            }
        }
        let added;
        try {
            added = await this.withCaptainRetry(state, (live) => this.teams.addMember(live, {
                name: role.name,
                role: role.role,
                executionPrompt: role.prompt,
                provider: role.provider,
                model: role.model,
                reasoningEffort: role.reasoningEffort,
            }));
        } catch (error) {
            // A previous attempt may have added the member before the state was
            // persisted; adopt it instead of failing the pipeline.
            const members = await readTeamMembers(state.workspacePath, state.teamId);
            const existing = members.find((member) => member.name === role.name);
            if (existing === undefined) throw error;
            added = { member_id: existing.id, status: existing.status };
        }
        state.members = state.members ?? {};
        state.members[role.name] = {
            roleId: role.id,
            memberId: typeof added.member_id === 'string' ? added.member_id : '',
            addedAt: Date.now(),
        };
        await this.log(state, 'info', 'hub', `成员已加入：${role.name}`);
        await this.save(state);
        await this.captureMembers(state);
    }

    async ensureMembers(state, template, roles, captain, options = {}) {
        for (const role of roles) await this.ensureMember(state, template, role, captain, options);
    }

    async captureMembers(state) {
        if (state.teamId === undefined) return;
        const members = await readTeamMembers(state.workspacePath, state.teamId);
        if (members.length === 0) return;
        state.members = state.members ?? {};
        for (const member of members) {
            if (typeof member.name !== 'string') continue;
            state.members[member.name] = {
                ...(state.members[member.name] ?? {}),
                memberId: member.id,
                status: member.status,
            };
        }
        this.isolation.learnMembers(state.instanceId, members);
    }

    buildPrompt(state, template, role, node, instruction, output, round) {
        const lines = [];
        lines.push(`你是「${role.name}」（${role.role}），本次流水线实例的角色。`);
        if (role.prompt.trim() !== '') lines.push('', role.prompt.trim());
        lines.push('', `## 当前节点：${node.id}${round > 1 ? `（第 ${round} 轮）` : ''}`);
        lines.push(instruction);
        const inputs = node.inputs ?? node.branch?.inputs ?? [];
        if (inputs.length > 0) {
            lines.push('', '## 可用输入（本条流水线 State）');
            for (const key of inputs) {
                const artifact = state.artifacts[key];
                if (artifact === undefined) {
                    lines.push(`- ${key}: （尚未产出）`);
                    continue;
                }
                lines.push(`### ${key}`, truncate(artifact.text ?? '', 4_000));
            }
        } else {
            const keys = Object.keys(state.artifacts);
            if (keys.length > 0) {
                lines.push('', '## State 摘要');
                for (const key of keys.slice(-8)) {
                    lines.push(`- ${key}: ${truncate(state.artifacts[key].text ?? '', 800)}`);
                }
            }
        }
        if (state.feedback?.comment !== undefined && state.feedback.comment !== '') {
            lines.push('', '## 人工驳回意见（必须处理）', state.feedback.comment);
        }
        lines.push('', '## 输出要求');
        if (output?.mode === 'json') {
            lines.push('输出必须是一个 JSON 对象；请把最终 JSON 放在一个 ```json 代码块中。');
            if (output.schema !== undefined) {
                lines.push('必需字段：', '```json', JSON.stringify(output.schema, null, 2), '```');
            }
        } else {
            lines.push('用清晰的文本输出结论、修改文件与验证方式。');
        }
        lines.push('', '## 约束');
        lines.push('- 只处理本条流水线实例；禁止读取其他会话或其他实例的数据。');
        lines.push('- 不要私聊其他成员；把结果写入任务报告。');
        lines.push('- 不要创建/删除团队，也不要修改任务依赖。');
        if (node.type === 'repair') lines.push('- 逐条修复 findings，并在报告中列出修改的文件。');
        return lines.join('\n');
    }

    async enterHitl(state, node) {
        state.status = 'awaiting_human';
        state.current = { nodeId: node.id, round: state.current?.round ?? 1, phase: 'idle' };
        state.hitl = {
            nodeId: node.id,
            prompt: node.prompt,
            reviewArtifacts: node.reviewArtifacts ?? [],
            rejections: state.hitlCounts?.[node.id] ?? 0,
            enteredAt: Date.now(),
        };
        await this.log(state, 'info', 'hub', `进入人工审核：${node.id}`);
        await this.snapshot(state, `hitl-${node.id}`);
        this.events.emit('hitlWaiting', state.instanceId, {
            nodeId: node.id,
            prompt: node.prompt,
            reviewArtifacts: node.reviewArtifacts ?? [],
        });
        this.notify(state);
    }

    async resolveHitl(instanceId, { decision, comment = '' }) {
        const result = await withLock(`engine:${instanceId}`, async () => {
            const state = await this.store.loadState(instanceId);
            if (state === undefined) throw Object.assign(new Error('instance not found'), { code: 'not-found' });
            if (state.status !== 'awaiting_human') throw Object.assign(new Error('instance is not waiting for a human'), { code: 'not-waiting' });
            if (decision !== 'approve' && decision !== 'reject') throw Object.assign(new Error('decision must be approve or reject'), { code: 'invalid-decision' });
            const template = await this.templates.get(state.templateId);
            const node = nodesById(template).get(state.hitl?.nodeId);
            if (node === undefined || node.type !== 'hitl') throw Object.assign(new Error('pending HITL node is missing'), { code: 'invalid-state' });
            state.hitlCounts = state.hitlCounts ?? {};
            if (decision === 'reject') {
                const count = (state.hitlCounts[node.id] ?? 0) + 1;
                state.hitlCounts[node.id] = count;
                if (count > template.defaults.maxHitlRejects) {
                    state.status = 'failed';
                    state.endedAt = Date.now();
                    state.errors.push({ at: Date.now(), code: 'hitl-rejected', message: `人工驳回次数超过 ${template.defaults.maxHitlRejects}` });
                    state.hitl = undefined;
                    await this.log(state, 'error', 'human', '人工驳回次数超限，流水线失败');
                    await this.snapshot(state, `hitl-${node.id}-rejected`);
                    this.events.emit('hitlResolved', instanceId, { nodeId: node.id, decision, comment });
                    this.events.emit('taskError', instanceId, { code: 'hitl-rejected', message: '人工驳回次数超限' });
                    this.notify(state);
                    await this.board.finish(state).catch(() => {});
                    return { resume: false };
                }
                state.status = 'running';
                state.hitl = undefined;
                state.feedback = { comment, nodeId: node.id, at: Date.now() };
                state.current = { nodeId: node.rejectTo, round: 1, phase: 'idle' };
                await this.log(state, 'warn', 'human', `人工驳回：${comment || '（未填写意见）'}`);
                await this.snapshot(state, `hitl-${node.id}-reject`);
                this.events.emit('hitlResolved', instanceId, { nodeId: node.id, decision, comment });
                this.notify(state);
                return { resume: true };
            }
            state.status = 'running';
            state.hitl = undefined;
            state.nodeDone = Math.min(state.nodeTotal, (state.nodeDone ?? 0) + 1);
            state.current = { nodeId: node.approveTo, round: 1, phase: 'idle' };
            await this.log(state, 'info', 'human', '人工审核通过');
            await this.snapshot(state, `hitl-${node.id}-approve`);
            this.events.emit('hitlResolved', instanceId, { nodeId: node.id, decision, comment });
            this.notify(state);
            return { resume: true };
        });
        if (result.resume) void this.advance(instanceId).catch((error) => this.failInstance(instanceId, error));
        return result;
    }

    async finish(state, end) {
        const failed = end.status === 'failed';
        state.status = failed ? 'failed' : 'completed';
        state.endedAt = Date.now();
        state.nodeDone = state.nodeTotal;
        state.current = { nodeId: end.id, round: 1, phase: 'idle' };
        state.hitl = undefined;
        if (end.summaryInstruction?.trim()) {
            state.summary = { instruction: end.summaryInstruction, at: Date.now() };
        }
        await this.log(state, failed ? 'error' : 'info', 'hub', failed ? '流水线按配置以失败结束' : '流水线完成');
        await this.snapshot(state, 'finished');
        this.events.emit(failed ? 'taskError' : 'taskFinished', state.instanceId, {
            outcome: failed ? 'failed' : 'completed',
            nodes: state.nodeDone,
            artifacts: Object.keys(state.artifacts),
        });
        if (failed) this.events.emit('taskFinished', state.instanceId, { outcome: 'failed' });
        this.notify(state);
        await this.board.finish(state).catch(() => {});
    }

    async failState(state, error) {
        if (state === undefined || state.status === 'terminated' || state.status === 'completed' || state.status === 'failed') return;
        state.status = 'failed';
        state.endedAt = Date.now();
        state.errors.push({ at: Date.now(), code: error?.code ?? 'pipeline-error', message: errorMessage(error) });
        await this.log(state, 'error', 'hub', `流水线失败：${errorMessage(error)}`);
        await this.snapshot(state, 'failed');
        this.events.emit('taskError', state.instanceId, {
            code: error?.code ?? 'pipeline-error',
            message: errorMessage(error),
            nodeId: state.current?.nodeId,
        });
        this.notify(state);
        await this.board.finish(state).catch(() => {});
        let captain = this.captains.get(state.instanceId);
        if (captain !== undefined && this.ctx?.agents?.get?.(captain.id) === undefined) captain = undefined;
        if (captain === undefined) captain = await this.getCaptain(state).catch(() => undefined);
        if (captain !== undefined) await this.teams.terminateTeam(captain).catch(() => {});
    }

    async failInstance(instanceId, error) {
        try {
            await withLock(`engine:${instanceId}`, async () => {
                const state = await this.store.loadState(instanceId);
                await this.failState(state, error);
            });
        } catch (failure) {
            this.logger?.warn?.(`[collab-hub] failInstance failed: ${errorMessage(failure)}`);
        }
    }

    async terminate(instanceId, reason = '用户手动终止') {
        this.controllers.get(instanceId)?.abort();
        const result = await withLock(`engine:${instanceId}`, async () => {
            const state = await this.store.loadState(instanceId);
            if (state === undefined) throw Object.assign(new Error('instance not found'), { code: 'not-found' });
            if (['completed', 'failed', 'terminated'].includes(state.status)) return { already: true };
            state.status = 'terminated';
            state.endedAt = Date.now();
            state.hitl = undefined;
            state.errors.push({ at: Date.now(), code: 'terminated', message: reason });
            await this.log(state, 'warn', 'human', `手动终止：${reason}`);
            await this.snapshot(state, 'terminated');
            let captain = this.captains.get(instanceId);
            if (captain !== undefined && this.ctx?.agents?.get?.(captain.id) === undefined) captain = undefined;
            if (captain === undefined) captain = await this.getCaptain(state).catch(() => undefined);
            if (captain !== undefined) await this.teams.terminateTeam(captain).catch(() => {});
            this.events.emit('taskFinished', instanceId, { outcome: 'terminated', reason });
            this.notify(state);
            await this.board.finish(state).catch(() => {});
            return { terminated: true };
        });
        this.isolation.unregisterInstance(instanceId);
        return result;
    }

    async getCaptain(state) {
        const cached = this.captains.get(state.instanceId);
        if (cached !== undefined) {
            // The Host may dispose an idle Agent; a stale Agent still carries an
            // id but no longer leads the durable team. Prefer the live instance.
            const live = this.ctx?.agents?.get?.(cached.id);
            if (live !== undefined) {
                this.captains.set(state.instanceId, live);
                return live;
            }
        }
        const resumed = await this.teams.resumeCaptain(state.captainSessionId);
        this.captains.set(state.instanceId, resumed.agent);
        if (!this.controllers.has(state.instanceId)) this.controllers.set(state.instanceId, new AbortController());
        return resumed.agent;
    }

    /** Retry one captain-scoped tool call once after re-resolving a stale Agent. */
    async withCaptainRetry(state, operation) {
        const captain = await this.getCaptain(state);
        try {
            return await operation(captain);
        } catch (error) {
            if (typeof error?.message !== 'string' || !/not leading any team/i.test(error.message)) throw error;
            this.captains.delete(state.instanceId);
            const resumed = await this.getCaptain(state);
            return await operation(resumed);
        }
    }

    async archiveTeam(instanceId) {
        const state = await this.store.loadState(instanceId);
        if (state === undefined) throw Object.assign(new Error('instance not found'), { code: 'not-found' });
        const captain = await this.getCaptain(state);
        return await this.teams.deleteTeam(captain);
    }

    dispose() {
        for (const controller of this.controllers.values()) {
            try {
                controller.abort();
            } catch {
                // ignore
            }
        }
        this.controllers.clear();
        this.captains.clear();
        this.lastTaskStatus.clear();
    }

    modelRoute(template) {
        if (typeof this.config.defaultProvider === 'string' && this.config.defaultProvider !== ''
            && typeof this.config.defaultModel === 'string' && this.config.defaultModel !== '') {
            return {
                provider: this.config.defaultProvider,
                model: this.config.defaultModel,
                reasoningEffort: this.config.defaultReasoningEffort,
            };
        }
        const withRoute = template.roles.find((role) => role.provider !== '' && role.model !== '');
        if (withRoute !== undefined) {
            return { provider: withRoute.provider, model: withRoute.model, reasoningEffort: withRoute.reasoningEffort };
        }
        return undefined;
    }

    async save(state) {
        state.revision = (state.revision ?? 0) + 1;
        state.updatedAt = Date.now();
        if (state.logs.length > MAX_LOGS) state.logs.splice(0, state.logs.length - MAX_LOGS);
        await this.store.saveState(state);
    }

    async snapshot(state, reason) {
        const { seq } = await this.store.snapshot(state, reason);
        state.snapshotSeq = seq;
        await this.save(state);
        this.events.emit('snapshotSaved', state.instanceId, { seq, reason });
    }

    notify(state) {
        void this.board.sync(state).catch((error) => {
            this.logger?.warn?.(`[collab-hub] board sync failed: ${errorMessage(error)}`);
        });
    }

    async log(state, level, source, message) {
        const entry = { ts: Date.now(), level, source, message: String(message).slice(0, 2_000) };
        state.logs = state.logs ?? [];
        state.logs.push(entry);
        if (state.logs.length > MAX_LOGS) state.logs.splice(0, state.logs.length - MAX_LOGS);
        this.events.emit('taskUpdate', state.instanceId, { log: entry });
        await this.store.appendJournal(state.instanceId, {
            kind: 'log',
            level,
            source,
            message: entry.message,
        }).catch(() => {});
    }

    publicInstance(state) {
        return state;
    }
}

function countNodes(template) {
    return template.nodes.filter((node) => node.type !== 'end').length;
}

function makeTeamName(templateId, instanceId) {
    const base = `hub-${templateId}-${instanceId.slice(0, 6)}`.replace(/[^A-Za-z0-9._-]/g, '-').slice(0, 80);
    return base;
}

function policyMap(template) {
    const map = new Map();
    for (const role of template.roles) {
        if (Array.isArray(role.toolPolicy?.allow) && role.toolPolicy.allow.length > 0) {
            map.set(role.name, { allow: role.toolPolicy.allow });
        }
    }
    return map;
}

function roleOf(template, roleId) {
    const role = rolesById(template).get(roleId);
    if (role === undefined) throw Object.assign(new Error(`role "${roleId}" is not declared`), { code: 'invalid-role' });
    return role;
}

/** Extract the last fenced json block, else the first balanced JSON object. */
export function parseJsonOutput(text) {
    if (typeof text !== 'string' || text.trim() === '') throw new Error('empty output');
    const fenced = [...text.matchAll(/```json\s*([\s\S]*?)```/gi)];
    const candidates = fenced.length > 0 ? fenced.map((match) => match[1]) : [text];
    for (const candidate of candidates.reverse()) {
        const parsed = tryParse(candidate);
        if (parsed !== undefined) return parsed;
    }
    const start = text.indexOf('{');
    if (start >= 0) {
        let depth = 0;
        let inString = false;
        let escape = false;
        for (let index = start; index < text.length; index += 1) {
            const char = text[index];
            if (escape) {
                escape = false;
                continue;
            }
            if (char === '\\' && inString) {
                escape = true;
                continue;
            }
            if (char === '"') {
                inString = !inString;
                continue;
            }
            if (inString) continue;
            if (char === '{') depth += 1;
            else if (char === '}') {
                depth -= 1;
                if (depth === 0) {
                    const parsed = tryParse(text.slice(start, index + 1));
                    if (parsed !== undefined) return parsed;
                    break;
                }
            }
        }
    }
    throw new Error('no JSON object found in output');
}

function tryParse(text) {
    try {
        return JSON.parse(text.trim());
    } catch {
        return undefined;
    }
}

function validateShape(value, schema) {
    if (schema === null || typeof schema !== 'object') return;
    for (const key of Object.keys(schema)) {
        if (!(key in value)) throw new Error(`output is missing required field "${key}"`);
    }
}

function taskViewOf(status, taskId) {
    const tasks = Array.isArray(status?.tasks) ? status.tasks : [];
    return tasks.find((task) => task.id === taskId);
}

function trimStages(state) {
    if (state.stages.length > MAX_STAGES) state.stages.splice(0, state.stages.length - MAX_STAGES);
}

function truncate(text, max) {
    const value = typeof text === 'string' ? text : JSON.stringify(text);
    if (value.length <= max) return value;
    return `${value.slice(0, max)}\n…（已截断）`;
}

/** Read the teams durable member roster (read-only; tolerant of a missing file). */
export async function readTeamMembers(workspacePath, teamId) {
    if (typeof workspacePath !== 'string' || typeof teamId !== 'string') return [];
    try {
        const path = join(workspacePath, '.agent-teams', teamId, 'team.json');
        const raw = JSON.parse(await readFile(path, 'utf8'));
        return Array.isArray(raw?.members) ? raw.members : [];
    } catch {
        return [];
    }
}

export function metaOf(state) {
    return {
        instanceId: state.instanceId,
        mode: state.mode,
        templateId: state.templateId,
        templateName: state.templateName,
        goal: state.goal,
        workspaceId: state.workspaceId,
        workspacePath: state.workspacePath,
        captainSessionId: state.captainSessionId,
        teamId: state.teamId,
        startedAt: state.startedAt,
    };
}
