/**
 * Durable stores for templates and pipeline instances.
 *
 * Templates are global (`$DSH_HOME/collab-hub/templates`). Instances keep
 * their state outside the workspace (`$DSH_HOME/collab-hub/instances`) so a
 * member agent's workspace sandbox cannot read another instance's state.
 * @module dsh-collab-hub/storage
 */
import { readdir, readFile, unlink, stat } from 'node:fs/promises';
import { join } from 'node:path';
import {
    appendJsonl,
    dshHome,
    ensureDir,
    errorMessage,
    readJsonFile,
    readJsonFileSafe,
    safeId,
    withLock,
    writeJsonAtomic,
} from './util.js';
import { normalizeTemplate, templateSummary } from './template-schema.js';

const JOURNAL_ROTATE_BYTES = 10 * 1024 * 1024;

export class TemplateStore {
    constructor({ dir, logger } = {}) {
        this.dir = dir && dir !== '' ? dir : join(dshHome(), 'collab-hub', 'templates');
        this.logger = logger;
    }

    async list() {
        let entries;
        try {
            entries = await readdir(this.dir, { withFileTypes: true });
        } catch (error) {
            if (error?.code === 'ENOENT') return [];
            throw error;
        }
        const templates = [];
        for (const entry of entries) {
            if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
            try {
                const raw = await readJsonFile(join(this.dir, entry.name));
                const normalized = normalizeTemplate(raw);
                if (normalized.ok) templates.push(templateSummary(normalized.template));
                else this.logger?.warn?.(`[collab-hub] skipped invalid template ${entry.name}: ${normalized.errors.join('; ')}`);
            } catch (error) {
                this.logger?.warn?.(`[collab-hub] unreadable template ${entry.name}: ${errorMessage(error)}`);
            }
        }
        return templates.sort((left, right) => left.name.localeCompare(right.name));
    }

    async get(id) {
        const safe = safeId(id);
        if (safe === undefined) throw Object.assign(new Error('invalid template id'), { code: 'invalid-id' });
        const raw = await readJsonFileSafe(join(this.dir, `${safe}.json`));
        if (raw === undefined) throw Object.assign(new Error(`template "${safe}" not found`), { code: 'not-found' });
        const normalized = normalizeTemplate(raw);
        if (!normalized.ok) {
            throw Object.assign(new Error(`template "${safe}" is invalid: ${normalized.errors.join('; ')}`), {
                code: 'invalid-template',
                errors: normalized.errors,
            });
        }
        if (normalized.template.id !== safe) {
            throw Object.assign(new Error(`template id mismatch: file "${safe}" contains "${normalized.template.id}"`), { code: 'invalid-template' });
        }
        return normalized.template;
    }

    async save(raw) {
        const normalized = normalizeTemplate(raw);
        if (!normalized.ok) {
            throw Object.assign(new Error(`invalid template: ${normalized.errors.join('; ')}`), {
                code: 'invalid-template',
                errors: normalized.errors,
                warnings: normalized.warnings,
            });
        }
        await ensureDir(this.dir);
        const path = join(this.dir, `${normalized.template.id}.json`);
        await writeJsonAtomic(path, normalized.template);
        return { template: normalized.template, warnings: normalized.warnings };
    }

    async delete(id) {
        const safe = safeId(id);
        if (safe === undefined) throw Object.assign(new Error('invalid template id'), { code: 'invalid-id' });
        await unlink(join(this.dir, `${safe}.json`));
    }

    async exists(id) {
        try {
            await stat(join(this.dir, `${safeId(id)}.json`));
            return true;
        } catch {
            return false;
        }
    }

    /**
     * Seed the shipped templates into the user directory without overwriting
     * anything the user already saved. The package directory is read-only.
     */
    async seedBuiltins(sourceDir) {
        if (typeof sourceDir !== 'string' || sourceDir === '') return { seeded: [] };
        let entries;
        try {
            entries = await readdir(sourceDir, { withFileTypes: true });
        } catch {
            return { seeded: [] };
        }
        const seeded = [];
        for (const entry of entries) {
            if (!entry.isFile() || !entry.name.endsWith('.json')) continue;
            try {
                const raw = await readJsonFile(join(sourceDir, entry.name));
                const normalized = normalizeTemplate(raw);
                if (!normalized.ok) continue;
                if (await this.exists(normalized.template.id)) continue;
                await this.save(normalized.template);
                seeded.push(normalized.template.id);
            } catch (error) {
                this.logger?.warn?.(`[collab-hub] builtin template seed failed for ${entry.name}: ${errorMessage(error)}`);
            }
        }
        return { seeded };
    }
}

