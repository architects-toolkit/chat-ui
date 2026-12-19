#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const packageJson = JSON.parse(readFileSync('package.json', 'utf8'));
const packageName = packageJson.name;
const version = packageJson.version;
const spec = `${packageName}@${version}`;
const attempts = Number(process.env.CHAT_UI_NPM_VERIFY_ATTEMPTS ?? 60);
const delayMs = Number(process.env.CHAT_UI_NPM_VERIFY_DELAY_MS ?? 10000);

function sleep(milliseconds) {
    Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds);
}

let lastOutput = '';
for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const result = spawnSync('npm', ['view', spec, 'version'], { encoding: 'utf8' });
    lastOutput = `${result.stdout ?? ''}\n${result.stderr ?? ''}`.trim();
    if (result.status === 0 && (result.stdout ?? '').trim() === version) {
        console.log(`${spec} is publicly visible on npm.`);
        process.exit(0);
    }
    if (attempt < attempts) sleep(delayMs);
}

throw new Error(
    `${spec} is not publicly visible on npm after ${attempts} checks. The publish may have been staged or rejected without a failing exit code; no git tag or GitHub release has been created.${lastOutput ? `\nLast npm output:\n${lastOutput}` : ''}`,
);
