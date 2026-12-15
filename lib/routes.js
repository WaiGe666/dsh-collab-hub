/**
 * Same-origin HTTP surface of the hub. Every route is wrapped in the Host's
 * connection trust gate and every body is bounded.
 * @module dsh-collab-hub/routes
 */
import { json, readJsonBody, safeId, errorMessage } from './util.js';
import { writeSse } from './events.js';

const PREFIX = '/plugins/dsh-collab-hub';

function trust(connection, req) {
    if (connection === undefined) return 503;
    try {
        if (typeof connection.requestRejection === 'function') return connection.requestRejection(req);
        // DSH 0.3+: WebServer routes default to auth: 'required' and run Host/Origin
        // and credential admission before this handler. The admitted Peer arrives as
        // the third handler argument, so the old manual check is not needed here.
        return undefined;
    } catch {
        return 503;
    }
}

function statusFor(error) {
    if (typeof error?.statusCode === 'number') return error.statusCode;
    switch (error?.code) {
        case 'not-found':
            return 404;
        case 'invalid-template':
        case 'invalid-id':
        case 'invalid-goal':
        case 'invalid-roster':
        case 'invalid-decision':
        case 'workspace-required':
        case 'roster-required':
            return 400;
        case 'mode-disabled':
        case 'too-many-instances':
        case 'not-waiting':
        case 'studio-unavailable':
        case 'hitl-not-supported':
        case 'captain-session':
            return 409;
        case 'unavailable':
            return 503;
        default:
            return 500;
    }
}

/**
 * Mount every hub route on the web server.
 * @returns the web-server disposer.
 */
export function mountRoutes({ ctx, service, events, logger }) {
    const webServer = ctx.webServer;
    return webServer.register({
        kind: 'prefix',
        path: PREFIX,
        handler: async (req, res) => {
            const rejection = trust(ctx.get('connection'), req);
            if (rejection !== undefined) {
                json(res, rejection, {
                    ok: false,
                    error: rejection === 503 ? 'authentication unavailable' : rejection === 401 ? 'unauthorized' : 'forbidden',
                });
                return;
            }
            const url = new URL(req.url ?? '/', 'http://localhost');
            const path = url.pathname;
            try {
                if (path === `${PREFIX}/state` && req.method === 'GET') {
                    json(res, 200, await service.snapshot());
                    return;
                }
                if (path === `${PREFIX}/diagnostics` && req.method === 'GET') {
                    json(res, 200, { ok: true, capabilities: service.capabilities(), workspaces: service.listWorkspaces() });
                    return;
                }
                if (path === `${PREFIX}/events` && req.method === 'GET') {
                    openEventStream(req, res, events);
                    return;
                }
                if (path === `${PREFIX}/instance` && req.method === 'GET') {
                    const instanceId = safeId(url.searchParams.get('id'), 120);
                    if (instanceId === undefined) throw Object.assign(new Error('invalid instance id'), { code: 'invalid-id', statusCode: 400 });
                    const instance = await service.getInstance(instanceId);
                    const [snapshots, journal] = await Promise.all([
                        service.listSnapshots(instanceId).catch(() => []),
                        service.journalTail(instanceId, 300).catch(() => []),
                    ]);
                    json(res, 200, { ok: true, instance, snapshots, journal, events: events.recent(200, instanceId) });
                    return;
                }
                if (path === `${PREFIX}/template` && req.method === 'GET') {
                    const id = safeId(url.searchParams.get('id'));
                    if (id === undefined) throw Object.assign(new Error('invalid template id'), { code: 'invalid-id', statusCode: 400 });
                    json(res, 200, { ok: true, template: await service.getTemplate(id) });
                    return;
                }
                if (path === `${PREFIX}/snapshot` && req.method === 'GET') {
                    const instanceId = safeId(url.searchParams.get('id'), 120);
                    const name = url.searchParams.get('name');
                    if (instanceId === undefined || name === null) throw Object.assign(new Error('invalid snapshot request'), { code: 'invalid-id', statusCode: 400 });
                    json(res, 200, { ok: true, snapshot: await service.readSnapshot(instanceId, name) });
                    return;
                }
                if (path === `${PREFIX}/studio/preview` && req.method === 'POST') {
                    const body = await readJsonBody(req);
                    const preview = await service.previewStudio(body.document);
                    json(res, 200, preview);
                    return;
                }
                if (path === `${PREFIX}/template` && req.method === 'POST') {
                    const body = await readJsonBody(req);
                    const result = await handleTemplateAction(service, body);
                    json(res, 200, { ok: true, ...result });
                    return;
                }
                if (path === `${PREFIX}/instance` && req.method === 'POST') {
                    const body = await readJsonBody(req);
                    const result = await handleStart(service, body);
                    json(res, 200, { ok: true, ...result });
                    return;
                }
                if (path === `${PREFIX}/action` && req.method === 'POST') {
                    const body = await readJsonBody(req);
                    const result = await handleAction(service, body);
                    json(res, 200, { ok: true, ...result });
                    return;
                }
                json(res, 404, { ok: false, error: 'unknown route' });
            } catch (error) {
                const status = statusFor(error);
                if (status >= 500) logger?.warn?.(`[collab-hub] route ${req.method} ${path} failed: ${errorMessage(error)}`);
                json(res, status, {
                    ok: false,
                    code: error?.code ?? 'internal',
                    message: errorMessage(error),
                    ...(Array.isArray(error?.errors) ? { errors: error.errors } : {}),
                });
            }
        },
    });
}

