import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const scriptPath = path.resolve(__dirname, '../scripts/verify-npm-publish.mjs');
const tempDirs: string[] = [];

function setup(npmScript: string): { root: string; bin: string } {
  const root = mkdtempSync(path.join(tmpdir(), 'chat-ui-publish-verify-'));
  tempDirs.push(root);
  const bin = path.join(root, 'bin');
  mkdirSync(bin);
  writeFileSync(
    path.join(root, 'package.json'),
    JSON.stringify({ name: '@architects-toolkit/chat-ui', version: '0.2.0' }),
  );
  const npmPath = path.join(bin, 'npm');
  writeFileSync(npmPath, `#!/usr/bin/env bash\n${npmScript}\n`);
  chmodSync(npmPath, 0o755);
  return { root, bin };
}

function runVerify(root: string, bin: string): string {
  return execFileSync(process.execPath, [scriptPath], {
    cwd: root,
    encoding: 'utf8',
    env: {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      CHAT_UI_NPM_VERIFY_ATTEMPTS: '3',
      CHAT_UI_NPM_VERIFY_DELAY_MS: '1',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop()!, { recursive: true, force: true });
});

describe('verify-npm-publish', () => {
  it('passes when the exact version is publicly visible', () => {
    const { root, bin } = setup('echo "0.2.0"');
    expect(runVerify(root, bin)).toContain('@architects-toolkit/chat-ui@0.2.0 is publicly visible');
  });

  it('fails when the exact version never becomes publicly visible', () => {
    const { root, bin } = setup('echo "npm error code E404" >&2\nexit 1');
    expect(() => runVerify(root, bin)).toThrow(/not publicly visible/);
  });
});
