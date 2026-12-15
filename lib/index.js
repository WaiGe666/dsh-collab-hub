/**
 * dsh-collab-hub — host half.
 *
 * One bundle row wires:
 *  - the public `collabHub` service (templates, instances, HITL, events);
 *  - the task-board extension mirror;
 *  - the deterministic pipeline engine (mode 2);
 *  - the Studio-roster model-captain runner (mode 1);
 *  - the same-origin HTTP + SSE surface for the Web panel.
 *
 * Upstream plugins are reached only through public services/tools/settings;
 * none of them is imported or patched.
 * @module @local/dsh-collab-hub
 */
import { readConfig } from './config.js';
import { probeCapabilities } from './capabilities.js';
import { fileURLToPath } from 'node:url';
import { HubEvents } from './events.js';
import { TemplateStore, InstanceStore } from './storage.js';
import { TeamsAdapter } from './teams-adapter.js';
import { MemberIsolation } from './isolation.js';
import { MemberLogBus } from './log-bus.js';
import { BoardAdapter } from './board-adapter.js';
import { CollabHubService } from './hub-service.js';
import { PipelineEngine } from './engine.js';
import { Mode1Runner } from './mode1.js';
import { mountRoutes } from './routes.js';
import { errorMessage } from './util.js';

export const name = 'collab-hub';
// The hub drives model-facing tools and resolves live captain Agents directly;
// both services are mandatory for the orchestration paths. Optional upstreams
// (task board, Studio, web server) are read through ctx.get / ctx.inject.
export const inject = ['tools', 'agents'];

export function apply(ctx, rawConfig = {}) {
    const config = readConfig(rawConfig);
    const logger = ctx.logger;
    if (!config.enabled) {
        logger?.info?.('[collab-hub] disabled by config');
        return;
    }
    const events = new HubEvents({ logger, bufferSize: config.eventsBufferSize });
    const templates = new TemplateStore({ dir: config.templatesDir, logger });
    const builtinTemplatesDir = fileURLToPath(new URL('../templates', import.meta.url));
    void templates.seedBuiltins(builtinTemplatesDir).then((result) => {
        if (result.seeded.length > 0) logger?.info?.(`[collab-hub] seeded builtin templates: ${result.seeded.join(', ')}`);
    }).catch((error) => logger?.warn?.(`[collab-hub] seed builtins failed: ${errorMessage(error)}`));
    const store = new InstanceStore({ dir: config.instancesDir, keepSnapshots: config.keepSnapshots, logger });
    const teams = new TeamsAdapter({ ctx, logger, config });
    const isolation = new MemberIsolation({ ctx, logger });
    isolation.start();
    const service = new CollabHubService({ ctx, logger, config, templates, store, teams, events, isolation });
    const board = new BoardAdapter({ ctx, logger, service, extensionId: config.boardExtensionId });
    const engine = new PipelineEngine({ ctx, logger, config, teams, store, templates, events, isolation, board });
    const mode1 = new Mode1Runner({ ctx, logger, config, teams, store, events, isolation, board });
    service.attach({ engine, mode1, board });
    const logBus = new MemberLogBus({
        ctx,
        logger,
        events,
        isolation,
        journal: (instanceId, record) => store.appendJournal(instanceId, record).catch(() => {}),
    });
    logBus.start();
    board.start();
    try {
        if (typeof ctx.provide === 'function') ctx.provide('collabHub', service);
    } catch (error) {
        logger?.warn?.(`[collab-hub] provide failed: ${errorMessage(error)}`);
    }
    ctx.effect(() => () => {
        try {
            mode1.dispose();
        } catch {
            // ignore
        }
        try {
            logBus.dispose();
        } catch {
            // ignore
        }
        try {
            board.dispose();
        } catch {
            // ignore
        }
        try {
            isolation.dispose();
        } catch {
            // ignore
        }
        try {
            engine.dispose();
        } catch {
            // ignore
        }
    }, 'collab-hub: lifetime');
    ctx.inject(['webServer', 'connection'], (webCtx) => {
        webCtx.effect(() => mountRoutes({ ctx: webCtx, service, events, logger }), 'collab-hub: routes');
    });
    void service.start().catch((error) => logger?.warn?.(`[collab-hub] start failed: ${errorMessage(error)}`));
    const capabilities = probeCapabilities(ctx);
    logger?.info?.(`[collab-hub] mounted · teams=${capabilities.teams} board=${capabilities.taskBoard} mode1=${config.enableMode1} mode2=${config.enableMode2}`);
}
