#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
    existsSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    statSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function run(command, args, cwd, label = `${command} ${args.join(' ')}`) {
    const result = spawnSync(command, args, {
        cwd,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
    });
    if (result.status !== 0) {
        throw new Error(
            `${label} failed in ${cwd} with exit code ${result.status}\n` +
            `${result.stdout ?? ''}\n${result.stderr ?? ''}`,
        );
    }
    return result;
}

function walkFiles(directory) {
    const entries = [];
    for (const name of readdirSync(directory)) {
        const fullPath = path.join(directory, name);
        const stat = statSync(fullPath);
        if (stat.isDirectory()) entries.push(...walkFiles(fullPath));
        else entries.push(fullPath);
    }
    return entries;
}

function resolveTarball(input) {
    if (!input) {
        const packDir = mkdtempSync(path.join(tmpdir(), 'chat-ui-pack-'));
        run('npm', ['pack', '--pack-destination', packDir], repoRoot, 'npm pack');
        const tarballs = readdirSync(packDir).filter((name) => name.endsWith('.tgz'));
        if (tarballs.length !== 1) throw new Error(`Expected npm pack to produce one tarball, found ${tarballs.length}`);
        return path.join(packDir, tarballs[0]);
    }

    const inputPath = path.resolve(input);
    if (!existsSync(inputPath)) throw new Error(`Package tarball or directory does not exist: ${inputPath}`);
    if (statSync(inputPath).isFile()) return inputPath;

    const tarballs = walkFiles(inputPath).filter((file) => file.endsWith('.tgz'));
    if (tarballs.length !== 1) throw new Error(`Expected exactly one .tgz under ${inputPath}, found ${tarballs.length}`);
    return tarballs[0];
}

const tarball = resolveTarball(process.argv[2]);
const consumer = mkdtempSync(path.join(tmpdir(), 'chat-ui-consumer-'));

writeFileSync(
    path.join(consumer, 'package.json'),
    JSON.stringify({
        name: 'chat-ui-package-smoke',
        private: true,
        version: '0.0.0',
        type: 'module',
    }, null, 2),
);

run(
    'npm',
    ['install', '--ignore-scripts', '--no-audit', '--no-fund', tarball],
    consumer,
    'clean consumer tarball install',
);

const packageRoot = path.join(consumer, 'node_modules', '@architects-toolkit', 'chat-ui');
const requiredFiles = [
    'dist/index.js',
    'dist/index.cjs',
    'dist/index.d.ts',
    'dist/index.d.cts',
    'dist/adapters/element.js',
    'dist/adapters/element.cjs',
    'dist/adapters/element.d.ts',
    'dist/adapters/element.d.cts',
    'dist/chat-ui.js',
    'dist/chat-ui.iife.js',
];
for (const file of requiredFiles) {
    if (!existsSync(path.join(packageRoot, file))) throw new Error(`Packed package is missing ${file}`);
}

writeFileSync(
    path.join(consumer, 'smoke.mjs'),
    `import { createChatView, interactionToMessage, DEFAULT_STYLES } from '@architects-toolkit/chat-ui';
import { ChatUIViewElement, defineChatUIElement } from '@architects-toolkit/chat-ui/element';
if (typeof createChatView !== 'function') throw new Error('createChatView is not exported');
if (typeof interactionToMessage !== 'function') throw new Error('interactionToMessage is not exported');
if (typeof DEFAULT_STYLES !== 'string' || DEFAULT_STYLES.length === 0) throw new Error('DEFAULT_STYLES is not exported');
if (typeof ChatUIViewElement !== 'function') throw new Error('ChatUIViewElement is not exported');
if (typeof defineChatUIElement !== 'function') throw new Error('defineChatUIElement is not exported');
`,
);
writeFileSync(
    path.join(consumer, 'smoke.cjs'),
    `const { createChatView, interactionToMessage } = require('@architects-toolkit/chat-ui');
const { defineChatUIElement } = require('@architects-toolkit/chat-ui/element');
if (typeof createChatView !== 'function') throw new Error('createChatView is not exported from CJS');
if (typeof interactionToMessage !== 'function') throw new Error('interactionToMessage is not exported from CJS');
if (typeof defineChatUIElement !== 'function') throw new Error('defineChatUIElement is not exported from CJS');
`,
);
writeFileSync(
    path.join(consumer, 'smoke.cts'),
    `import chatUi = require('@architects-toolkit/chat-ui');
import element = require('@architects-toolkit/chat-ui/element');
if (typeof chatUi.createChatView !== 'function') throw new Error('createChatView types are unavailable to CJS consumers');
if (typeof element.defineChatUIElement !== 'function') throw new Error('defineChatUIElement types are unavailable to CJS consumers');
`,
);
writeFileSync(
    path.join(consumer, 'smoke.ts'),
    `import { createChatView } from '@architects-toolkit/chat-ui';
import type { ChatMessageEdit, ChatViewOptions } from '@architects-toolkit/chat-ui';
import { defineChatUIElement } from '@architects-toolkit/chat-ui/element';

const create: typeof createChatView = createChatView;
const defineElement: typeof defineChatUIElement = defineChatUIElement;
const options: ChatViewOptions | null = null;
const edit: ChatMessageEdit | null = null;
void create;
void defineElement;
void options;
void edit;
`,
);

run(process.execPath, [path.join(consumer, 'smoke.mjs')], consumer, 'ESM smoke import');
run(process.execPath, [path.join(consumer, 'smoke.cjs')], consumer, 'CJS smoke require');

const tsc = path.join(repoRoot, 'node_modules', 'typescript', 'lib', 'tsc.js');
if (!existsSync(tsc)) throw new Error(`TypeScript compiler not found at ${tsc}; install repository dependencies first`);
run(
    process.execPath,
    [
        tsc,
        '--noEmit',
        '--strict',
        '--skipLibCheck',
        '--target',
        'ES2022',
        '--module',
        'NodeNext',
        '--moduleResolution',
        'NodeNext',
        'smoke.ts',
        'smoke.cts',
    ],
    consumer,
    'TypeScript declaration smoke test',
);

const manifest = JSON.parse(readFileSync(path.join(packageRoot, 'package.json'), 'utf8'));
if (manifest.sideEffects !== false) throw new Error('Package must declare sideEffects false for bundler tree-shaking');
if (manifest.exports?.['./iife'] !== undefined) throw new Error('The browser-only IIFE artifact must not be exported as a module subpath');
for (const file of ['dist/chat-ui.js', 'dist/chat-ui.iife.js']) {
    const fullPath = path.join(packageRoot, file);
    const bytes = readFileSync(fullPath);
    if (bytes.length < 10_000) throw new Error(`${file} is unexpectedly small (${bytes.length} bytes)`);
    const digest = createHash('sha256').update(bytes).digest('hex');
    console.log(`${file}: ${bytes.length} bytes sha256:${digest}`);
}

console.log(`Package smoke passed for ${manifest.name}@${manifest.version}`);
console.log(`Validated tarball: ${tarball}`);
