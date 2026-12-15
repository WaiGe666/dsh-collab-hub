/**
 * In-process event bus and a bounded replay buffer for the Client.
 *
 * Five names are the public contract: teamCreated / taskUpdate / memberLog /
 * taskFinished / taskError. Other names are additive hub events.
 * @module dsh-collab-hub/events
 */
export const CONTRACT_EVENTS = ['teamCreated', 'taskUpdate', 'memberLog', 'taskFinished', 'taskError'];

export class HubEvents {
    constructor({ bufferSize = 500, logger } = {}) {
        this.bufferSize = bufferSize;
        this.logger = logger;
        this.listeners = new Set();
        this.buffer = [];
        this.seq = 0;
    }

    subscribe(listener) {
        if (typeof listener !== 'function') return () => {};
        this.listeners.add(listener);
        return () => {
            this.listeners.delete(listener);
        };
    }

    emit(type, instanceId, payload = {}) {
        const event = {
            seq: ++this.seq,
            type,
            instanceId: instanceId ?? null,
            ts: Date.now(),
            payload,
        };
        this.buffer.push(event);
        if (this.buffer.length > this.bufferSize) this.buffer.splice(0, this.buffer.length - this.bufferSize);
        for (const listener of [...this.listeners]) {
            try {
                listener(event);
            } catch (error) {
                this.logger?.warn?.(`[collab-hub] event listener failed: ${String(error)}`);
            }
        }
        return event;
    }

    recent(limit = 100, instanceId) {
        const filtered = instanceId === undefined ? this.buffer : this.buffer.filter((event) => event.instanceId === instanceId);
        return filtered.slice(-limit);
    }
}

/** Write one SSE frame; returns false when the socket is gone. */
export function writeSse(res, event) {
    try {
        res.write(`id: ${event.seq}\nevent: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`);
        return true;
    } catch {
        return false;
    }
}
