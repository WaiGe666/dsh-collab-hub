/**
 * Deterministic condition evaluation over pipeline state. No `eval`, no
 * property access outside the state object.
 * @module dsh-collab-hub/expr
 */

/** Split a dotted path into segments; empty/invalid paths yield []. */
export function splitPath(path) {
    if (typeof path !== 'string' || path.trim() === '') return [];
    const parts = path.split('.');
    if (parts.some((part) => part === '')) return [];
    return parts;
}

/** Read a dotted path from a value; `undefined` when any segment is missing. */
export function getPath(root, path) {
    const parts = splitPath(path);
    if (parts.length === 0) return undefined;
    let current = root;
    for (const part of parts) {
        if (current === null || current === undefined) return undefined;
        if (typeof current !== 'object') return undefined;
        if (!(part in current)) return undefined;
        current = current[part];
    }
    return current;
}

function typeOf(value) {
    if (Array.isArray(value)) return 'array';
    if (value === null) return 'null';
    return typeof value;
}

function deepEqual(left, right) {
    if (left === right) return true;
    const leftType = typeOf(left);
    if (leftType !== typeOf(right)) return false;
    if (leftType === 'array') {
        if (left.length !== right.length) return false;
        return left.every((item, index) => deepEqual(item, right[index]));
    }
    if (leftType === 'object') {
        const leftKeys = Object.keys(left);
        const rightKeys = Object.keys(right);
        if (leftKeys.length !== rightKeys.length) return false;
        return leftKeys.every((key) => key in right && deepEqual(left[key], right[key]));
    }
    return false;
}

/**
 * Evaluate one `{ path, op, value }` condition.
 * Supported ops: eq, neq, exists, contains, gt, lt, truthy.
 * @param when - condition descriptor.
 * @param state - pipeline state.
 * @returns boolean; malformed conditions are false.
 */
export function evaluateCondition(when, state) {
    if (when === null || typeof when !== 'object' || Array.isArray(when)) return false;
    const op = typeof when.op === 'string' ? when.op : 'eq';
    const actual = getPath(state, when.path);
    switch (op) {
        case 'exists':
            return actual !== undefined;
        case 'truthy':
            return actual !== undefined && actual !== null && actual !== false && actual !== '' && actual !== 0;
        case 'eq':
            return deepEqual(actual, when.value);
        case 'neq':
            return !deepEqual(actual, when.value);
        case 'contains':
            if (typeof actual === 'string') return typeof when.value === 'string' && actual.includes(when.value);
            if (Array.isArray(actual)) return actual.some((item) => deepEqual(item, when.value));
            return false;
        case 'gt':
        case 'lt': {
            const left = typeof actual === 'number' ? actual : Number.NaN;
            const right = typeof when.value === 'number' ? when.value : Number.NaN;
            if (Number.isNaN(left) || Number.isNaN(right)) return false;
            return op === 'gt' ? left > right : left < right;
        }
        default:
            return false;
    }
}

export const CONDITION_OPS = ['eq', 'neq', 'exists', 'contains', 'gt', 'lt', 'truthy'];
