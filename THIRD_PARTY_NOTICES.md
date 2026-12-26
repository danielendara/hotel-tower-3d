# Third-party notices

Runtime dependencies and their licenses:

| Package | Version | License |
|---------|---------|---------|
| three | (see package-lock.json) | MIT |

Development-only tooling (not shipped in the production bundle) includes Vite, TypeScript, Oxlint, Vitest, Playwright, and related packages; see `package-lock.json` for exact versions and SPDX identifiers.

UI uses the system font stack only; no downloaded fonts or icon fonts.

## Distribution

`npm run build` copies the project’s [MIT license](LICENSE) to `dist/LICENSE.txt` and the complete Three.js license from `node_modules/three/LICENSE` to `dist/THREE-LICENSE.txt`. Keep both files with the site when redistributing it. The bundle check compares each file with its source.
