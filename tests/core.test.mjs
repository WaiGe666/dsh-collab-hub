import assert from 'node:assert/strict';
import test from 'node:test';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { evaluateCondition, getPath } from '../lib/expr.js';
import { normalizeTemplate } from '../lib/template-schema.js';
import { parseJsonOutput } from '../lib/engine.js';
import { mapStudioRoster, buildKickoffPrompt } from '../lib/studio-adapter.js';
import { TemplateStore, InstanceStore } from '../lib/storage.js';
import { PipelineEngine } from '../lib/engine.js';
import { HubEvents } from '../lib/events.js';

const TOY = JSON.parse(await readFile(new URL('../templates/toy-smoke.json', import.meta.url), 'utf8'));
const MES = JSON.parse(await readFile(new URL('../templates/mes-cotton.json', import.meta.url), 'utf8'));

test('expr: path + operators', () => {
    const state = { artifacts: { req: { json: { frontendNeeded: true } }, plan: { text: 'abc' } }, n: 3 };
    assert.equal(getPath(state, 'artifacts.req.json.frontendNeeded'), true);
    assert.equal(evaluateCondition({ path: 'artifacts.req.json.frontendNeeded', op: 'eq', value: true }, state), true);
    assert.equal(evaluateCondition({ path: 'artifacts.plan.text', op: 'contains', value: 'b' }, state), true);
    assert.equal(evaluateCondition({ path: 'missing.path', op: 'exists' }, state), false);
    assert.equal(evaluateCondition({ path: 'n', op: 'gt', value: 2 }, state), true);
    assert.equal(evaluateCondition({ path: 'n', op: 'lt', value: 2 }, state), false);
    assert.equal(evaluateCondition({ path: 'n', op: 'nef', value: 2 }, state), false);
});

test('templates: built-in templates normalize cleanly', () => {
    const toy = normalizeTemplate(TOY);
    assert.equal(toy.ok, true, toy.errors.join('\n'));
    const mes = normalizeTemplate(MES);
    assert.equal(mes.ok, true, mes.errors.join('\n'));
    assert.equal(mes.template.roles.length, 7);
    assert.equal(mes.template.nodes.find((node) => node.id === 'loop').maxIterations, 5);
    assert.ok(mes.template.roles.some((role) => role.id === 'textile' && role.name.includes('TextileBiz')));
});

test('templates: invalid documents are rejected with field errors', () => {
    const broken = JSON.parse(JSON.stringify(TOY));
    broken.nodes[0].next = 'does-not-exist';
    broken.roles[0].id = 'bad id!';
    const result = normalizeTemplate(broken);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some((error) => error.includes('unknown node')));
    assert.ok(result.errors.some((error) => error.includes('roles[0].id')));
    const cycle = normalizeTemplate({ ...TOY, nodes: [{ id: 'a', type: 'agent', role: 'pm', instruction: 'x', output: { key: 'x' }, next: 'b' }, { id: 'b', type: 'agent', role: 'pm', instruction: 'x', output: { key: 'y' }, next: 'a' }], startNodeId: 'a' });
    assert.equal(cycle.ok, true, 'graph cycles are bounded at runtime by maxHops');
});

test('json output: fenced, bare and balanced extraction', () => {
    assert.deepEqual(parseJsonOutput('hello\n```json\n{"verdict":"pass","findings":[]}\n```'), { verdict: 'pass', findings: [] });
    assert.deepEqual(parseJsonOutput('{"a":1}'), { a: 1 });
    assert.deepEqual(parseJsonOutput('text before {"a":{"b":2}} text after'), { a: { b: 2 } });
    assert.throws(() => parseJsonOutput('no json here'), /no JSON/);
});