async function handleTemplateAction(service, body) {
    const action = typeof body.action === 'string' ? body.action : 'save';
    if (action === 'save' || action === 'import') {
        const saved = await service.saveTemplate(body.template);
        return { action, template: saved.template, warnings: saved.warnings };
    }
    if (action === 'delete') {
        const id = safeId(body.id);
        if (id === undefined) throw Object.assign(new Error('invalid template id'), { code: 'invalid-id', statusCode: 400 });
        return await service.deleteTemplate(id);
    }
    if (action === 'duplicate') {
        const id = safeId(body.id);
        if (id === undefined) throw Object.assign(new Error('invalid template id'), { code: 'invalid-id', statusCode: 400 });
        const source = await service.getTemplate(id);
        const newId = safeId(body.newId) ?? `${id}-copy`;
        const copy = {
            ...source,
            id: newId,
            name: `${source.name} 副本`,
            version: 1,
        };
        const saved = await service.saveTemplate(copy);
        return { action, template: saved.template, warnings: saved.warnings };
    }
    throw Object.assign(new Error(`unknown template action "${action}"`), { code: 'invalid-action', statusCode: 400 });
}

async function handleStart(service, body) {
    const mode = body.mode === 'studio' ? 'studio' : 'template';
    const sessionId = safeId(body.sessionId, 120);
    if (mode === 'template') {
        return await service.startTemplateInstance({
            templateId: body.templateId,
            goal: body.goal,
            workspaceId: body.workspaceId,
            sessionId,
        });
    }
    return await service.startStudioTeam({
        goal: body.goal,
        workspaceId: body.workspaceId,
        sessionId,
        title: body.title,
        document: body.document,
        roster: body.roster,
        source: body.source,
    });
}

async function handleAction(service, body) {
    const action = typeof body.action === 'string' ? body.action : '';
    const instanceId = safeId(body.instanceId, 120);
    if (instanceId === undefined) throw Object.assign(new Error('invalid instance id'), { code: 'invalid-id', statusCode: 400 });
    if (action === 'approve-hitl') {
        return await service.resolveHitl(instanceId, { decision: 'approve' });
    }
    if (action === 'reject-hitl') {
        return await service.resolveHitl(instanceId, {
            decision: 'reject',
            comment: typeof body.comment === 'string' ? body.comment : '',
        });
    }
    if (action === 'terminate') {
        return await service.terminateInstance(instanceId, typeof body.reason === 'string' ? body.reason : '用户手动终止');
    }
    if (action === 'archive-team') {
        return await service.archiveTeam(instanceId);
    }
    throw Object.assign(new Error(`unknown action "${action}"`), { code: 'invalid-action', statusCode: 400 });
}

function openEventStream(req, res, events) {
    res.writeHead(200, {
        'content-type': 'text/event-stream; charset=utf-8',
        'cache-control': 'no-store',
        connection: 'keep-alive',
        'x-accel-buffering': 'no',
    });
    res.write('retry: 3000\n\n');
    for (const event of events.recent(30)) writeSse(res, event);
    const unsubscribe = events.subscribe((event) => writeSse(res, event));
    const heartbeat = setInterval(() => {
        try {
            res.write(': ping\n\n');
        } catch {
            cleanup();
        }
    }, 15_000);
    if (typeof heartbeat.unref === 'function') heartbeat.unref();
    let closed = false;
    const cleanup = () => {
        if (closed) return;
        closed = true;
        clearInterval(heartbeat);
        unsubscribe();
        try {
            res.end();
        } catch {
            // ignore
        }
    };
    req.on('close', cleanup);
    req.on('error', cleanup);
    res.on('error', cleanup);
    res.on('close', cleanup);
}
