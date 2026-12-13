import { copyFileSync, readFileSync } from 'node:fs';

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
