import assert from 'node:assert/strict';
import test from 'node:test';
import { MemberIsolation } from '../lib/isolation.js';

function makeTools(names) {
    const calls = { restrict: [], guard: [] };
    return {
        calls,
        restrict(filter) {
            calls.restrict.push(filter);
            return () => {};
        },
        guard(fn) {
            calls.guard.push(fn);
            return () => {};
        },
        schemas() {
            return names.map((name) => ({ name }));
        },
        get(name) {
            return names.includes(name) ? { name } : undefined;
        },
    };
}

function makeAgent(id, parentSession, toolNames) {
    const tools = makeTools(toolNames);
    return {
        id,
        session: { header: { parentSession } },
        ctx: {
            tools,
            effect() {
                return () => {};
            },
        },
        tools,
    };
}

const GLOBAL_TOOLS = [
    'read', 'grep', 'write', 'edit', 'bash', 'pwsh',
    'send_message', 'session_search', 'session_event_search', 'session_trace',
    'task_board_list', 'task_board_create', 'squads_list', 'workflow',
    'agent_teams_create', 'agent_teams_create_task', 'agent_teams_add_member',
    'agent_teams_claim_task', 'agent_teams_update_task', 'agent_teams_send_message',
    'agent_teams_status', 'agent_teams_delete',
];

test('isolation: member message/read/orchestration surface', () => {
    const captain = { id: 'captain-1', session: { header: {} }, ctx: {} };
    const member = makeAgent('member-1', 'captain-1', GLOBAL_TOOLS);
    const events = [];
    const ctx = {
        tools: makeTools(GLOBAL_TOOLS),
        agents: {
            list: () => [captain, member],
            get: (id) => (id === 'member-1' ? member : undefined),
        },
        on: (name, callback) => {
            events.push({ name, callback });
            return () => {};
        },
    };
    const isolation = new MemberIsolation({ ctx, logger: console });
    isolation.start();
    assert.equal(events[0].name, 'agent/created');
    const policies = new Map([['PM', { allow: ['read', 'grep'] }]]);
    isolation.learnMembers('inst-1', [{ id: 'member-1', name: 'PM' }]);
    isolation.registerInstance('inst-1', captain, policies);
    // Allow-list: read/grep plus the four coordination tools; unknown names are
    // filtered out before restrict() so the Host never rejects the mask.
    const allow = member.tools.calls.restrict.find((filter) => Array.isArray(filter.allow));
    assert.ok(allow, 'allow-list restriction installed');
    assert.deepEqual([...allow.allow].sort(), ['agent_teams_claim_task', 'agent_teams_send_message', 'agent_teams_status', 'agent_teams_update_task', 'grep', 'read'].sort());
    // Deny-list removes session reads, board, orchestrators and captain-only tools.
    const deny = member.tools.calls.restrict.find((filter) => Array.isArray(filter.deny));
    assert.ok(deny, 'deny-list restriction installed');
    for (const name of ['session_search', 'session_event_search', 'task_board_list', 'squads_list', 'workflow', 'agent_teams_create_task', 'agent_teams_add_member', 'agent_teams_delete']) {
        assert.ok(deny.deny.includes(name), `${name} denied`);
    }
    assert.ok(!deny.deny.includes('agent_teams_claim_task'), 'coordination tool kept');
    // Guard: native send_message denied; peer DM denied; captain report allowed.
    const guard = member.tools.calls.guard[0];
    assert.equal(typeof guard({ name: 'send_message', arguments: {} }), 'string');
    assert.equal(typeof guard({ name: 'agent_teams_send_message', arguments: { to: 'peer' } }), 'string');
    assert.equal(guard({ name: 'agent_teams_send_message', arguments: { to: 'captain' } }), undefined);
    assert.equal(typeof guard({ name: 'agent_teams_create_task', arguments: {} }), 'string');
    assert.equal(guard({ name: 'read', arguments: { file_path: 'x' } }), undefined);
    isolation.dispose();
});

test('isolation: non-member agents are untouched', () => {
    const captain = { id: 'captain-1', session: { header: {} }, ctx: {} };
    const outsider = makeAgent('outsider-1', 'other-parent', GLOBAL_TOOLS);
    const ctx = {
        tools: makeTools(GLOBAL_TOOLS),
        agents: { list: () => [captain, outsider], get: () => undefined },
        on: () => () => {},
    };
    const isolation = new MemberIsolation({ ctx, logger: console });
    isolation.start();
    isolation.registerInstance('inst-1', captain, new Map());
    assert.equal(outsider.tools.calls.restrict.length, 0);
    assert.equal(outsider.tools.calls.guard.length, 0);
    isolation.dispose();
});
