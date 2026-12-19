import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const scriptPath = path.resolve(__dirname, '../scripts/extract-changelog-entry.mjs');
const tempDirs: string[] = [];

function setup(changelog: string, version = '0.2.0'): string {
  const root = mkdtempSync(path.join(tmpdir(), 'chat-ui-changelog-entry-'));
  tempDirs.push(root);
  mkdirSync(root, { recursive: true });
  writeFileSync(path.join(root, 'package.json'), JSON.stringify({ version }));
  writeFileSync(path.join(root, 'CHANGELOG.md'), changelog);
  return root;
}

function runExtract(root: string): string {
  return execFileSync(process.execPath, [scriptPath], {
    cwd: root,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop()!, { recursive: true, force: true });
});

describe('extract-changelog-entry', () => {
  it('extracts only the current version entry', () => {
    const root = setup(`# Changelog\n\n## 0.2.0\n\n### Minor Changes\n\n- Added editing\n\n## 0.1.0\n\n- Older\n`);
    expect(runExtract(root)).toBe('### Minor Changes\n\n- Added editing\n');
  });

  it('fails when the current version entry is missing', () => {
    const root = setup('# Changelog\n\n## 0.1.0\n\n- Older\n');
    expect(() => runExtract(root)).toThrow(/No changelog entry found/);
  });
});
