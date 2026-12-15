/**
 * Validate the plugin manifest, locales, icon, patch and JavaScript loadability.
 * Run with: node scripts/validate-manifest.mjs
 */
import { readFile, stat } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const errors = [];
const warnings = [];
const ok = (label) => console.log(`  ok   ${label}`);
const fail = (label, detail) => {
    errors.push(`${label}: ${detail}`);
    console.log(`  FAIL ${label}: ${detail}`);
};

const packagePath = join(root, 'package.json');
const manifest = JSON.parse(await readFile(packagePath, 'utf8'));
console.log('manifest');
if (typeof manifest.name !== 'string' || manifest.name === '') fail('name', 'missing');
else ok(`name ${manifest.name}`);
if (typeof manifest.version !== 'string' || !/^\d+\.\d+\.\d+/.test(manifest.version)) fail('version', 'not semver');
else ok(`version ${manifest.version}`);
if (manifest.main !== './lib/index.js') fail('main', 'expected ./lib/index.js');
else ok('main');
if (manifest.exports?.['.'] !== './lib/index.js') fail('exports["."]', 'expected ./lib/index.js');
else ok('exports["."]');
if (manifest.exports?.['./client'] !== './client.js') fail('exports["./client"]', 'expected ./client.js');
else ok('exports["./client"]');
if (manifest.dsh?.bundle?.patch !== './cordis.patch.yml') fail('dsh.bundle.patch', 'missing');
else ok('dsh.bundle.patch');
if (manifest.dsh?.client?.platform !== 'web') fail('dsh.client.platform', 'expected web');
else ok('dsh.client.platform');

const files = [
    'lib/index.js',
    'client.js',
    'cordis.patch.yml',
    'icon.svg',
    'locale/zh.json',
    'locale/en.json',
    'templates/toy-smoke.json',
    'templates/mes-cotton.json',
    'templates/plugin-dev.json',
    'docs/integration.md',
    'docs/usage.md',
    'README.md',
];
for (const relative of files) {
    try {
        const info = await stat(join(root, relative));
        if (!info.isFile() || info.size === 0) fail(relative, 'empty or not a file');
        else ok(relative);
    } catch {
        fail(relative, 'missing');
    }
}

console.log('locales');
for (const locale of ['zh', 'en']) {
    try {
        const value = JSON.parse(await readFile(join(root, 'locale', `${locale}.json`), 'utf8'));
        if (typeof value?.meta?.title !== 'string' || value.meta.title.trim() === '') fail(`locale/${locale}.json`, 'meta.title missing');
        else if (typeof value?.meta?.description !== 'string' || value.meta.description.trim() === '') fail(`locale/${locale}.json`, 'meta.description missing');
        else ok(`locale/${locale}.json`);
    } catch (error) {
        fail(`locale/${locale}.json`, error.message);
    }
}

console.log('icon');
try {
    const info = await stat(join(root, 'icon.svg'));
    if (info.size > 256 * 1024) fail('icon.svg', 'larger than 256 KiB');
    else {
        const text = await readFile(join(root, 'icon.svg'), 'utf8');
        if (!text.trimStart().startsWith('<svg')) fail('icon.svg', 'not an SVG document');
        else ok(`icon.svg (${info.size} bytes)`);
    }
} catch (error) {
    fail('icon.svg', error.message);
}

console.log('patch');
try {
    const patch = await readFile(join(root, 'cordis.patch.yml'), 'utf8');
    if (!/^- insert:/m.test(patch)) fail('cordis.patch.yml', 'missing insert block');
    else if (!/id:\s*collab-hub/m.test(patch)) fail('cordis.patch.yml', 'missing collab-hub row');
    else if (!/name:\s*'@local\/dsh-collab-hub'/.test(patch)) warnings.push('patch row name differs from @local/dsh-collab-hub');
    else ok('cordis.patch.yml');
} catch (error) {
    fail('cordis.patch.yml', error.message);
}

console.log('javascript');
try {
    const clientSource = await readFile(join(root, 'client.js'), 'utf8');
    // Parse as a classic script without executing it.
    new Function(clientSource);
    ok('client.js parses');
} catch (error) {
    fail('client.js', error.message);
}
try {
    const module = await import(new URL('../lib/index.js', import.meta.url));
    if (typeof module.apply !== 'function') fail('lib/index.js', 'apply is not exported');
    else if (typeof module.name !== 'string' || module.name === '') fail('lib/index.js', 'name is not exported');
    else if (!Array.isArray(module.inject)) fail('lib/index.js', 'inject is not exported');
    else ok('lib/index.js loads');
} catch (error) {
    fail('lib/index.js', error.message);
}

console.log('templates');
try {
    const schema = await import(new URL('../lib/template-schema.js', import.meta.url));
    for (const name of ['toy-smoke', 'mes-cotton', 'plugin-dev']) {
        const raw = JSON.parse(await readFile(join(root, 'templates', `${name}.json`), 'utf8'));
        const normalized = schema.normalizeTemplate(raw);
        if (!normalized.ok) fail(`templates/${name}.json`, normalized.errors.join('; '));
        else ok(`templates/${name}.json (${normalized.template.roles.length} roles / ${normalized.template.nodes.length} nodes)`);
    }
} catch (error) {
    fail('templates', error.message);
}

console.log('');
if (warnings.length > 0) console.log(`warnings: ${warnings.join('; ')}`);
if (errors.length > 0) {
    console.error(`FAILED with ${errors.length} error(s)`);
    process.exit(1);
}
console.log('manifest validation passed');
