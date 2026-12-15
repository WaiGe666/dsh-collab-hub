/**
 * Hub-layer isolation for AgentTeams member agents.
 *
 * The hub never edits teams source. It attaches public `tools.restrict()` and
 * `tools.guard()` to each member Agent's own context:
 *  - no direct messages to peers (only `to: captain` is admitted);
 *  - no native `send_message` bypass;
 *  - no session-history reads, no task-board/agent-orchestrator tools;
 *  - optional per-role tool allow-list (Studio tool sets / template policy).
 *
 * This is a model-facing tool boundary, not an OS sandbox; the state itself is
 * stored outside the workspace so workspace tools cannot read another instance.
 * @module dsh-collab-hub/isolation
 */
import { errorMessage } from './util.js';

const MEMBER_COORDINATION_TOOLS = [
    'agent_teams_claim_task',
    'agent_teams_update_task',
    'agent_teams_send_message',
    'agent_teams_status',
];

const DENY_TOOL_PATTERNS = [
    /^session_/,
    /^sessions_/,
    /^task_board_/,
    /^squads_/,
    /^collab_hub_/,
    /^studio_/,
    /^subagent$/,
    /^subagent_fork$/,
    /^workflow$/,
    // Captain-only orchestration, denied at the hub layer even when a
    // late-added member did not receive the upstream member tool filter.
    /^agent_teams_(create|approve|edit_plan|add_member|remove_member|create_task|reassign_task|amend_task|resume|delete)$/,
];

export class MemberIsolation {
    constructor({ ctx, logger }) {
        this.ctx = ctx;
        this.logger = logger;
        this.captains = new Map(); // instanceId -> captain Agent
        this.memberNameById = new Map(); // sessionId -> member name (per instance)
        this.memberInstanceById = new Map(); // sessionId -> instanceId
        this.policies = new Map(); // instanceId -> Map<memberName, { allow }>
        this.applied = new Map(); // sessionId -> disposers
        this.allowApplied = new Set(); // sessionId whose role allow-list is applied
        this.disposers = [];
    }

    start() {
        const attach = (agent) => {
            try {
                this.attachIfMember(agent);
            } catch (error) {
                this.logger?.warn?.(`[collab-hub] isolation attach failed: ${errorMessage(error)}`);
            }
        };
        const offCreated = this.ctx.on('agent/created', (payload) => {
            if (payload?.agent !== undefined) attach(payload.agent);
        });
        if (typeof offCreated === 'function') this.disposers.push(offCreated);
        try {
            for (const agent of this.ctx.agents.list()) attach(agent);
        } catch {
            // agents service absent: nothing to do until creation events arrive.
        }
    }

    registerInstance(instanceId, captain, policies = new Map()) {
        this.captains.set(instanceId, captain);
        this.policies.set(instanceId, policies);
        try {
            for (const agent of this.ctx.agents.list()) this.attachIfMember(agent);
        } catch {
            // best effort
        }
    }

    unregisterInstance(instanceId) {
        this.captains.delete(instanceId);
        this.policies.delete(instanceId);
        for (const [sessionId, owner] of this.memberInstanceById) {
            if (owner === instanceId) this.detach(sessionId);
        }
    }

    /** Learn member names from the durable team file (name -> session id). */
    learnMembers(instanceId, members) {
        for (const member of members ?? []) {
            if (typeof member?.id !== 'string' || member.id === '') continue;
            if (typeof member?.name !== 'string' || member.name === '') continue;
            this.memberInstanceById.set(member.id, instanceId);
            this.memberNameById.set(member.id, member.name);
        }
        // Policy may have been registered before the member spawned, or learned
        // after the universal guard was attached.
        for (const [sessionId, owner] of this.memberInstanceById) {
            if (owner !== instanceId) continue;
            const agent = this.ctx.agents.get?.(sessionId);
            if (agent === undefined) continue;
            const memberName = this.memberNameById.get(sessionId);
            const policy = memberName === undefined ? undefined : this.policies.get(instanceId)?.get(memberName);
            if (policy?.allow !== undefined && !this.allowApplied.has(sessionId)) {
                this.applyAllowList(agent, policy.allow, memberName);
            }
            if (!this.applied.has(sessionId)) this.attachIfMember(agent);
        }
    }

    applyAllowList(agent, allow, memberName) {
        if (!Array.isArray(allow) || allow.length === 0) return;
        try {
            const filtered = this.filterKnownTools(agent, [...new Set([...allow, ...MEMBER_COORDINATION_TOOLS])]);
            const dispose = agent.ctx.tools.restrict({ allow: filtered });
            if (typeof dispose === 'function') {
                const list = this.applied.get(agent.id);
                if (list === undefined) dispose();
                else list.push(dispose);
            }
            this.allowApplied.add(agent.id);
        } catch (error) {
            this.logger?.warn?.(`[collab-hub] member allow-list failed for ${memberName ?? agent.id}: ${errorMessage(error)}`);
        }
    }

