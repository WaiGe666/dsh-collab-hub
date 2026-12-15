/**
 * Shared host-side helpers for the collaboration hub.
 *
 * Deliberately dependency-free: node builtins only. Upstream plugins are never
 * imported; this module must stay usable in a minimal composition.
 * @module dsh-collab-hub/util
 */
import { homedir } from 'node:os';
import { isAbsolute, join } from 'node:path';
import { mkdir, readFile, rename, writeFile, appendFile, stat } from 'node:fs/promises';

/** Expand a leading ~ in a path. */
export function expandHome(path, home = homedir()) {
    if (path === '~') return home;
    if (path.startsWith('~/') || path.startsWith('~\\')) return join(home, path.slice(2));
    return path;
}

/** Resolve the DSH home directory (DSH_HOME wins, ~/.dsh follows). */
export function dshHome(env = process.env, home = homedir()) {
    const raw = env.DSH_HOME;
    if (typeof raw === 'string' && raw.trim() !== '') {
        const expanded = expandHome(raw.trim(), home);
        return isAbsolute(expanded) ? expanded : join(process.cwd(), expanded);
    }
    return join(home, '.dsh');
}

/** JSON response helper. */
export function json(res, status, payload) {
    const body = JSON.stringify(payload);
    res.writeHead(status, {
        'content-type': 'application/json; charset=utf-8',
        'cache-control': 'no-store',
    });
    res.end(body);
}

/** Read a bounded JSON object request body. */
export async function readJsonBody(req, maxBytes = 1_048_576) {
    const raw = await new Promise((resolve, reject) => {
        let size = 0;
        const chunks = [];
        let settled = false;
        const finish = (error) => {
            if (settled) return;
            settled = true;
            req.off('data', onData);
            req.off('end', onEnd);
            req.off('error', onError);
            req.off('aborted', onAborted);
            if (error) {
                req.once('error', () => {});
                req.resume();
                reject(error);
            } else {
                resolve(Buffer.concat(chunks).toString('utf8'));
            }
        };
        const onData = (chunk) => {
            const part = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            size += part.length;
            if (size > maxBytes) finish(Object.assign(new Error('request body is too large'), { statusCode: 413 }));
            else chunks.push(part);
        };
        const onEnd = () => finish();
        const onError = () => finish(Object.assign(new Error('invalid request body'), { statusCode: 400 }));
        const onAborted = () => finish(Object.assign(new Error('request body was aborted'), { statusCode: 400 }));
        req.on('data', onData);
        req.once('end', onEnd);
        req.once('error', onError);
        req.once('aborted', onAborted);
    });
    let value;
    try {
        value = raw.trim() === '' ? {} : JSON.parse(raw);
    } catch {
        throw Object.assign(new Error('invalid JSON'), { statusCode: 400 });
    }
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
        throw Object.assign(new Error('body must be an object'), { statusCode: 400 });
    }
    return value;
}

/** Human-readable message for any thrown value. */
export function errorMessage(error) {
    if (error instanceof Error) return error.message;
    try {
        return JSON.stringify(error);
    } catch {
        return String(error);
    }
}

/** Validate a template / instance / team id. */
export function safeId(value, max = 64) {
    return typeof value === 'string' && new RegExp(`^[A-Za-z0-9._-]{1,${max}}$`).test(value) ? value : undefined;
}

export async function ensureDir(path) {
    await mkdir(path, { recursive: true });
}

/** Atomic JSON write: temp file in the same directory, then rename. */
export async function writeJsonAtomic(path, value) {
    const dir = join(path, '..');
    await ensureDir(dir);
    const tmp = `${path}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
    await rename(tmp, path);
}

export async function readJsonFile(path) {
    const text = await readFile(path, 'utf8');
    return JSON.parse(text);
}

export async function readJsonFileSafe(path) {
    try {
        return await readJsonFile(path);
    } catch (error) {
        if (error?.code === 'ENOENT') return undefined;
        throw error;
    }
}

export async function appendJsonl(path, record) {
    await ensureDir(join(path, '..'));
    await appendFile(path, `${JSON.stringify(record)}\n`, 'utf8');
}

export async function fileExists(path) {
    try {
        await stat(path);
        return true;
    } catch {
        return false;
    }
}

/** Promise-chain mutex keyed by a string. */
const locks = new Map();
export function withLock(key, operation) {
    const previous = locks.get(key) ?? Promise.resolve();
    let release;
    const current = new Promise((resolve) => {
        release = resolve;
    });
    locks.set(key, previous.then(() => current));
    return previous.then(async () => {
        try {
            return await operation();
        } finally {
            release();
            if (locks.get(key) === current) locks.delete(key);
        }
    });
}

/** Monotonic-ish timestamp for display. */
export function stamp() {
    return Date.now();
}
