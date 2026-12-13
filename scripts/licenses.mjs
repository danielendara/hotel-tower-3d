import { copyFileSync, existsSync, readFileSync } from 'node:fs';

// Every production/runtime dependency (package.json "dependencies" plus their
// transitive runtime deps from package-lock.json) must declare a license.
// Dev-only dependencies are never visited.
function checkRuntimeLicenses() {
  const pkg = JSON.parse(readFileSync('package.json', 'utf8'));
  const lock = JSON.parse(readFileSync('package-lock.json', 'utf8'));
  const packages = lock.packages ?? {};
  const seen = new Set();
  const queue = [];

  // Resolve a dependency name from the package at `from` the way Node does.
  const resolve = (name, from) => {
    let base = from;
    for (;;) {
      const candidate = (base ? base + '/' : '') + 'node_modules/' + name;
      if (packages[candidate]) return candidate;
      if (!base) return null;
      const i = base.lastIndexOf('/node_modules/');
      base = i === -1 ? '' : base.slice(0, i);
    }
  };
  const enqueue = (deps, from) => {
    for (const name of Object.keys(deps ?? {}).sort()) {
      const path = resolve(name, from);
      if (path === null) {
        // Optional deps may be absent from the lockfile on this platform.
        if (from === '' || !(packages[from]?.optionalDependencies ?? {})[name]) {
          throw new Error('Runtime dependency ' + name + ' is missing from package-lock.json');
        }
        continue;
      }
      if (!seen.has(path)) {
        seen.add(path);
        queue.push(path);
      }
    }
  };

  enqueue(pkg.dependencies, '');
  while (queue.length) {
    const path = queue.shift();
    const entry = packages[path];
    enqueue({ ...entry.dependencies, ...entry.optionalDependencies, ...entry.peerDependencies }, path);
  }

  const hasLicense = (v) =>
    (typeof v === 'string' && v.trim() !== '') ||
    (Array.isArray(v) && v.length > 0) ||
    (v && typeof v === 'object' && typeof v.type === 'string' && v.type.trim() !== '');
  const missing = [];
  for (const path of seen) {
    const entry = packages[path];
    let ok = hasLicense(entry.license) || hasLicense(entry.licenses);
    if (!ok && existsSync(path + '/package.json')) {
      const own = JSON.parse(readFileSync(path + '/package.json', 'utf8'));
      ok = hasLicense(own.license) || hasLicense(own.licenses);
    }
    if (!ok) missing.push(path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length));
  }
  if (missing.length) {
    missing.sort();
    throw new Error(
      'Runtime dependencies without license information: ' + [...new Set(missing)].join(', '),
    );
  }
  console.log('PASS: all ' + seen.size + ' runtime dependencies declare a license');
}

checkRuntimeLicenses();

// Ship the exact notices for the app and its one runtime dependency.
const check = process.argv.includes('--check');
for (const [source, output] of [
  ['LICENSE', 'dist/LICENSE.txt'],
  ['node_modules/three/LICENSE', 'dist/THREE-LICENSE.txt'],
]) {
  if (!check) copyFileSync(source, output);
  else if (!readFileSync(output).equals(readFileSync(source))) {
    throw new Error('Incorrect license in ' + output);
  }
}
if (check) console.log('PASS: project and Three.js licenses match their sources');
