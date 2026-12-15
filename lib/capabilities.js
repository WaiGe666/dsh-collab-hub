/**
 * Upstream capability probe. Every dependency is optional; the hub keeps
 * working with whatever is mounted and reports precise missing pieces.
 * @module dsh-collab-hub/capabilities
 */
import { errorMessage } from './util.js';

export const TEAM_TOOL_NAMES = [
    'agent_teams_create',
    'agent_teams_add_member',
    'agent_teams_create_task',
    'agent_teams_status',
    'agent_teams_update_task',
    'agent_teams_delete',
];

export const STUDIO_NAMESPACE = 'agent-studio';

/** Read one service without throwing when the context is shutting down. */
export function getService(ctx, name) {
    try {
        return ctx.get?.(name);
    } catch {
        return undefined;
    }
}

/** Probe every upstream the hub can use. Synchronous and side-effect free. */
export function probeCapabilities(ctx) {
    const tools = getService(ctx, 'tools');
    let toolNames = [];
    try {
        // DSH 0.3.0 exposes getAll(); older builds exposed schemas().
        const list = typeof tools?.getAll === 'function'
            ? tools.getAll()
            : (tools?.schemas?.() ?? []);
        toolNames = (list ?? []).map((schema) => schema.name);
    } catch {
        toolNames = [];
    }
    const names = new Set(toolNames);
    const missingTeamsTools = TEAM_TOOL_NAMES.filter((name) => !names.has(name));
    const board = getService(ctx, 'taskBoard');
    const settings = getService(ctx, 'settings');
    const sessionController = getService(ctx, 'sessionController');
    const workspaceRegistry = getService(ctx, 'workspaceRegistry');
    const webServer = getService(ctx, 'webServer');
    const connection = getService(ctx, 'connection');
    return {
        teams: missingTeamsTools.length === 0,
        teamsTools: TEAM_TOOL_NAMES.filter((name) => names.has(name)),
        missingTeamsTools,
        taskBoard: typeof board?.registerExtension === 'function',
        studioSettings: typeof settings?.describe === 'function',
        sessionController: typeof sessionController?.create === 'function',
        workspaceRegistry: typeof workspaceRegistry?.list === 'function',
        webServer: typeof webServer?.register === 'function',
        connection: typeof connection?.requestRejection === 'function'
            || typeof connection?.admit === 'function',
        checkedAt: Date.now(),
    };
}

/**
 * Read the live Studio configuration as a read-only roster source.
 * @returns `{ available, value, error }`; never imports the Studio package.
 */
export function readStudioConfig(ctx) {
    const settings = getService(ctx, 'settings');
    if (typeof settings?.describe !== 'function') {
        return { available: false, error: 'settings service is not mounted' };
    }
    try {
        const entries = settings.describe({ redactSecrets: true }) ?? [];
        const entry = entries.find((candidate) => candidate?.ns === STUDIO_NAMESPACE);
        if (entry === undefined) return { available: false, error: `no "${STUDIO_NAMESPACE}" settings entry` };
        const value = entry.value;
        if (value === null || typeof value !== 'object' || Array.isArray(value)) {
            return { available: false, error: 'studio settings value is not an object' };
        }
        return { available: true, value };
    } catch (error) {
        return { available: false, error: errorMessage(error) };
    }
}

/** List registered workspaces for the start form. */
export function listWorkspaces(ctx) {
    try {
        const registry = getService(ctx, 'workspaceRegistry');
        return (registry?.list?.() ?? []).map((workspace) => ({
            workspaceId: workspace.id,
            path: workspace.path,
            title: workspace.title ?? workspace.path,
        }));
    } catch {
        return [];
    }
}

/** Resolve one workspace path for an instance; never accepts an arbitrary path. */
export function resolveWorkspace(ctx, workspaceId) {
    const workspaces = listWorkspaces(ctx);
    if (workspaceId === undefined || workspaceId === null || workspaceId === '') {
        return workspaces.length === 0 ? undefined : workspaces[0];
    }
    return workspaces.find((workspace) => workspace.workspaceId === workspaceId);
}

/**
 * Resolve the workspace for a start request.
 *
 * Explicit `workspaceId` keeps the hub page behavior. Without one, a session id
 * is inspected (without activating its Agent) and its `cwd` is resolved through
 * the workspace registry; an unregistered cwd is still usable as a path-only
 * workspace so a session opened in a subdirectory can start a pipeline.
 * @returns `{ workspaceId, path, title }`, or undefined when no workspace can be resolved.
 */
export async function resolveWorkspaceForRequest(ctx, { workspaceId, sessionId } = {}) {
    if (workspaceId !== undefined && workspaceId !== null && workspaceId !== '') {
        return resolveWorkspace(ctx, workspaceId);
    }
    if (typeof sessionId !== 'string' || sessionId === '') return undefined;
    const controller = getService(ctx, 'sessionController');
    if (typeof controller?.inspect !== 'function') return undefined;
    let inspection;
    try {
        inspection = await controller.inspect(sessionId);
    } catch {
        return undefined;
    }
    const cwd = inspection?.meta?.cwd;
    if (typeof cwd !== 'string' || cwd === '') return undefined;
    const registry = getService(ctx, 'workspaceRegistry');
    if (typeof registry?.resolveByPath === 'function') {
        try {
            const workspace = await registry.resolveByPath(cwd);
            if (workspace !== undefined) {
                return {
                    workspaceId: workspace.id,
                    path: workspace.path,
                    title: workspace.title ?? workspace.path,
                };
            }
        } catch {
            // Missing/unreadable directory falls through to the path-only form.
        }
    }
    const registered = listWorkspaces(ctx).find((workspace) => samePath(workspace.path, cwd));
    if (registered !== undefined) return registered;
    return { workspaceId: undefined, path: cwd, title: cwd };
}

function samePath(left, right) {
    if (typeof left !== 'string' || typeof right !== 'string') return false;
    return left.replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase()
        === right.replaceAll('\\', '/').replace(/\/+$/, '').toLowerCase();
}
