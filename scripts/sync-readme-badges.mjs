#!/usr/bin/env node

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const cwd = process.cwd();
const packageJsonPath = path.join(cwd, 'package.json');
const readmePath = path.join(cwd, 'README.md');

const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf8'));
const version = packageJson.version;

function statusForVersion(value) {
    const match = /^(\d+)\.\d+\.\d+(?:-([0-9A-Za-z-]+)(?:\.[0-9A-Za-z-]+)*)?(?:\+[0-9A-Za-z.-]+)?$/.exec(value);
    if (!match) throw new Error(`Unsupported package version for README status badge: ${value}`);

    const [, majorText, prerelease] = match;
    const channel = prerelease?.toLowerCase();

    if (channel === 'alpha') return { label: 'Alpha', color: 'orange' };
    if (channel === 'beta') return { label: 'Beta', color: 'yellow' };
    if (channel === 'rc') return { label: 'RC', color: 'blue' };
    if (channel) return { label: 'Prerelease', color: 'orange' };
    if (Number(majorText) === 0) return { label: 'Alpha', color: 'orange' };
    return { label: 'Stable', color: 'brightgreen' };
}

const { label, color } = statusForVersion(version);
const readme = readFileSync(readmePath, 'utf8');
const newline = readme.includes('\r\n') ? '\r\n' : '\n';
const lines = readme.split(/\r?\n/);
const badgeIndex = lines.findIndex((line) => line.startsWith('[![Status](https://img.shields.io/badge/status-'));

if (badgeIndex === -1) {
    throw new Error('Status badge not found in README.md');
}

lines[badgeIndex] = `[![Status](https://img.shields.io/badge/status-${label}-${color}?style=for-the-badge)](https://github.com/architects-toolkit/chat-ui/releases)`;
writeFileSync(readmePath, lines.join(newline));
console.log(`README status badge synchronized to ${label} for version ${version}`);
