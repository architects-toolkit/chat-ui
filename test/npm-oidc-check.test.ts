import { execFileSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const scriptPath = path.resolve(__dirname, '../scripts/check-npm-oidc.mjs');
const tempDirs: string[] = [];

function setup(npmOutput: string, npmExitCode = 0): { packed: string; bin: string } {
  const root = mkdtempSync(path.join(tmpdir(), 'chat-ui-oidc-check-'));
  tempDirs.push(root);
  const packed = path.join(root, 'packed');
  const bin = path.join(root, 'bin');
  mkdirSync(packed);
  mkdirSync(bin);
  writeFileSync(path.join(packed, 'package-1.0.0.tgz'), 'tarball placeholder');
  const npmPath = path.join(bin, 'npm');
  writeFileSync(
    npmPath,
    `#!/usr/bin/env bash\ncat <<'OUTPUT'\n${npmOutput}\nOUTPUT\nexit ${npmExitCode}\n`,
  );
  chmodSync(npmPath, 0o755);
  return { packed, bin };
}

function runCheck(packed: string, bin: string): string {
  return execFileSync(process.execPath, [scriptPath, packed], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${bin}:${process.env.PATH}` },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

afterEach(() => {
  while (tempDirs.length) rmSync(tempDirs.pop()!, { recursive: true, force: true });
});

describe('check-npm-oidc', () => {
  it('passes when npm dry-run exchanges an OIDC token', () => {
    const { packed, bin } = setup('npm verbose oidc Successfully retrieved and set token');
    expect(runCheck(packed, bin)).toContain('Trusted publisher token exchange succeeded');
  });

  it('fails with the registry message when token exchange is rejected', () => {
    const { packed, bin } = setup('npm verbose oidc Failed token exchange request with body message: workflow does not match trusted publisher');
    expect(() => runCheck(packed, bin)).toThrow(/workflow does not match trusted publisher/);
  });

  it('fails when npm does not perform an OIDC exchange', () => {
    const { packed, bin } = setup('npm warn publish This command requires you to be logged in');
    expect(() => runCheck(packed, bin)).toThrow(/did not complete/);
  });
});