export class InstanceStore {
    constructor({ dir, keepSnapshots = 50, logger } = {}) {
        this.dir = dir && dir !== '' ? dir : join(dshHome(), 'collab-hub', 'instances');
        this.keepSnapshots = keepSnapshots;
        this.logger = logger;
    }

    instanceDir(instanceId) {
        const safe = safeId(instanceId);
        if (safe === undefined) throw Object.assign(new Error('invalid instance id'), { code: 'invalid-id' });
        return join(this.dir, safe);
    }

    captainsPath() {
        return join(this.dir, '..', 'captains.json');
    }

    /**
     * Persistently remember a hub-created captain session. The instance record
     * can be removed by cleanup, but the session stays a captain session; the
     * composer launch bar uses this list to stay hidden there.
     */
    async recordCaptain(sessionId) {
        if (typeof sessionId !== 'string' || sessionId === '') return;
        const path = this.captainsPath();
        return withLock('collab-hub:captains', async () => {
            const current = await readJsonFileSafe(path);
            const list = Array.isArray(current) ? current.filter((value) => typeof value === 'string') : [];
            if (list.includes(sessionId)) return;
            list.push(sessionId);
            await writeJsonAtomic(path, list.slice(-2_000));
        });
    }

    async listCaptains() {
        const current = await readJsonFileSafe(this.captainsPath());
        return Array.isArray(current) ? current.filter((value) => typeof value === 'string') : [];
    }

    async create(meta, state) {
        const dir = this.instanceDir(meta.instanceId);
        await ensureDir(join(dir, 'snapshots'));
        await writeJsonAtomic(join(dir, 'meta.json'), meta);
        await writeJsonAtomic(join(dir, 'state.json'), state);
        await appendJsonl(join(dir, 'journal.jsonl'), { ts: Date.now(), kind: 'instance-created', instanceId: meta.instanceId });
        return { meta, state };
    }

    async loadMeta(instanceId) {
        return await readJsonFileSafe(join(this.instanceDir(instanceId), 'meta.json'));
    }

    async loadState(instanceId) {
        return await readJsonFileSafe(join(this.instanceDir(instanceId), 'state.json'));
    }

    async saveState(state) {
        const dir = this.instanceDir(state.instanceId);
        return withLock(`instance:${state.instanceId}`, async () => {
            const current = await readJsonFileSafe(join(dir, 'state.json'));
            if (current !== undefined && current.revision !== undefined && state.revision !== undefined && current.revision > state.revision) {
                throw Object.assign(new Error(`stale state write for ${state.instanceId}`), { code: 'stale-state' });
            }
            await writeJsonAtomic(join(dir, 'state.json'), state);
        });
    }

    /** Mutate one instance state under its lock and persist the result. */
    async mutate(instanceId, mutate) {
        return withLock(`instance:${instanceId}`, async () => {
            const path = join(this.instanceDir(instanceId), 'state.json');
            const state = await readJsonFileSafe(path);
            if (state === undefined) throw Object.assign(new Error(`instance "${instanceId}" not found`), { code: 'not-found' });
            const next = await mutate(state);
            const result = next ?? state;
            result.revision = (state.revision ?? 0) + 1;
            result.updatedAt = Date.now();
            await writeJsonAtomic(path, result);
            return result;
        });
    }

    async appendJournal(instanceId, record) {
        const dir = this.instanceDir(instanceId);
        const path = join(dir, 'journal.jsonl');
        try {
            const info = await stat(path);
            if (info.size > JOURNAL_ROTATE_BYTES) {
                const { rename } = await import('node:fs/promises');
                await rename(path, join(dir, 'journal.1.jsonl'));
            }
        } catch {
            // Missing or rotating failed: append anyway.
        }
        await appendJsonl(path, { ts: Date.now(), ...record });
    }

