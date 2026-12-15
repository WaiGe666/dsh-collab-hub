import assert from 'node:assert/strict';
import test from 'node:test';
import { BoardAdapter } from '../lib/board-adapter.js';

function makeBoard() {
    const tasks = new Map();
    const calls = { patches: [], sets: [], integration: [] };
    let extension;
    const host = {
        tasks: {
            create(draft, options) {
                const task = {
                    id: 'card-1',
                    title: draft.title,
                    description: draft.description,
                    prompt: draft.prompt,
                    status: 'todo',
                    integrations: { 'collab-hub': options?.payload ?? {} },
                };
                tasks.set(task.id, task);
                return task;
            },
            get(id) {
                return tasks.get(id);
            },
            setStatus(id, status) {
                const task = tasks.get(id);
                if (task !== undefined) task.status = status;
                calls.sets.push({ id, status });
            },
            patchContent(id, patch) {
                const task = tasks.get(id);
                if (task !== undefined) Object.assign(task, patch);
                calls.patches.push({ id, patch });
            },
            linked() {
                return [];
            },
        },
        integration: {
            write(id, payload) {
                const task = tasks.get(id);
                if (task !== undefined) {
                    task.integrations['collab-hub'] = {
                        ...(task.integrations['collab-hub'] ?? {}),
                        ...(payload ?? {}),
                    };
                }
                calls.integration.push({ id, payload });
            },
        },
    };
    const board = {
        registerExtension(candidate) {
            extension = candidate;
            candidate.start?.(host);
            return () => {};
        },
        get extension() {
            return extension;
        },
    };
    return { board, host, tasks, calls };
}

function makeService() {
    const calls = { resolveHitl: [], cards: new Map() };
    return {
        calls,
        listInstances: () => [],
        getInstance: (id) => ({ instanceId: id }),
        resolveHitl: async (id, decision) => {
            calls.resolveHitl.push({ id, decision });
            return { ok: true };
        },
        rememberCard: (instanceId, cardId) => {
            if (cardId === undefined) calls.cards.delete(instanceId);
            else calls.cards.set(instanceId, cardId);
        },
        cardIdOf: (instanceId) => calls.cards.get(instanceId),
        forgetCard: () => {},
    };
}

function instance(overrides) {
    return {
        instanceId: 'inst-1',
        mode: 'template',
        templateId: 'toy-smoke',
        templateName: '玩具冒烟流水线',
        goal: 'g',
        workspacePath: 'C:\\ws',
        workspaceId: 'ws-1',
        status: 'running',
        current: { nodeId: 'analyze', round: 1 },
        nodeDone: 0,
        nodeTotal: 6,
        hitl: undefined,
        errors: [],
        ...overrides,
    };
}

test('board: create, HITL title/payload, completion, actions', async () => {
    const { board, host, tasks, calls } = makeBoard();
    const service = makeService();
    const adapter = new BoardAdapter({ ctx: { get: (name) => (name === 'taskBoard' ? board : undefined), on: () => () => {} }, logger: console, service, extensionId: 'collab-hub', retryMs: 60_000 });
    adapter.start();
    await adapter.ensureCard(instance());
    assert.equal(tasks.size, 1);
    assert.equal(service.calls.cards.get('inst-1'), 'card-1');
    assert.equal(tasks.get('card-1').status, 'running');
    assert.equal(tasks.get('card-1').title, '[协同枢纽] 玩具冒烟流水线 · inst-1'.replace('inst-1', 'inst-1'));

    await adapter.sync(instance({ status: 'awaiting_human', nodeDone: 1, hitl: { nodeId: 'review', prompt: '请审核', rejections: 0 } }));
    const hitlCard = tasks.get('card-1');
    assert.ok(hitlCard.title.startsWith('[人工待审核]'));
    assert.equal(hitlCard.integrations['collab-hub'].phase, 'awaiting_human');
    assert.equal(hitlCard.integrations['collab-hub'].hitl.nodeId, 'review');

    await adapter.sync(instance({ status: 'running', nodeDone: 3 }));
    assert.ok(tasks.get('card-1').title.startsWith('[协同枢纽]'));
    // The stale HITL block is cleared explicitly, not merged forward.
    assert.equal(tasks.get('card-1').integrations['collab-hub'].hitl, null);
    assert.equal(tasks.get('card-1').status, 'running');

    await adapter.sync(instance({ status: 'completed', nodeDone: 6 }));
    assert.ok(tasks.get('card-1').title.startsWith('[已完成]'));
    assert.equal(tasks.get('card-1').status, 'done');

    await adapter.handleAction({ extensionId: 'collab-hub', action: 'approve-hitl', taskId: 'card-1', payload: { instanceId: 'inst-1' } });
    assert.deepEqual(service.calls.resolveHitl.at(-1), { id: 'inst-1', decision: { decision: 'approve' } });
    await adapter.handleAction({ extensionId: 'collab-hub', action: 'reject-hitl', taskId: 'card-1', payload: { instanceId: 'inst-1', comment: '补充' } });
    assert.deepEqual(service.calls.resolveHitl.at(-1), { id: 'inst-1', decision: { decision: 'reject', comment: '补充' } });

    adapter.dispose();
    assert.ok(calls.sets.some((entry) => entry.status === 'running'));
    assert.ok(calls.sets.some((entry) => entry.status === 'done'));
    assert.equal(host.tasks.get('card-1')?.status, 'done');
});

test('board: absent board service degrades without throwing', async () => {
    const service = makeService();
    const adapter = new BoardAdapter({ ctx: { get: () => undefined, on: () => () => {} }, logger: console, service, retryMs: 60_000 });
    adapter.start();
    await adapter.ensureCard(instance());
    await adapter.sync(instance());
    await adapter.finish(instance({ status: 'completed' }));
    adapter.dispose();
    assert.equal(service.calls.cards.size, 0);
});
