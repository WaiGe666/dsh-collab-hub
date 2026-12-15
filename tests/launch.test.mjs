import assert from 'node:assert/strict';
import test from 'node:test';
import { resolveWorkspaceForRequest } from '../lib/capabilities.js';

function makeCtx({ cwd = 'C:\\ws', resolveByPath } = {}) {
    const workspace = { id: 'ws1', path: 'C:\\ws', title: 'Workspace' };
    return {
        get(name) {
            if (name === 'workspaceRegistry') {
                return {
                    list: () => [workspace],
                    resolveByPath: resolveByPath ?? (async (path) => (path === workspace.path ? workspace : undefined)),
                };
            }
            if (name === 'sessionController') {
                return {
                    inspect: async (sessionId) => {
                        if (sessionId === 'session-missing') throw new Error('not found');
                        return { meta: cwd === undefined ? {} : { cwd } };
                    },
                };
            }
            return undefined;
        },
    };
}

test('launch: explicit workspaceId wins', async () => {
    const resolved = await resolveWorkspaceForRequest(makeCtx(), { workspaceId: 'ws1' });
    assert.deepEqual(resolved, { workspaceId: 'ws1', path: 'C:\\ws', title: 'Workspace' });
});

test('launch: session cwd resolves to a registered workspace', async () => {
    const resolved = await resolveWorkspaceForRequest(makeCtx(), { sessionId: 'session-a' });
    assert.deepEqual(resolved, { workspaceId: 'ws1', path: 'C:\\ws', title: 'Workspace' });
});

test('launch: unregistered cwd becomes a path-only workspace', async () => {
    const resolved = await resolveWorkspaceForRequest(makeCtx({ cwd: 'C:\\other', resolveByPath: async () => undefined }), { sessionId: 'session-a' });
    assert.deepEqual(resolved, { workspaceId: undefined, path: 'C:\\other', title: 'C:\\other' });
});

test('launch: resolveByPath failure falls back to the path', async () => {
    const resolved = await resolveWorkspaceForRequest(makeCtx({ resolveByPath: async () => { throw new Error('missing'); } }), { sessionId: 'session-a' });
    assert.equal(resolved.workspaceId, 'ws1');
    assert.equal(resolved.path, 'C:\\ws');
});

test('launch: no cwd or missing session yields undefined', async () => {
    assert.equal(await resolveWorkspaceForRequest(makeCtx({ cwd: null }), { sessionId: 'session-a' }), undefined);
    assert.equal(await resolveWorkspaceForRequest(makeCtx(), { sessionId: 'session-missing' }), undefined);
    assert.equal(await resolveWorkspaceForRequest(makeCtx(), {}), undefined);
});
