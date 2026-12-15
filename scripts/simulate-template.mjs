/**
 * Structural dry-run of a pipeline template: no models, no teams, no writes.
 * Usage: node scripts/simulate-template.mjs templates/mes-cotton.json
 */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { normalizeTemplate, nodesById } from '../lib/template-schema.js';
import { evaluateCondition } from '../lib/expr.js';

const file = process.argv[2];
if (file === undefined) {
    console.error('usage: node scripts/simulate-template.mjs <template.json>');
    process.exit(2);
}
const raw = JSON.parse(await readFile(resolve(file), 'utf8'));
const normalized = normalizeTemplate(raw);
if (!normalized.ok) {
    console.error('template is invalid:');
    for (const error of normalized.errors) console.error(` - ${error}`);
    process.exit(1);
}
const template = normalized.template;
const nodes = nodesById(template);
const artifacts = {};
const state = { artifacts };
const path = [];

function stubFor(output, roleName) {
    if (output === undefined) return undefined;
    if (output.mode === 'json') {
        const value = {};
        for (const [key, kind] of Object.entries(output.schema ?? {})) {
            value[key] = kind === 'boolean' ? true
                : kind === 'number' ? 1
                    : kind === 'array' ? []
                        : 'stub';
        }
        return { text: `\`\`\`json\n${JSON.stringify(value)}\n\`\`\``, json: value };
    }
    return { text: `[stub] ${roleName} 完成 ${output.key}` };
}

function runStub(node, roleName) {
    if (node.type === 'agent') {
        const artifact = stubFor(node.output, roleName);
        if (artifact !== undefined) artifacts[node.output.key] = artifact;
        return;
    }
    if (node.type === 'parallel') {
        for (const branch of node.branches) {
            const artifact = stubFor(branch.output, branch.role);
            if (artifact !== undefined) artifacts[branch.output.key] = artifact;
        }
        return;
    }
    if (node.type === 'review') return; // structural pass
    throw new Error(`unsupported stub node ${node.type}`);
}

let current = template.startNodeId;
let hops = 0;
while (hops < 200) {
    hops += 1;
    const node = nodes.get(current);
    if (node === undefined) throw new Error(`unknown node "${current}"`);
    path.push(node.id);
    if (node.type === 'end') {
        console.log(`template: ${template.name} (${template.id})`);
        console.log(`path: ${path.join(' -> ')}`);
        console.log(`artifacts: ${Object.keys(artifacts).join(', ') || '(none)'}`);
        console.log(`result: ${node.status ?? 'completed'}`);
        process.exit(0);
    }
    if (node.type === 'agent') {
        runStub(node, node.role);
        current = node.next;
        continue;
    }
    if (node.type === 'parallel') {
        runStub(node);
        current = node.next;
        continue;
    }
    if (node.type === 'condition') {
        const branch = evaluateCondition(node.when, state) ? node.then : node.else;
        console.log(`condition ${node.id}: ${branch}`);
        current = branch;
        continue;
    }
    if (node.type === 'hitl') {
        console.log(`hitl ${node.id}: auto-approve -> ${node.approveTo}`);
        current = node.approveTo;
        continue;
    }
    if (node.type === 'loop') {
        let round = 1;
        let passed = false;
        while (round <= node.maxIterations) {
            for (const bodyNode of node.body) runStub(bodyNode, bodyNode.role ?? 'reviewer');
            if (bodyNodeIsReview(node)) passed = true;
            if (passed) break;
            if (round >= node.maxIterations) break;
            round += 1;
        }
        console.log(`loop ${node.id}: ${passed ? 'pass' : 'exhausted'} after ${round} round(s)`);
        current = passed ? node.onPass : node.onExhausted;
        continue;
    }
    throw new Error(`unsupported node type "${node.type}" at ${node.id}`);
}
throw new Error('simulation exceeded 200 hops (cycle without HITL?)');

function bodyNodeIsReview(loop) {
    const last = loop.body[loop.body.length - 1];
    return last?.type === 'review';
}
