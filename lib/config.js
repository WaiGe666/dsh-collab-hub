/**
 * Plain config reader. The row config is intentionally unvalidated by a
 * schemastery export: a missing optional upstream package must never prevent
 * the hub from mounting. Every field is bounded here instead.
 * @module dsh-collab-hub/config
 */
export const DEFAULT_CONFIG = {
    enabled: true,
    templatesDir: '',
    instancesDir: '',
    pollIntervalMs: 2_500,
    maxNodeRuntimeMs: 3_600_000,
    maxConcurrentInstances: 3,
    keepSnapshots: 50,
    captainPreset: 'standard',
    defaultProvider: '',
    defaultModel: '',
    defaultReasoningEffort: '',
    enableMode1: true,
    enableMode2: true,
    boardExtensionId: 'collab-hub',
    eventsBufferSize: 500,
};

function bool(value, fallback) {
    return typeof value === 'boolean' ? value : fallback;
}

function str(value, fallback, max = 2_000) {
    return typeof value === 'string' ? value.slice(0, max) : fallback;
}

function int(value, fallback, min, max) {
    const number = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(number)) return fallback;
    return Math.min(max, Math.max(min, Math.floor(number)));
}

export function readConfig(raw) {
    const source = raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    return {
        enabled: bool(source.enabled, DEFAULT_CONFIG.enabled),
        templatesDir: str(source.templatesDir, DEFAULT_CONFIG.templatesDir),
        instancesDir: str(source.instancesDir, DEFAULT_CONFIG.instancesDir),
        pollIntervalMs: int(source.pollIntervalMs, DEFAULT_CONFIG.pollIntervalMs, 500, 60_000),
        maxNodeRuntimeMs: int(source.maxNodeRuntimeMs, DEFAULT_CONFIG.maxNodeRuntimeMs, 60_000, 86_400_000),
        maxConcurrentInstances: int(source.maxConcurrentInstances, DEFAULT_CONFIG.maxConcurrentInstances, 1, 20),
        keepSnapshots: int(source.keepSnapshots, DEFAULT_CONFIG.keepSnapshots, 1, 500),
        captainPreset: str(source.captainPreset, DEFAULT_CONFIG.captainPreset, 120),
        defaultProvider: str(source.defaultProvider, DEFAULT_CONFIG.defaultProvider, 120),
        defaultModel: str(source.defaultModel, DEFAULT_CONFIG.defaultModel, 200),
        defaultReasoningEffort: str(source.defaultReasoningEffort, DEFAULT_CONFIG.defaultReasoningEffort, 80),
        enableMode1: bool(source.enableMode1, DEFAULT_CONFIG.enableMode1),
        enableMode2: bool(source.enableMode2, DEFAULT_CONFIG.enableMode2),
        boardExtensionId: str(source.boardExtensionId, DEFAULT_CONFIG.boardExtensionId, 120) || 'collab-hub',
        eventsBufferSize: int(source.eventsBufferSize, DEFAULT_CONFIG.eventsBufferSize, 50, 5_000),
    };
}
