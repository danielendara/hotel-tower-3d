// check-bundle.mjs — bundle budgets per spec 3.3.
// JS gzip < 300 KB, total dist < 2.0 MB. Fails the build when over budget.
import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const DIST = new URL('../dist/', import.meta.url);
const JS_BUDGET = 300 * 1024;
const TOTAL_BUDGET = 2.0 * 1024 * 1024;

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) walk(full, out);
    else out.push(full);
  }
  return out;
}

let files;
try {
  files = walk(new URL(DIST).pathname);
} catch {
  console.error('check:bundle: dist/ not found — run `npm run build` first.');
  process.exit(1);
}

let jsGzip = 0;
let total = 0;
for (const file of files) {
  const { readFileSync } = await import('node:fs');
  const buf = readFileSync(file);
  total += buf.length;
  if (file.endsWith('.js')) {
    const gz = gzipSync(buf).length;
    jsGzip += gz;
    console.log(`js  ${(gz / 1024).toFixed(1)} KB gzip  ${file.split('dist/')[1]}`);
  }
}

console.log(`---`);
console.log(`JS gzip total:    ${(jsGzip / 1024).toFixed(1)} KB (budget 300 KB)`);
console.log(`dist total:       ${(total / 1024 / 1024).toFixed(2)} MB (budget 2.00 MB)`);

let failed = false;
if (jsGzip > JS_BUDGET) {
  console.error(`FAIL: JS gzip ${(jsGzip / 1024).toFixed(1)} KB exceeds 300 KB budget`);
  failed = true;
}
if (total > TOTAL_BUDGET) {
  console.error(`FAIL: dist ${(total / 1024 / 1024).toFixed(2)} MB exceeds 2.0 MB budget`);
  failed = true;
}
if (failed) process.exit(1);
console.log('PASS: bundle budgets met.');
