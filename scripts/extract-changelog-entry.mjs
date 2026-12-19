#!/usr/bin/env node

import { readFileSync } from 'node:fs';

const { version } = JSON.parse(readFileSync('package.json', 'utf8'));
const lines = readFileSync('CHANGELOG.md', 'utf8').split(/\r?\n/);
const heading = `## ${version}`;
const start = lines.findIndex((line) => line === heading);

if (start === -1) {
    throw new Error(`No changelog entry found for ${version}`);
}

const body = [];
for (const line of lines.slice(start + 1)) {
    if (line.startsWith('## ')) break;
    body.push(line);
}

const content = body.join('\n').trim();
if (!content) {
    throw new Error(`Changelog entry for ${version} is empty`);
}

process.stdout.write(`${content}\n`);
