#!/usr/bin/env node
// On-demand local fuzzing of the tower HUD with Bombadil. Not part of verify or CI.
// Usage: npm run fuzz [-- 90s]   (or FUZZ_DURATION=2m; FUZZ_SKIP_BUILD=1 reuses dist/)
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createServer as createHttpServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOST = '127.0.0.1';
const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)), '..');
const DIST_DIR = join(ROOT, 'dist');
const OUT_DIR = join(ROOT, 'fuzz-out');
const BOMBADIL = join(ROOT, 'node_modules', '.bin', 'bombadil');
const SPEC = join(ROOT, 'fuzz', 'properties.ts');
const DEFAULT_DURATION = '60s';
const CHROME_PATHS = [
  '/usr/bin/google-chrome',
  '/usr/bin/google-chrome-stable',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];
// Software WebGL so the three.js scene renders on a machine without a GPU.
const WEBGL_FLAGS = '--use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
};

let server;
let activeChild;
let interrupted = false;

function stopGroup(child, signal = 'SIGTERM') {
  if (!child?.pid) return;
  try {
    process.kill(-child.pid, signal);
  } catch (error) {
    if (error.code !== 'ESRCH') throw error;
  }
}

function stopServer() {
  server?.closeAllConnections();
  server?.close();
  server = undefined;
}

function interrupt(signal, code) {
  if (interrupted) return;
  interrupted = true;
  process.exitCode = code;
  stopGroup(activeChild, signal);
  stopServer();
}

process.on('SIGINT', () => interrupt('SIGINT', 130));
process.on('SIGTERM', () => interrupt('SIGTERM', 143));
process.on('exit', () => {
  stopGroup(activeChild);
  stopServer();
});

function findChrome() {
  const configured = process.env.CHROME;
  if (configured !== undefined) {
    if (!existsSync(configured)) throw new Error('The path set in CHROME does not exist.');
    return resolve(configured);
  }
  const chrome = CHROME_PATHS.find((path) => existsSync(path));
  if (!chrome) throw new Error('Chrome or Chromium was not found. Set CHROME to its executable path.');
  return chrome;
}

async function run(command, args, options) {
  activeChild = spawn(command, args, { detached: true, stdio: 'inherit', ...options });
  try {
    const [code] = await once(activeChild, 'exit');
    return code ?? 1;
  } finally {
    activeChild = undefined;
  }
}

// Serves the production build in dist/ and nothing else.
function serveFile(request, response) {
  const pathname = decodeURIComponent(new URL(request.url, 'http://localhost').pathname);
  const relative = normalize(pathname === '/' ? 'index.html' : pathname.slice(1));
  const file = join(DIST_DIR, relative);
  const type = MIME[extname(file)];
  if (relative.startsWith('..') || relative.split(sep).includes('..') || !type ||
      !statSync(file, { throwIfNoEntry: false })?.isFile()) {
    response.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
    return;
  }
  response.writeHead(200, { 'content-type': type, 'cache-control': 'no-store' }).end(readFileSync(file));
}

async function startServer() {
  server = createHttpServer(serveFile);
  server.listen(0, HOST);
  await once(server, 'listening');
  return server.address().port;
}

async function main() {
  const duration = process.argv[2] ?? process.env.FUZZ_DURATION ?? DEFAULT_DURATION;
  if (!/^\d+(s|m)$/.test(duration)) {
    throw new Error('Fuzz duration must be an integer followed by s or m (for example, 45s or 2m).');
  }
  const chrome = findChrome();
  if (!existsSync(BOMBADIL)) throw new Error('Bombadil is not installed. Run: npm ci');

  const skipBuild = process.env.FUZZ_SKIP_BUILD === '1' && existsSync(join(DIST_DIR, 'index.html'));
  if (!skipBuild) {
    const code = await run('npm', ['run', 'build'], { cwd: ROOT });
    if (interrupted) return;
    if (code !== 0) throw new Error('Build failed with exit code ' + code + '.');
  }

  const port = await startServer();
  if (interrupted) return;
  const url = 'http://' + HOST + ':' + port + '/';

  mkdirSync(OUT_DIR, { recursive: true });
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outputDir = mkdtempSync(join(OUT_DIR, timestamp + '-'));
  // Chrome may only resolve loopback, so a fuzzed click can never leave this machine.
  const wrapper = join(outputDir, 'chrome-offline.sh');
  writeFileSync(
    wrapper,
    '#!/bin/sh\nexec "$FUZZ_REAL_CHROME" --host-resolver-rules="MAP * ~NOTFOUND , EXCLUDE 127.0.0.1" ' +
      WEBGL_FLAGS + ' "$@"\n',
    { mode: 0o755 },
  );
  console.log('Bombadil traces: ' + outputDir + '/');
  const code = await run(BOMBADIL, [
    'browser', 'fuzz', '--headless', '--time-limit-fuzz', duration, '--time-limit-run', '30s',
    '--output-path', join(outputDir, 'trace.bin'), url, SPEC,
  ], { cwd: ROOT, env: { ...process.env, CHROME: wrapper, FUZZ_REAL_CHROME: chrome } });
  if (!interrupted) process.exitCode = code;
}

try {
  await main();
} catch (error) {
  if (!interrupted) {
    console.error('Fuzz: ' + error.message);
    process.exitCode = 1;
  }
} finally {
  stopServer();
}
