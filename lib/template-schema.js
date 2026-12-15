/**
 * Pipeline template normalization and validation.
 *
 * The stored template is already normalized (this module is the only writer).
 * Validation is deterministic and returns field-level errors so the editor can
 * point at the offending path instead of throwing.
 * @module dsh-collab-hub/template-schema
 */
import { CONDITION_OPS } from './expr.js';
import { safeId } from './util.js';

export const TEMPLATE_SCHEMA_VERSION = 1;
export const MAX_TEMPLATE_BYTES = 256 * 1024;
export const NODE_TYPES = ['agent', 'parallel', 'hitl', 'condition', 'loop', 'end'];
const BODY_TYPES = ['agent', 'parallel', 'review'];

function isObject(value) {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function asString(value, fallback = '') {
    return typeof value === 'string' ? value : fallback;
}

function asStringArray(value) {
    if (!Array.isArray(value)) return [];
    return value.filter((item) => typeof item === 'string' && item.trim() !== '').map((item) => item.trim());
}

function positiveInt(value, fallback, min, max) {
    const number = typeof value === 'number' ? value : Number(value);
    if (!Number.isFinite(number)) return fallback;
    const rounded = Math.floor(number);
    if (rounded < min) return min;
    if (rounded > max) return max;
    return rounded;
}

function normalizeCondition(raw, path, errors) {
    if (!isObject(raw)) {
        errors.push(`${path} must be an object with path/op`);
        return undefined;
    }
    const op = asString(raw.op, 'eq');
    if (!CONDITION_OPS.includes(op)) {
        errors.push(`${path}.op must be one of ${CONDITION_OPS.join(', ')}`);
        return undefined;
    }
    const conditionPath = asString(raw.path);
    if (conditionPath === '') {
        errors.push(`${path}.path must be non-empty`);
        return undefined;
    }
    return { path: conditionPath, op, ...('value' in raw ? { value: raw.value } : {}) };
}

function normalizeOutput(raw, path, errors, seenKeys, required = true) {
    if (raw === undefined) {
        if (required) errors.push(`${path} is required`);
        return undefined;
    }
    if (!isObject(raw)) {
        errors.push(`${path} must be an object`);
        return undefined;
    }
    const key = asString(raw.key).trim();
    if (key === '') {
        errors.push(`${path}.key must be non-empty`);
        return undefined;
    }
    if (seenKeys.has(key)) errors.push(`${path}.key "${key}" is already used by another output`);
    seenKeys.add(key);
    const mode = raw.mode === 'json' ? 'json' : 'text';
    return { key, mode, ...(isObject(raw.schema) ? { schema: raw.schema } : {}) };
}

function normalizeToolPolicy(raw, path, errors) {
    if (raw === undefined) return undefined;
    if (!isObject(raw)) {
        errors.push(`${path} must be an object`);
        return undefined;
    }
    const allow = asStringArray(raw.allow);
    const deny = asStringArray(raw.deny);
    if (allow.length === 0 && deny.length === 0) {
        errors.push(`${path} needs a non-empty allow or deny list`);
        return undefined;
    }
    return { ...(allow.length === 0 ? {} : { allow }), ...(deny.length === 0 ? {} : { deny }) };
}

function normalizeRoles(raw, errors, warnings) {
    if (!Array.isArray(raw) || raw.length === 0) {
        errors.push('roles must be a non-empty array');
        return [];
    }
    if (raw.length > 20) errors.push('roles must contain at most 20 entries');
    const roles = [];
    const seen = new Set();
    raw.forEach((entry, index) => {
        const path = `roles[${index}]`;
        if (!isObject(entry)) {
            errors.push(`${path} must be an object`);
            return;
        }
        const id = safeId(entry.id);
        if (id === undefined) {
            errors.push(`${path}.id must match [A-Za-z0-9._-]{1,64}`);
            return;
        }
        if (seen.has(id)) {
            errors.push(`${path}.id "${id}" is duplicated`);
            return;
        }
        seen.add(id);
        const name = asString(entry.name, id).trim() || id;
        const activation = ['always', 'conditional', 'on-demand'].includes(entry.activation) ? entry.activation : 'always';
        const provider = asString(entry.provider).trim();
        const model = asString(entry.model).trim();
        if ((provider === '') !== (model === '')) {
            warnings.push(`${path}: provider and model must be paired; the route is ignored`);
        }
        const condition = activation === 'always' ? undefined : normalizeCondition(entry.condition, `${path}.condition`, errors);
        const toolPolicy = normalizeToolPolicy(entry.toolPolicy, `${path}.toolPolicy`, errors);
        roles.push({
            id,
            name,
            role: asString(entry.role, name).trim() || name,
            prompt: asString(entry.prompt),
            provider: provider !== '' && model !== '' ? provider : '',
            model: provider !== '' && model !== '' ? model : '',
            reasoningEffort: provider !== '' && model !== '' ? asString(entry.reasoningEffort).trim() : '',
            activation,
            ...(condition === undefined ? {} : { condition }),
            ...(toolPolicy === undefined ? {} : { toolPolicy }),
        });
    });
    return roles;
}

function normalizeInputs(raw, path, roleIds, errors) {
    const inputs = asStringArray(raw);
    for (const input of inputs) {
        // Inputs refer to artifact keys, not roles; existence is checked after
        // all outputs are known.
        if (input === '') errors.push(`${path} contains an empty input`);
    }
    return inputs;
}

function normalizeAgentLike(raw, path, roleIds, seenKeys, errors, options = {}) {
    const role = asString(raw.role).trim();
    if (!roleIds.has(role)) errors.push(`${path}.role "${role}" is not declared in roles`);
    const instruction = asString(raw.instruction);
    if (instruction.trim() === '') errors.push(`${path}.instruction must be non-empty`);
    const inputs = normalizeInputs(raw.inputs, `${path}.inputs`, roleIds, errors);
    const output = normalizeOutput(raw.output, `${path}.output`, errors, seenKeys, options.outputRequired !== false);
    return {
        role,
        instruction,
        inputs,
        ...(output === undefined ? {} : { output }),
    };
}

function normalizeNode(raw, path, context) {
    const { roleIds, seenKeys, errors, warnings, allowReview } = context;
    if (!isObject(raw)) {
        errors.push(`${path} must be an object`);
        return undefined;
    }
    const id = safeId(raw.id);
    if (id === undefined) {
        errors.push(`${path}.id must match [A-Za-z0-9._-]{1,64}`);
        return undefined;
    }
    if (context.seenNodeIds.has(id)) {
        errors.push(`${path}.id "${id}" is duplicated`);
        return undefined;
    }
    context.seenNodeIds.add(id);
    const type = asString(raw.type);
    if (!NODE_TYPES.includes(type) && !(allowReview && type === 'review')) {
        errors.push(`${path}.type must be one of ${NODE_TYPES.join(', ')}${allowReview ? ', review' : ''}`);
        return undefined;
    }
    if (type === 'agent') {
        return { id, type, ...normalizeAgentLike(raw, path, roleIds, seenKeys, errors), next: asString(raw.next) };
    }
    if (type === 'parallel') {
        if (!Array.isArray(raw.branches) || raw.branches.length === 0) {
            errors.push(`${path}.branches must be a non-empty array`);
            return { id, type, branches: [], next: asString(raw.next) };
        }
        if (raw.branches.length > 10) errors.push(`${path}.branches must contain at most 10 entries`);
        const branches = [];
        const branchRoles = new Set();
        raw.branches.forEach((branch, index) => {
            const branchPath = `${path}.branches[${index}]`;
            if (!isObject(branch)) {
                errors.push(`${branchPath} must be an object`);
                return;
            }
            const normalized = normalizeAgentLike(branch, branchPath, roleIds, seenKeys, errors);
            if (branchRoles.has(normalized.role)) errors.push(`${branchPath}.role "${normalized.role}" is duplicated in this parallel node`);
            branchRoles.add(normalized.role);
            branches.push(normalized);
        });
        return { id, type, branches, next: asString(raw.next) };
    }
    if (type === 'hitl') {
        const prompt = asString(raw.prompt);
        if (prompt.trim() === '') errors.push(`${path}.prompt must be non-empty`);
        return {
            id,
            type,
            prompt,
            reviewArtifacts: asStringArray(raw.reviewArtifacts),
            approveTo: asString(raw.approveTo),
            rejectTo: asString(raw.rejectTo),
        };
    }
    if (type === 'condition') {
        const when = normalizeCondition(raw.when, `${path}.when`, errors);
        return { id, type, when, then: asString(raw.then), else: asString(raw.else) };
    }
    if (type === 'loop') {
        const maxIterations = positiveInt(raw.maxIterations, 5, 1, 20);
        const bodyRaw = Array.isArray(raw.body) ? raw.body : [];
        if (bodyRaw.length === 0) errors.push(`${path}.body must be a non-empty array`);
        const body = [];
        bodyRaw.forEach((entry, index) => {
            const normalized = normalizeNode(entry, `${path}.body[${index}]`, {
                ...context,
                allowReview: true,
                insideLoop: true,
            });
            if (normalized !== undefined) body.push(normalized);
        });
        const last = body[body.length - 1];
        if (last === undefined || last.type !== 'review') errors.push(`${path}.body must end with a review node`);
        const repair = isObject(raw.repair) ? raw.repair : undefined;
        if (repair === undefined) {
            errors.push(`${path}.repair must be an object`);
        }
        const repairRoles = asStringArray(repair?.roles);
        for (const role of repairRoles) {
            if (!roleIds.has(role)) errors.push(`${path}.repair.roles "${role}" is not declared in roles`);
        }
        if (repairRoles.length === 0) errors.push(`${path}.repair.roles must be non-empty`);
        return {
            id,
            type,
            maxIterations,
            body,
            repair: { roles: repairRoles, instruction: asString(repair?.instruction) },
            onPass: asString(raw.onPass),
            onExhausted: asString(raw.onExhausted),
        };
    }
    if (type === 'review') {
        const reviewers = asStringArray(raw.reviewers);
        if (reviewers.length === 0) errors.push(`${path}.reviewers must be non-empty`);
        const unique = new Set();
        for (const reviewer of reviewers) {
            if (!roleIds.has(reviewer)) errors.push(`${path}.reviewers "${reviewer}" is not declared in roles`);
            if (unique.has(reviewer)) errors.push(`${path}.reviewers "${reviewer}" is duplicated`);
            unique.add(reviewer);
        }
        return {
            id,
            type,
            reviewers,
            instruction: asString(raw.instruction),
        };
    }
    // end
    const status = raw.status === 'failed' ? 'failed' : 'completed';
    return { id, type: 'end', status, summaryInstruction: asString(raw.summaryInstruction) };
}

/** Collect every outgoing target of a node, including loop body targets. */
export function nodeTargets(node) {
    if (node === undefined) return [];
    switch (node.type) {
        case 'agent':
        case 'parallel':
            return node.next ? [node.next] : [];
        case 'hitl':
            return [node.approveTo, node.rejectTo].filter(Boolean);
        case 'condition':
            return [node.then, node.else].filter(Boolean);
        case 'loop':
            return [node.onPass, node.onExhausted].filter(Boolean);
        default:
            return [];
    }
}

/**
 * Normalize an untrusted template document.
 * @returns {{ ok: boolean, template?: object, errors: string[], warnings: string[] }}
 */
export function normalizeTemplate(raw) {
    const errors = [];
    const warnings = [];
    if (!isObject(raw)) return { ok: false, errors: ['template must be an object'], warnings };
    let size = 0;
    try {
        size = Buffer.byteLength(JSON.stringify(raw), 'utf8');
    } catch {
        return { ok: false, errors: ['template is not JSON-serializable'], warnings };
    }
    if (size > MAX_TEMPLATE_BYTES) return { ok: false, errors: [`template exceeds ${MAX_TEMPLATE_BYTES} bytes`], warnings };
    if (raw.schemaVersion !== undefined && raw.schemaVersion !== TEMPLATE_SCHEMA_VERSION) {
        errors.push(`schemaVersion ${String(raw.schemaVersion)} is not supported (expected ${TEMPLATE_SCHEMA_VERSION})`);
    }
    const id = safeId(raw.id);
    if (id === undefined) errors.push('id must match [A-Za-z0-9._-]{1,64}');
    const name = asString(raw.name, id ?? '').trim();
    if (name === '') errors.push('name must be non-empty');
    const version = positiveInt(raw.version, 1, 1, 1_000_000);
    const roles = normalizeRoles(raw.roles, errors, warnings);
    const roleIds = new Set(roles.map((role) => role.id));
    const seenKeys = new Set();
    const seenNodeIds = new Set();
    const nodes = [];
    const rawNodes = Array.isArray(raw.nodes) ? raw.nodes : [];
    if (rawNodes.length === 0) errors.push('nodes must be a non-empty array');
    if (rawNodes.length > 100) errors.push('nodes must contain at most 100 entries');
    rawNodes.forEach((entry, index) => {
        const node = normalizeNode(entry, `nodes[${index}]`, { roleIds, seenKeys, errors, warnings, seenNodeIds, allowReview: false });
        if (node !== undefined) nodes.push(node);
    });
    const nodeIds = new Set(nodes.map((node) => node.id));
    for (const node of nodes) {
        for (const target of nodeTargets(node)) {
            if (!nodeIds.has(target)) errors.push(`node "${node.id}" targets unknown node "${target}"`);
        }
        if (node.type !== 'end') {
            if ((node.type === 'agent' || node.type === 'parallel') && node.next === '') errors.push(`node "${node.id}" needs next`);
            if (node.type === 'condition' && (node.then === '' || node.else === '')) errors.push(`node "${node.id}" needs then and else`);
            if (node.type === 'hitl' && (node.approveTo === '' || node.rejectTo === '')) errors.push(`node "${node.id}" needs approveTo and rejectTo`);
            if (node.type === 'loop' && (node.onPass === '' || node.onExhausted === '')) errors.push(`node "${node.id}" needs onPass and onExhausted`);
        }
        if (node.type === 'loop') {
            for (const bodyNode of node.body) {
                if (bodyNode.type === 'loop') errors.push(`node "${node.id}" body cannot contain a nested loop`);
            }
        }
    }
    const startNodeId = asString(raw.startNodeId).trim();
    if (startNodeId === '') errors.push('startNodeId must be non-empty');
    else if (!nodeIds.has(startNodeId)) errors.push(`startNodeId "${startNodeId}" does not exist`);
    // Inputs refer to artifact output keys; all must exist somewhere.
    const outputKeys = new Set([...seenKeys].filter((key) => key !== ''));
    for (const node of nodes) {
        const checkInputs = (holder) => {
            for (const input of holder.inputs ?? []) {
                if (!outputKeys.has(input)) errors.push(`node "${node.id}" input "${input}" has no matching output key`);
            }
        };
        if (node.type === 'agent') checkInputs(node);
        if (node.type === 'parallel') for (const branch of node.branches) checkInputs(branch);
        if (node.type === 'loop') {
            for (const bodyNode of node.body) {
                if (bodyNode.type === 'agent') checkInputs(bodyNode);
                if (bodyNode.type === 'parallel') for (const branch of bodyNode.branches) checkInputs(branch);
            }
        }
    }
    const defaults = isObject(raw.defaults) ? raw.defaults : {};
    const template = {
        schemaVersion: TEMPLATE_SCHEMA_VERSION,
        id: id ?? 'invalid',
        name: name || id || 'untitled',
        version,
        description: asString(raw.description),
        goal: {
            required: isObject(raw.goal) ? raw.goal.required !== false : true,
            hint: isObject(raw.goal) ? asString(raw.goal.hint) : '',
        },
        defaults: {
            maxNodeRuntimeMs: positiveInt(defaults.maxNodeRuntimeMs, 3_600_000, 60_000, 86_400_000),
            maxHitlRejects: positiveInt(defaults.maxHitlRejects, 5, 1, 50),
            maxRework: positiveInt(defaults.maxRework, 3, 1, 20),
            maxHops: positiveInt(defaults.maxHops, 400, 10, 10_000),
        },
        roles,
        startNodeId,
        nodes,
    };
    return { ok: errors.length === 0, template: errors.length === 0 ? template : undefined, errors, warnings };
}

/** Compact list projection. */
export function templateSummary(template) {
    return {
        id: template.id,
        name: template.name,
        version: template.version,
        description: template.description,
        roles: template.roles.length,
        nodes: template.nodes.length,
        startNodeId: template.startNodeId,
    };
}

/** Find a node by id, including loop body ids. */
export function nodesById(template) {
    const map = new Map();
    for (const node of template.nodes) {
        map.set(node.id, node);
        if (node.type === 'loop') for (const bodyNode of node.body) map.set(bodyNode.id, bodyNode);
    }
    return map;
}

/** Roles by id. */
export function rolesById(template) {
    return new Map(template.roles.map((role) => [role.id, role]));
}
