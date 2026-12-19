#!/usr/bin/env node

import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';

function walkFiles(directory) {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const entryPath = path.join(directory, entry.name);
        if (entry.isDirectory()) return walkFiles(entryPath);
        return entry.isFile() ? [entryPath] : [];
    });
}

function resolveTarball(input) {
    if (!input) throw new Error('Usage: node scripts/check-npm-oidc.mjs <packed-artifact-dir-or-tarball>');
    const inputPath = path.resolve(input);
    if (!existsSync(inputPath)) throw new Error(`Packed artifact path does not exist: ${inputPath}`);
    if (statSync(inputPath).isFile()) return inputPath;

    const tarballs = walkFiles(inputPath).filter((file) => file.endsWith('.tgz'));
    if (tarballs.length !== 1) throw new Error(`Expected exactly one .tgz under ${inputPath}, found ${tarballs.length}`);
    return tarballs[0];
}

const tarball = resolveTarball(process.argv[2]);
const result = spawnSync(
    'npm',
    ['publish', tarball, '--dry-run', '--access', 'public', '--loglevel', 'verbose'],
    { encoding: 'utf8' },
);
const output = `${result.stdout ?? ''}\n${result.stderr ?? ''}`;

if (output.includes('Successfully retrieved and set token')) {
    console.log('Trusted publisher token exchange succeeded for the exact packed tarball (dry run; nothing was published).');
    process.exit(0);
}

const exchangeFailure = /Failed token exchange request with body message:([^\n]+)/.exec(output);
if (exchangeFailure) {
    throw new Error(`npm trusted-publisher token exchange failed:${exchangeFailure[1].trim()}`);
}

const githubTokenFailure = /Failed to fetch id_token from GitHub:([^\n]+)/.exec(output);
if (githubTokenFailure) {
    throw new Error(`GitHub OIDC token request failed:${githubTokenFailure[1].trim()}`);
}

const detail = output
    .split('\n')
    .filter((line) => /oidc|auth|token exchange/i.test(line))
    .slice(-8)
    .join('\n');

throw new Error(
    `npm trusted-publisher dry run did not complete an OIDC token exchange.${detail ? `\n${detail}` : ''}${result.error ? `\n${result.error.message}` : ''}`,
);
