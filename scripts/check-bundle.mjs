import { readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = 'dist';
const MAX_APP_GZIP = 24_500; // 23,633 B gzip at 8762726 + 4%, rounded down to 100 B
const MAX_THREE_GZIP = 142_000; // 137,326 B gzip at 8762726 + 4%, rounded down to 1,000 B
const MAX_JS_GZIP = 300 * 1024;
const MAX_TOTAL_GZIP = 2 * 1024 * 1024;

function gzipSize(buffer) {
  return gzipSync(buffer).length;
}

function walk(dir) {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(full));
    } else {
      files.push(full);
    }
  }
  return files;
}

function checkFile(file, size, limit) {
  const measurement = `${file} gzip: ${size === undefined ? 'unavailable' : size + ' B'} (limit ${limit} B)`;
  if (size === undefined || size > limit) {
    console.error(`FAIL: ${measurement}`);
    process.exitCode = 1;
  } else {
    console.log(measurement);
  }
}

function main() {
  let jsGzip = 0;
  let totalGzip = 0;
  const jsSizes = new Map();
  let html = '';

  const allFiles = walk(DIST);
  for (const file of allFiles) {
    const buf = readFileSync(file);
    if (file === join(DIST, 'index.html')) html = buf.toString();
    const gz = gzipSize(buf);
    totalGzip += gz;
    if (file.endsWith('.js')) {
      jsGzip += gz;
      jsSizes.set(file, gz);
    }
  }

  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

  console.log(`JS gzip total: ${kb(jsGzip)} (budget < ${kb(MAX_JS_GZIP)})`);
  console.log(`All assets gzip: ${kb(totalGzip)} (budget < ${kb(MAX_TOTAL_GZIP)})`);

  const moduleTag = html.match(/<script\b(?=[^>]*\stype=["']module["'])[^>]*>/i)?.[0];
  const src = moduleTag?.match(/\ssrc=["']([^"']+)["']/i)?.[1];
  const app = src ? join(DIST, src) : 'dist/index.html module script src';
  checkFile(app, jsSizes.get(app), MAX_APP_GZIP);

  const threeFiles = [...jsSizes.keys()].filter(
    (file) => dirname(file) === join(DIST, 'assets') && /^three-.*\.js$/.test(basename(file)),
  );
  if (threeFiles.length !== 1) {
    console.error(`FAIL: expected exactly one dist/assets/three-*.js, found ${threeFiles.length}`);
    process.exitCode = 1;
  }
  if (!threeFiles.length) checkFile('dist/assets/three-*.js', undefined, MAX_THREE_GZIP);
  for (const file of threeFiles) checkFile(file, jsSizes.get(file), MAX_THREE_GZIP);

  if (jsGzip >= MAX_JS_GZIP) {
    console.error('FAIL: JS gzip exceeds budget');
    process.exit(1);
  }
  if (totalGzip >= MAX_TOTAL_GZIP) {
    console.error('FAIL: total gzip exceeds budget');
    process.exit(1);
  }
  if (!process.exitCode) console.log('PASS: bundle within budget');
}

main();