test('studio mapping: prompts, tools and warnings', () => {
    const document = {
        agents: [
            { id: 'pm', name: '产品经理', note: '梳理需求', promptSets: ['base'], toolSets: ['read'], model: { provider: 'p', model: 'm' } },
            { id: 'ui', name: 'UI', promptSets: ['missing'], skillSets: ['sk'], fallbacks: [{ provider: 'x', model: 'y' }] },
        ],
        promptSets: [{ id: 'base', sections: [{ name: 'persona', text: '你是产品经理' }, { name: 'platform', text: '' }] }],
        toolSets: [{ id: 'read', tools: ['read', 'grep'] }],
        skillSets: [{ id: 'sk', skills: ['x'] }],
        bindings: { presets: [{ presetId: 'standard', agentId: 'pm' }] },
    };
    const mapped = mapStudioRoster(document);
    assert.equal(mapped.ok, true);
    assert.equal(mapped.roster.length, 2);
    assert.equal(mapped.roster[0].name, '产品经理');
    assert.ok(mapped.roster[0].prompt.includes('你是产品经理'));
    assert.deepEqual(mapped.roster[0].toolAllow, ['read', 'grep']);
    assert.equal(mapped.roster[0].provider, 'p');
    assert.ok(mapped.warnings.some((warning) => warning.includes('skill')));
    assert.ok(mapped.warnings.some((warning) => warning.includes('备用模型')));
    assert.equal(mapped.leadAgentId, 'pm');
    const kickoff = buildKickoffPrompt({ goal: 'g', roster: mapped.roster, teamName: 't', workspacePath: '/w' });
    assert.ok(kickoff.includes('agent_teams_add_member'));
    assert.ok(kickoff.includes('产品经理'));
});

