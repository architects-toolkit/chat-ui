import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const scriptPath = path.resolve(__dirname, '../scripts/sync-readme-badges.mjs');
const tempDirs: string[] = [];

function runSync(version: string, readme?: string): string {
  const cwd = mkdtempSync(path.join(tmpdir(), 'chat-ui-badge-sync-'));
  tempDirs.push(cwd);
  writeFileSync(path.join(cwd, 'package.json'), JSON.stringify({ version }));
  writeFileSync(
    path.join(cwd, 'README.md'),
      readme ?? `# chat-ui

[![npm Version](https://img.shields.io/npm/v/@architects-toolkit/chat-ui?label=version&logo=npm&style=for-the-badge)](https://www.npmjs.com/package/@architects-toolkit/chat-ui)
[![Status](https://img.shields.io/badge/status-Alpha-orange?style=for-the-badge)](https://github.com/architects-toolkit/chat-ui/releases)
`,
  );
  execFileSync(process.execPath, [scriptPath], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return readFileSync(path.join(cwd, 'README.md'), 'utf8');
}

afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop()!, { recursive: true, force: true });
});

describe('sync-readme-badges', () => {
  it('marks exact 0.x releases as alpha', () => {
    expect(runSync('0.2.0')).toContain('badge/status-Alpha-orange?style=for-the-badge');
  });

  it('marks stable major releases as stable', () => {
    expect(runSync('1.0.0')).toContain('badge/status-Stable-brightgreen?style=for-the-badge');
  });

  it('marks beta prereleases as beta', () => {
    expect(runSync('1.0.0-beta.2')).toContain('badge/status-Beta-yellow?style=for-the-badge');
  });

  it('marks release-candidate prereleases as rc', () => {
    expect(runSync('1.0.0-rc.1')).toContain('badge/status-RC-blue?style=for-the-badge');
  });

  it('fails when the status badge is missing', () => {
    expect(() => runSync('1.0.0', '# chat-ui\n')).toThrow(/Status badge/);
  });
});