    async snapshot(state, reason) {
        const dir = this.instanceDir(state.instanceId);
        const seq = (state.snapshotSeq ?? 0) + 1;
        await ensureDir(join(dir, 'snapshots'));
        const safeReason = String(reason).replace(/[^A-Za-z0-9_-]/g, '_').slice(0, 48) || 'snapshot';
        const name = `${String(seq).padStart(5, '0')}-${safeReason}.json`;
        await writeJsonAtomic(join(dir, 'snapshots', name), state);
        await this.pruneSnapshots(dir);
        return { seq, name };
    }

    async pruneSnapshots(dir) {
        try {
            const entries = (await readdir(join(dir, 'snapshots'))).filter((name) => name.endsWith('.json')).sort();
            const excess = entries.length - this.keepSnapshots;
            for (const name of entries.slice(0, Math.max(0, excess))) {
                await unlink(join(dir, 'snapshots', name)).catch(() => {});
            }
        } catch {
            // Pruning is best-effort.
        }
    }

    async listInstances() {
        let entries;
        try {
            entries = await readdir(this.dir, { withFileTypes: true });
        } catch (error) {
            if (error?.code === 'ENOENT') return [];
            throw error;
        }
        const summaries = [];
        for (const entry of entries) {
            if (!entry.isDirectory()) continue;
            try {
                const meta = await this.loadMeta(entry.name);
                const state = await this.loadState(entry.name);
                if (meta === undefined || state === undefined) continue;
                summaries.push({
                    instanceId: state.instanceId,
                    mode: state.mode,
                    templateId: state.templateId,
                    templateName: state.templateName ?? meta.templateName ?? '',
                    title: state.title,
                    status: state.status,
                    startedAt: state.startedAt,
                    updatedAt: state.updatedAt,
                    captainSessionId: state.captainSessionId,
                    current: state.current,
                    progress: computeProgress(state),
                    hitl: state.status === 'awaiting_human' ? { nodeId: state.hitl?.nodeId, prompt: state.hitl?.prompt } : undefined,
                });
            } catch (error) {
                this.logger?.warn?.(`[collab-hub] unreadable instance ${entry.name}: ${errorMessage(error)}`);
            }
        }
        return summaries.sort((left, right) => (right.startedAt ?? 0) - (left.startedAt ?? 0));
    }

    async listSnapshots(instanceId) {
        const dir = join(this.instanceDir(instanceId), 'snapshots');
        try {
            const names = (await readdir(dir)).filter((name) => name.endsWith('.json')).sort();
            return names.map((name) => ({ name, seq: Number.parseInt(name.slice(0, 5), 10) || 0 }));
        } catch {
            return [];
        }
    }

    async readSnapshot(instanceId, name) {
        if (typeof name !== 'string' || !/^\d{5}-[A-Za-z0-9_-]+\.json$/.test(name)) {
            throw Object.assign(new Error('invalid snapshot name'), { code: 'invalid-name' });
        }
        const text = await readFile(join(this.instanceDir(instanceId), 'snapshots', name), 'utf8');
        return JSON.parse(text);
    }

    async journalTail(instanceId, limit = 200) {
        try {
            const text = await readFile(join(this.instanceDir(instanceId), 'journal.jsonl'), 'utf8');
            const lines = text.split('\n').filter((line) => line.trim() !== '');
            return lines.slice(-limit).map((line) => {
                try {
                    return JSON.parse(line);
                } catch {
                    return { raw: line };
                }
            });
        } catch {
            return [];
        }
    }
}

export function computeProgress(state) {
    const templateNodes = state.nodeTotal ?? 0;
    const done = state.nodeDone ?? 0;
    if (templateNodes > 0) return { done, total: templateNodes };
    return { done, total: 0 };
}

export function emptyState({ instanceId, mode, templateId, templateName, title, goal, workspaceId, workspacePath, captainSessionId, nodeTotal }) {
    const now = Date.now();
    return {
        schemaVersion: 1,
        revision: 0,
        instanceId,
        mode,
        templateId,
        templateName,
        title,
        goal,
        workspaceId,
        workspacePath,
        captainSessionId,
        teamId: undefined,
        cardId: undefined,
        status: 'running',
        startedAt: now,
        updatedAt: now,
        endedAt: undefined,
        current: { nodeId: undefined, round: 1, phase: 'idle' },
        nodeTotal,
        nodeDone: 0,
        stages: [],
        artifacts: {},
        reviews: [],
        iterations: {},
        members: {},
        hitl: undefined,
        feedback: undefined,
        logs: [],
        errors: [],
        snapshotSeq: 0,
        hops: 0,
    };
}