test('storage: atomic save + snapshot pruning + template roundtrip', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'collab-hub-store-'));
    try {
        const templates = new TemplateStore({ dir: join(dir, 'templates') });
        const saved = await templates.save(TOY);
        assert.equal(saved.template.id, 'toy-smoke');
        assert.equal((await templates.list()).length, 1);
        assert.equal((await templates.get('toy-smoke')).name, '玩具冒烟流水线');
        const store = new InstanceStore({ dir: join(dir, 'instances'), keepSnapshots: 2 });
        const state = {
            instanceId: 'inst-1', mode: 'template', templateId: 'toy-smoke', templateName: 't',
            title: 't', goal: 'g', workspaceId: 'w', workspacePath: dir,
            captainSessionId: 'cap', status: 'running', startedAt: 1, updatedAt: 1,
            stages: [], artifacts: {}, reviews: [], iterations: {}, members: {}, logs: [], errors: [],
            snapshotSeq: 0, nodeTotal: 3, nodeDone: 0,
        };
        await store.create({ instanceId: 'inst-1' }, state);
        for (let index = 0; index < 4; index += 1) await store.snapshot(state, `r${index}`);
        assert.equal((await store.listSnapshots('inst-1')).length, 2);
        const listed = await store.listInstances();
        assert.equal(listed.length, 1);
        await store.appendJournal('inst-1', { kind: 'test' });
        assert.ok((await store.journalTail('inst-1')).length >= 1);
        await store.recordCaptain('session-cap-1');
        await store.recordCaptain('session-cap-1');
        assert.deepEqual(await store.listCaptains(), ['session-cap-1']);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

// --- engine with a fake AgentTeams -------------------------------------------

function makeFakeTeams({ reviewPass = true } = {}) {
    let teamSeq = 0;
    const descriptions = [];
    const teams = {
        reviewPass,
        descriptions,
        async createCaptain() {
            return { sessionId: 'session-cap', agent: { id: 'session-cap' } };
        },
        async resumeCaptain() {
            return { sessionId: 'session-cap', agent: { id: 'session-cap' } };
        },
        async archiveSession() {
            return true;
        },
        async createTeam() {
            teamSeq += 1;
            return { team_id: `team-${teamSeq}`, team_name: 'team' };
        },
        async addMember(_captain, member) {
            return { member_id: `member-${member.name}`, status: 'idle' };
        },
        async createTask(_captain, task) {
            descriptions.push(task.description ?? '');
            const id = `task-${descriptions.length}`;
            this.tasks = this.tasks ?? new Map();
            this.tasks.set(id, task);
            return { task_id: id, subject: task.subject, status: 'pending', kind: 'work' };
        },
        async waitForTasks(_captain, taskIds) {
            const tasks = taskIds.map((id) => {
                const task = this.tasks.get(id);
                const subject = task?.subject ?? '';
                const review = /rev:r\d+:/.test(subject);
                let output = 'done';
                if (review) output = this.reviewPass ? '```json\n{"verdict":"pass","findings":[]}\n```' : '```json\n{"verdict":"fail","findings":[{"id":"F1","severity":"high","problem":"p","requiredFix":"fix"}]}\n```';
                else if (subject.includes('PM 产品经理')) output = '```json\n{"needFrontend":true,"summary":"s"}\n```';
                else if (subject.includes('FE 前端工程师') || subject.includes('BE 后端工程师')) output = '```json\n{"summary":"code","files":["a.js"]}\n```';
                return { id, status: 'completed', assignee: 'x', output };
            });
            return { tasks };
        },
        async status() {
            return { tasks: [] };
        },
        async deleteTeam() {
            return { deleted: true };
        },
        async terminateTeam() {
            return { deleted: true };
        },
    };
    return teams;
}

function makeHarness({ reviewPass = true } = {}) {
    const teams = makeFakeTeams({ reviewPass });
    const isolation = {
        registerInstance() {},
        unregisterInstance() {},
        learnMembers() {},
        isMemberSession() { return false; },
        instanceOf() {},
        memberNameOf() {},
    };
    const board = { ensureCard: async () => {}, sync: async () => {}, finish: async () => {} };
    const events = new HubEvents();
    return { teams, isolation, board, events };
}

async function waitFor(fn, timeoutMs = 15_000) {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        const value = await fn();
        if (value) return value;
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error('waitFor timed out');
}

/** Deterministic in-memory store for engine tests; real FS is covered separately. */
function makeMemoryStore() {
    const states = new Map();
    const clone = (value) => JSON.parse(JSON.stringify(value));
    return {
        async create(_meta, state) { states.set(state.instanceId, clone(state)); },
        async loadState(instanceId) {
            const state = states.get(instanceId);
            return state === undefined ? undefined : clone(state);
        },
        async saveState(state) { states.set(state.instanceId, clone(state)); },
        async snapshot(state) { return { seq: (state.snapshotSeq ?? 0) + 1, name: 'memory' }; },
        async appendJournal() {},
        async recordCaptain() {},
        async listCaptains() { return []; },
        async listInstances() {
            return [...states.values()].map((state) => ({
                instanceId: state.instanceId,
                mode: state.mode,
                templateId: state.templateId,
                templateName: state.templateName,
                title: state.title,
                status: state.status,
                startedAt: state.startedAt,
                updatedAt: state.updatedAt,
                captainSessionId: state.captainSessionId,
                current: state.current,
                progress: { done: state.nodeDone ?? 0, total: state.nodeTotal ?? 0 },
            }));
        },
    };
}

test('engine: parallel → HITL approve → condition → UI → loop pass → end', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'collab-hub-engine-'));
    try {
        const templates = new TemplateStore({ dir: join(dir, 'templates') });
        await templates.save(TOY);
        const store = makeMemoryStore();
        const { teams, isolation, board, events } = makeHarness();
        const engine = new PipelineEngine({
            ctx: {}, logger: console, config: { pollIntervalMs: 10 },
            teams, store, templates, events, isolation, board,
        });
        const state = await engine.start({ template: (await templates.get('toy-smoke')), goal: 'g', workspace: { path: dir, workspaceId: 'w' } });
        const hitl = await waitFor(async () => {
            const current = await store.loadState(state.instanceId);
            return current?.status === 'awaiting_human' ? current : undefined;
        });
        assert.equal(hitl.hitl.nodeId, 'review');
        assert.ok(hitl.artifacts.brief?.json?.needFrontend === true);
        await engine.resolveHitl(state.instanceId, { decision: 'approve' });
        const done = await waitFor(async () => {
            const current = await store.loadState(state.instanceId);
            return current?.status === 'completed' ? current : undefined;
        });
        assert.equal(done.status, 'completed');
        assert.ok(done.artifacts.ui?.text);
        assert.ok(done.reviews.length >= 1);
        assert.equal(done.reviews.at(-1).passed, true);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

test('engine: HITL reject injects feedback and re-runs the target', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'collab-hub-engine-reject-'));
    try {
        const templates = new TemplateStore({ dir: join(dir, 'templates') });
        await templates.save(TOY);
        const store = makeMemoryStore();
        const { teams, isolation, board, events } = makeHarness();
        const engine = new PipelineEngine({ ctx: {}, logger: console, config: { pollIntervalMs: 10 }, teams, store, templates, events, isolation, board });
        const state = await engine.start({ template: await templates.get('toy-smoke'), goal: 'g', workspace: { path: dir } });
        await waitFor(async () => (await store.loadState(state.instanceId))?.status === 'awaiting_human');
        await engine.resolveHitl(state.instanceId, { decision: 'reject', comment: '请补充车间排产场景' });
        await waitFor(async () => {
            const current = await store.loadState(state.instanceId);
            return current?.status === 'awaiting_human' && (current.hitlCounts?.review ?? 0) >= 1;
        });
        const current = await store.loadState(state.instanceId);
        assert.ok(teams.descriptions.some((description) => description.includes('请补充车间排产场景')));
        assert.ok((current.hitlCounts?.review ?? 0) >= 1);
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

test('engine: loop exhaustion routes to HITL', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'collab-hub-engine-exhaust-'));
    try {
        const templates = new TemplateStore({ dir: join(dir, 'templates') });
        const raw = JSON.parse(JSON.stringify(TOY));
        raw.id = 'toy-fail';
        raw.nodes.find((node) => node.id === 'loop').maxIterations = 1;
        await templates.save(raw);
        const store = makeMemoryStore();
        const { teams, isolation, board, events } = makeHarness({ reviewPass: false });
        const engine = new PipelineEngine({ ctx: {}, logger: console, config: { pollIntervalMs: 10 }, teams, store, templates, events, isolation, board });
        const state = await engine.start({ template: await templates.get('toy-fail'), goal: 'g', workspace: { path: dir } });
        await waitFor(async () => (await store.loadState(state.instanceId))?.status === 'awaiting_human');
        await engine.resolveHitl(state.instanceId, { decision: 'approve' });
        // After the first HITL approval the failure loop runs and reaches hitl_done.
        const current = await waitFor(async () => {
            const value = await store.loadState(state.instanceId);
            return value?.hitl?.nodeId === 'hitl_done' ? value : undefined;
        });
        assert.equal(current.hitl.nodeId, 'hitl_done');
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});

test('engine: terminate marks the instance terminated', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'collab-hub-engine-terminate-'));
    try {
        const templates = new TemplateStore({ dir: join(dir, 'templates') });
        await templates.save(TOY);
        const store = makeMemoryStore();
        const { teams, isolation, board, events } = makeHarness();
        const engine = new PipelineEngine({ ctx: {}, logger: console, config: { pollIntervalMs: 10 }, teams, store, templates, events, isolation, board });
        const state = await engine.start({ template: await templates.get('toy-smoke'), goal: 'g', workspace: { path: dir } });
        await waitFor(async () => (await store.loadState(state.instanceId))?.status === 'awaiting_human');
        await engine.terminate(state.instanceId, 'test');
        const current = await store.loadState(state.instanceId);
        assert.equal(current.status, 'terminated');
    } finally {
        await rm(dir, { recursive: true, force: true });
    }
});
