// lint.mjs — minimal repo lint without extra dev dependencies:
// no inline <script>/<style> in dist/index.html, strict CSP meta intact,
// amplify.jsonc holds only name + build settings (static, untouched shape).
import { readFileSync, existsSync } from 'node:fs';

let failed = false;
const fail = (msg) => {
  console.error(`lint FAIL: ${msg}`);
  failed = true;
};

const htmlPath = new URL('../index.html', import.meta.url);
const html = readFileSync(htmlPath, 'utf8');

if (/<script(?![^>]*\bsrc=)[^>]*>/i.test(html)) fail('index.html contains an inline <script> (CSP forbids it)');
if (/<style[\s>]/i.test(html)) fail('index.html contains an inline <style> (CSP forbids it)');
if (!html.includes('http-equiv="Content-Security-Policy"')) fail('CSP meta tag missing from index.html');
for (const token of ["default-src 'self'", "object-src 'none'", "base-uri 'none'"]) {
  if (!html.includes(token)) fail(`CSP meta missing required token: ${token}`);
}
if (/unsafe-inline|unsafe-eval/i.test(html)) fail('CSP must not allow unsafe-inline/unsafe-eval');

const amplifyPath = new URL('../amplify.jsonc', import.meta.url);
const amplifyRaw = readFileSync(amplifyPath, 'utf8');
const amplify = JSON.parse(amplifyRaw);
const keys = Object.keys(amplify).sort();
if (JSON.stringify(keys) !== JSON.stringify(['deploy', 'name'])) {
  fail(`amplify.jsonc must hold only name + deploy, found: ${keys.join(', ')}`);
}
if (amplify.backend !== undefined || amplify.routes !== undefined || amplify.spa_fallback !== undefined) {
  fail('amplify.jsonc must stay static-only (no backend/routes/spa_fallback)');
}

const cssPath = new URL('../src/styles.css', import.meta.url);
if (!existsSync(cssPath)) fail('src/styles.css missing');

if (failed) process.exit(1);
console.log('lint PASS: no inline script/style, CSP meta intact, amplify.jsonc static-only.');
