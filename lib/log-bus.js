/**
 * Member activity → `memberLog` events.
 *
 * Only sessions already known to be members of a hub instance are observed, so
 * no other session's transcript ever reaches the hub event bus.
 * @module dsh-collab-hub/log-bus
 */
export class MemberLogBus {
    constructor({ ctx, logger, events, isolation, journal, throttleMs = 250, maxText = 1_200 }) {
        this.ctx = ctx;
        this.logger = logger;
        this.events = events;
        this.isolation = isolation;
        this.journal = journal;
        this.throttleMs = throttleMs;
        this.maxText = maxText;
        this.lastEmit = new Map();
        this.disposers = [];
    }

    start() {
        const off = this.ctx.on('session/event', (session, event) => {
            try {
                this.handle(session, event);
            } catch (error) {
                this.logger?.warn?.(`[collab-hub] member log failed: ${String(error)}`);
            }
        });
        if (typeof off === 'function') this.disposers.push(off);
    }

    handle(session, event) {
        const sessionId = session?.id ?? session;
        if (typeof sessionId !== 'string' || !this.isolation.isMemberSession(sessionId)) return;
        const instanceId = this.isolation.instanceOf(sessionId);
        const member = this.isolation.memberNameOf(sessionId) ?? sessionId;
        const type = event?.type;
        let kind;
        let text;
        if (type === 'assistant/message') {
            const content = event.data?.message?.content;
            if (!Array.isArray(content)) return;
            text = content.filter((block) => block?.type === 'text').map((block) => block.text).join('\n').trim();
            if (text === '') return;
            kind = 'assistant';
        } else if (type === 'tool/call') {
            const name = event.data?.name ?? 'tool';
            const args = typeof event.data?.arguments === 'string' ? event.data.arguments : '';
            text = `${name} ${args}`.trim();
            kind = 'tool';
        } else if (type === 'tool/result') {
            const error = event.data?.error;
            if (error === undefined) return;
            text = `${error.name ?? 'tool'} 失败：${error.reason ?? error.code ?? ''}`.trim();
            kind = 'error';
        } else if (type === 'turn/end') {
            const reason = event.data?.reason;
            if (reason?.kind !== 'error' && reason?.kind !== 'aborted' && reason?.kind !== 'interrupted') return;
            text = `回合结束：${reason.kind}${reason.error?.message === undefined ? '' : ` · ${reason.error.message}`}`;
            kind = 'error';
        } else {
            return;
        }
        if (typeof text !== 'string' || text.trim() === '') return;
        if (text.length > this.maxText) text = `${text.slice(0, this.maxText)}…`;
        const now = Date.now();
        const last = this.lastEmit.get(sessionId) ?? 0;
        if (now - last < this.throttleMs) return;
        this.lastEmit.set(sessionId, now);
        this.events.emit('memberLog', instanceId, { member, sessionId, kind, text });
        this.journal?.(instanceId, {
            kind: 'member-log',
            member,
            sessionId,
            logKind: kind,
            text,
        });
    }

    dispose() {
        for (const off of this.disposers.splice(0)) {
            try {
                off();
            } catch {
                // ignore
            }
        }
    }
}
