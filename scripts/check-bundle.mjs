import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = 'dist';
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

function main() {
  let jsGzip = 0;
  let totalGzip = 0;

  const allFiles = walk(DIST);
  for (const file of allFiles) {
    const buf = readFileSync(file);
    const gz = gzipSize(buf);
    totalGzip += gz;
    if (file.endsWith('.js')) {
      jsGzip += gz;
    }
  }

  const kb = (n) => `${(n / 1024).toFixed(1)} KB`;

  console.log(`JS gzip total: ${kb(jsGzip)} (budget < ${kb(MAX_JS_GZIP)})`);
  console.log(`All assets gzip: ${kb(totalGzip)} (budget < ${kb(MAX_TOTAL_GZIP)})`);

  if (jsGzip >= MAX_JS_GZIP) {
    console.error('FAIL: JS gzip exceeds budget');
    process.exit(1);
  }
  if (totalGzip >= MAX_TOTAL_GZIP) {
    console.error('FAIL: total gzip exceeds budget');
    process.exit(1);
  }
  console.log('PASS: bundle within budget');
}

main();