    memberNameOf(sessionId) {
        return this.memberNameById.get(sessionId);
    }

    instanceOf(sessionId) {
        return this.memberInstanceById.get(sessionId);
    }

    isMemberSession(sessionId) {
        return this.memberInstanceById.has(sessionId);
    }

    attachIfMember(agent) {
        if (agent === undefined || this.applied.has(agent.id)) return;
        let instanceId;
        for (const [candidateId, captain] of this.captains) {
            if (isChildOf(this.ctx, agent, captain)) {
                instanceId = candidateId;
                break;
            }
        }
        if (instanceId === undefined) return;
        this.memberInstanceById.set(agent.id, instanceId);
        const memberName = this.memberNameById.get(agent.id);
        const policy = memberName === undefined ? undefined : this.policies.get(instanceId)?.get(memberName);
        const disposers = [];
        const tools = agent.ctx?.tools;
        if (tools === undefined) return;
        this.applied.set(agent.id, disposers);
        // 1) Allow-list (Studio tool set / template policy), plus the four
        //    coordination tools. Intersects with any earlier restriction.
        if (policy?.allow !== undefined && !this.allowApplied.has(agent.id)) {
            this.applyAllowList(agent, policy.allow, memberName);
        }
        // 2) Remove session/board/orchestrator tools from the visible surface.
        try {
            const visible = this.visibleToolNames(agent);
            const denied = visible.filter((name) => DENY_TOOL_PATTERNS.some((pattern) => pattern.test(name)));
            if (denied.length > 0) {
                const dispose = tools.restrict({ deny: denied });
                if (typeof dispose === 'function') disposers.push(dispose);
            }
        } catch (error) {
            this.logger?.warn?.(`[collab-hub] member deny-list failed: ${errorMessage(error)}`);
        }
        // 3) Argument-dependent guard: members may only report to the captain.
        try {
            const dispose = tools.guard((exec) => {
                if (exec?.name === 'send_message') {
                    return 'direct agent messaging is disabled for pipeline members; report through agent_teams_send_message to the captain';
                }
                if (exec?.name === 'agent_teams_send_message') {
                    const target = typeof exec.arguments?.to === 'string' ? exec.arguments.to.trim().toLowerCase() : '';
                    if (target !== 'captain') {
                        return 'direct member-to-member messaging is disabled; write results through your task report and the pipeline State';
                    }
                }
                if (DENY_TOOL_PATTERNS.some((pattern) => pattern.test(exec?.name ?? ''))) {
                    return 'this tool is not available to pipeline members';
                }
                return undefined;
            });
            if (typeof dispose === 'function') disposers.push(dispose);
        } catch (error) {
            this.logger?.warn?.(`[collab-hub] member guard failed: ${errorMessage(error)}`);
        }
        if (typeof agent.ctx?.effect === 'function') {
            agent.ctx.effect(() => () => {
                for (const dispose of disposers.splice(0)) {
                    try {
                        dispose();
                    } catch {
                        // ignore
                    }
                }
            }, 'collab-hub: member isolation lifetime');
        }
    }

    detach(sessionId) {
        const disposers = this.applied.get(sessionId);
        if (disposers !== undefined) {
            for (const dispose of disposers.splice(0)) {
                try {
                    dispose();
                } catch {
                    // ignore
                }
            }
        }
        this.applied.delete(sessionId);
    }

    visibleToolNames(agent) {
        try {
            const globalSchemas = this.ctx.tools?.schemas?.() ?? [];
            if (globalSchemas.length > 0) return globalSchemas.map((schema) => schema.name);
        } catch {
            // fall through to the agent view
        }
        try {
            const schemas = agent.ctx?.tools?.schemas?.() ?? [];
            return schemas.map((schema) => schema.name);
        } catch {
            return [];
        }
    }

    filterKnownTools(agent, names) {
        const visible = new Set(this.visibleToolNames(agent));
        return names.filter((name) => visible.has(name));
    }

    dispose() {
        for (const off of this.disposers.splice(0)) {
            try {
                off();
            } catch {
                // ignore
            }
        }
        for (const sessionId of [...this.applied.keys()]) this.detach(sessionId);
    }
}

function isChildOf(ctx, agent, captain) {
    if (agent === undefined || captain === undefined) return false;
    try {
        const parent = agent.session?.header?.parentSession;
        if (parent !== undefined && parent === captain.id) return true;
        if (typeof ctx.agents?.isOwnedBy === 'function') return ctx.agents.isOwnedBy(agent.id, captain) === true;
    } catch {
        return false;
    }
    return false;
}
