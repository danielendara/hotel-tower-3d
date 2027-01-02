// Proves the bundle gate (scripts/check-bundle.mjs, run by `npm run verify` and CI)
// actually fails when a budget is exceeded, and passes when it is not.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const SCRIPT = resolve(__dirname, '../scripts/check-bundle.mjs');
const dirs: string[] = [];

function runWith(files: Record<string, Buffer>): { status: number | null; out: string } {
  const cwd = mkdtempSync(join(tmpdir(), 'bundle-gate-'));
  dirs.push(cwd);
  mkdirSync(join(cwd, 'dist', 'assets'), { recursive: true });
  for (const [name, buf] of Object.entries(files)) writeFileSync(join(cwd, 'dist', name), buf);
  const r = spawnSync(process.execPath, [SCRIPT], { cwd, encoding: 'utf8' });
  return { status: r.status, out: `${r.stdout}${r.stderr}` };
}

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('check:bundle gate', () => {
  const app = {
    'index.html': Buffer.from('<script type="module" crossorigin src="/assets/app.js"></script>'),
    'assets/app.js': randomBytes(1024),
  };
  const split = { ...app, 'assets/three-a.js': randomBytes(1024) };

  it('requires exactly one Three.js chunk', () => {
    const missing = runWith(app);
    expect(missing.status).toBe(1);
    expect(missing.out).toContain('found 0');
    const duplicate = runWith({ ...split, 'assets/three-b.js': randomBytes(1024) });
    expect(duplicate.status).toBe(1);
    expect(duplicate.out).toContain('found 2');
  });

  it.each([
    ['assets/app.js', 24_700],
    ['assets/three-a.js', 145_000],
  ] as const)('enforces the gzip limit for %s', (file, limit) => {
    const r = runWith({ ...split, [file]: randomBytes(limit + 1024) });
    expect(r.status).toBe(1);
    expect(r.out).toContain(`${limit} B`);
  });

  it('passes a small bundle', () => {
    const r = runWith({ ...split, 'assets/lazy.js': randomBytes(50 * 1024) });
    expect(r.status).toBe(0);
    expect(r.out).toContain('PASS');
  });

  it('fails when JS gzip is >= 300 KB', () => {
    const r = runWith({ 'assets/app.js': randomBytes(301 * 1024) });
    expect(r.status).toBe(1);
    expect(r.out).toContain('JS gzip exceeds budget');
  });

  it('fails when total gzip is >= 2.0 MB even if JS is small', () => {
    const r = runWith({
      'assets/app.js': randomBytes(10 * 1024),
      'assets/a.bin': randomBytes(1100 * 1024),
      'assets/b.bin': randomBytes(1100 * 1024),
    });
    expect(r.status).toBe(1);
    expect(r.out).toContain('total gzip exceeds budget');
  });
});
