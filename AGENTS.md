# AGENTS.md

hotel-tower-3d: an interactive 3D exploded-view maquette of a theoretical 50-floor hotel, built as a static site with vanilla Three.js, Vite and strict TypeScript (`strict` + `noUncheckedIndexedAccess` in `tsconfig.json`). There is no backend. Geometry and colour are procedural, and the HUD is plain DOM. Hosting is AWS Amplify static hosting: `amplify.jsonc` holds only `name` + `deploy` (`npm ci`, `npm run build`, output `dist`). Production auto-deploys to https://hotel-tower-3d.amplify.app on every push to main; other branches build to the preview environment. Node is not pinned (no `engines`, no `.nvmrc`); CI uses Node 22 (`.github/workflows/ci.yml`). Use npm.

These instructions are for any coding agent (Claude Code, Codex, Cursor, Grok, etc.).

## Rules

- **Daniel owns** merges, production deploys to Amplify, repository visibility, and every AWS account or console action. Agents never merge, never deploy, never touch AWS, never force-push and never rewrite or rebase pushed history.
- Never print or commit secrets or `.env*` files (`.env*` is gitignored). No AWS account IDs, ARNs or Amplify app IDs anywhere: code, docs, screenshots, commit messages, PR bodies.
- Fix root causes. Do not loosen a check, budget or CSP to get green.

The repo is public-ready at all times. Each hard constraint below names the file that enforces it. "By review" means nothing automated catches it.

| Constraint | Enforced by |
| --- | --- |
| CSP is a `<meta http-equiv="Content-Security-Policy">` in `index.html` (static hosting cannot set response headers), currently `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'` | `scripts/lint.mjs` (in `npm run lint`) fails if the meta is missing, lacks `default-src 'self'` / `object-src 'none'` / `base-uri 'none'`, or contains `unsafe-inline` / `unsafe-eval`. The other directives are kept by review. |
| No inline `<script>` or `<style>` in `index.html`; no `eval` / `new Function` | Inline tags: `scripts/lint.mjs`. `eval` / `new Function`: by review (the CSP blocks them at runtime, since `script-src 'self'` has no `unsafe-eval`). |
| No third-party requests, cookies or analytics. No backend, no `@aws-amplify/*`, no API calls | `connect-src 'self'` / `default-src 'self'` in the CSP; by review for `package.json` dependencies (the only runtime dependency is `three`) |
| `amplify.jsonc` stays static-only and never holds env vars or secrets | `scripts/lint.mjs`: top-level keys must be exactly `deploy` + `name`, with no `backend` / `routes` / `spa_fallback` |
| No downloaded textures, glTF models, HDRIs, fonts or images. Geometry and colour are procedural, system font stack only | By review (`THIRD_PARTY_NOTICES.md`, `README.md`) |
| The program lives in data: 50 floors map to 8 archetypes and 9 bands in `src/data/tower-manifest.ts`, and repeated parts use `InstancedMesh` (`src/scene/buildTower.ts`, `src/scene/cutaway.ts`). A program change is a data edit, not new geometry. | `src/data/tower-manifest.test.ts` |
| WebGL2 required, with a no-WebGL fallback: a static poster plus the 50-floor list as HTML | `detectWebGL2()` in `src/main.ts`, `src/ui/fallback.ts`; `?nowebgl=1` cases in `tests/e2e/smoke.spec.ts` / `phase4.spec.ts` |
| `webglcontextlost` / `webglcontextrestored` handling: pause, rebuild from current state, fall back after 5 s | `src/scene/contextLoss.ts` + `contextLoss.test.ts`, `tests/e2e/phase4.spec.ts` |
| `prefers-reduced-motion`: camera, explode, slide and elevator-car transitions jump to their end state, damping is off, and nothing animates while idle. The tour never auto-advances, and dusk lighting is a toggle, not a cycle. | `src/main.ts`, `src/scene/createCamera.ts`, `src/tour.ts`; `tests/e2e/reduced-motion.spec.ts` |
| Keyboard parity: floor scrubber 1–50 (`#floor`), arrow keys and `+`/`-` on the focused canvas, Esc steps back one mode, visible `:focus-visible` rings, one `aria-live` status region. Every 3D action has a DOM control. Colour is never the only cue (band chips carry text codes). HUD text meets 4.5:1 contrast. | `index.html`, `src/ui/keyboard.ts`, `src/ui/announce.ts`, `src/styles.css`; `tests/e2e/phase4.spec.ts` |
| MIT license. Any new third-party code is recorded in `THIRD_PARTY_NOTICES.md`. | `LICENSE`; by review |
| No secrets in the repo or its history | `gitleaks detect` (pinned v8.21.2, full history, `.gitleaks.toml` = default rules) in `.github/workflows/ci.yml` |

### Budgets (architecture spec 3.3)

| Budget | Desktop | Mobile | Enforced by |
| --- | --- | --- | --- |
| JS gzip | < 300 KB | same | `scripts/check-bundle.mjs` (sum of gzip sizes of `dist/**/*.js`) |
| Initial transfer gzip | < 2.0 MB (target < 1.5 MB) | same | `scripts/check-bundle.mjs` checks the sum of gzip sizes of every file in `dist/` against 2 MB. The 1.5 MB target is not checked. |
| Draw calls, closed / exploded | < 40 / < 80 | < 30 / < 60 | Playwright (`renderer.info` via `?debug=1`): `tests/e2e/smoke.spec.ts`, `phase2.spec.ts`, `phase3.spec.ts`, `phase4.spec.ts` |
| Visible triangles | < 250k | < 120k | Playwright, same specs |
| DPR cap | 2 | 1.5 (coarse pointer or viewport < 768 px) | `src/scene/createRenderer.ts`; asserted in `phase3.spec.ts` / `phase4.spec.ts` |
| Render on demand (no idle render loop) | | | `src/main.ts`; idle render count asserted as 0 in `tests/e2e/phase2.spec.ts` / `phase3.spec.ts` |

Size budgets run in `npm run verify` and CI. Draw-call, triangle, DPR and idle budgets run only in `npm run test:e2e` (CI runs it; `verify` does not).

## Verification

After each edit, run `npm run typecheck && npm run lint && npm test`. For scene or UI work, then run the one Playwright spec that covers the change, for example `npm run test:e2e -- tests/e2e/interiors.spec.ts` for floor details.

Before finishing, run `npm run verify`. For scene or UI changes, also run the full `npm run test:e2e` suite.

- `npm run verify` chains, fail-fast: `typecheck` (`tsc --noEmit`) → `lint` (`oxlint .` then `node scripts/lint.mjs`) → `test` (`vitest run`, `src/**/*.test.ts`) → `test:scripts` (`node --test scripts/pr-body-check.spec.mjs`, the PR body lint) → `build` (`tsc --noEmit && vite build` into `dist/`) → `check:bundle` (`node scripts/check-bundle.mjs`). It must pass before you push.
- `npm run test:e2e` runs Playwright (`playwright.config.ts`): projects `chromium` (1440×900) and `mobile` (Pixel 7, 390×844), WebGL through SwiftShader. It builds and serves on `http://127.0.0.1:4173` by itself. Install the browser once with `npx playwright install chromium` (CI uses `npx playwright install chromium --with-deps --only-shell`). Run it for any scene or UI change.
- CI (`.github/workflows/ci.yml`, on push to `main` and on every pull request): job `checks` runs `npm ci`, typecheck, lint, unit tests, build, bundle budget and gitleaks; job `e2e` runs Playwright in 3 shards with 2 workers each; job `verify`, the check branch protection requires, fails unless every job in its `needs` succeeded, so add any new job there. A newer push cancels a pull request's older run; runs on `main` are never cancelled. After pushing, read `gh pr checks`.
- Unit tests sit next to their sources as `*.test.ts`. E2E specs live in `tests/e2e/*.spec.ts`.

## Commands

- Install: `npm ci`
- Dev server: `npm run dev` (Vite, default port 5173)
- Build: `npm run build`. Serve `dist/`: `npm run preview`
- Single steps: `npm run typecheck`, `npm run lint`, `npm test` (`npm run test:watch` to watch), `npm run check:bundle` (after a build)
- Debug hooks: `?debug=1` exposes read-only `window.__tower` (used by the e2e suite), and `?nowebgl=1` forces the static fallback (`README.md`)

## Purpose and proof (required)

Every agent-filed issue must start with the issue `## Purpose` block (**Why it matters**, **Value**, **Priority** · **Size**, **Expected outcome**, **How we'll know it worked**). Every PR must start with the PR `## Purpose` block (**Why**, **Value** · **Priority**, **Outcome achieved**, **Proof**, **Risk and rollback**), per the purpose-and-proof standard. This repo has no `.github` issue or PR templates, so write the block by hand in plain English using the shapes below. Apply labels `priority:P1` | `priority:P2` | `priority:P3` and `value:high` | `value:medium` | `value:low`. A missing or vague Purpose block is a Gabriel HOLD (Gabriel is the validator bot that gates PRs). Dependabot and one-line chores are exempt.

Issue `## Purpose` block:

```markdown
## Purpose
**Why it matters:** <the problem, in plain English>
**Value:** <High | Medium | Low>. <who benefits and how>
**Priority:** <P1 | P2 | P3> · **Size:** <size, e.g. S>
**Expected outcome:** <what will be true when this is done>
**How we'll know it worked:** <the observable check>
```

PR `## Purpose` block:

```markdown
## Purpose
**Why:** <the problem this PR solves>
**Value:** <High | Medium | Low> · **Priority:** <P1 | P2 | P3>
**Outcome achieved:** <past tense: what is now true>
**Proof:** <verify / e2e tails, screenshots, mutation proof or why N/A>
**Risk and rollback:** <what could break; how to revert>
```

- Keep PRs small and single-purpose. Fix root causes, no hacks.
- Cite docs for framework and platform claims (Three.js, Vite, Playwright, Amplify).
- Always write "issue #N" or "PR #N", never a bare "#N".

PR proof for a behaviour change:

- the `npm run verify` tail and the `check:bundle` output;
- for scene or visual changes: screenshots at 1440×900 and 390×844, plus `renderer.info` draw calls and triangles against the budget table above;
- a reduced-motion check and a keyboard check where relevant;
- for fixes, one mutation proof: revert the fix, show the test fails, restore it.

Before/after performance numbers come from interleaved runs. Screenshots are gitignored (`*.png` outside `tests/`). Attach them to the PR, not the repo.

## Where things are

- `src/data/`: `tower-manifest.ts` (50 `FloorSpec`s, 8 archetypes, 9 bands, hero levels), `archetype-info.ts` (archetype names, text codes, features), `hero-interiors.ts` (the six hero interior specs: box parts and room labels).
- `src/scene/`: `buildTower` (instanced exterior), `explode` (band layout and rig), `cutaway` and `heroInterior` (the isolated floor), `elevator`, `materials`, `createRenderer` (renderer, lights, DPR cap, GPU release and rebuild), `createCamera` / `fitCamera` / `boundsInView` (framing), `labelLayout` and `leader` (pure label placement and leader lines), `contextLoss` (context-loss state machine and controller).
- `src/ui/`: `keyboard` (canvas key navigation), `announce` (live-region text), `sheet` (mobile bottom-sheet geometry), `fallback` (static poster and floor list).
- State modules (pure, unit-tested): `src/mode-state.ts` (view reducer and hash codec), `src/scene-state.ts` (lighting and tour hash), `src/tour.ts` (tour reducer).
- `src/main.ts` wires state, scene and the DOM HUD together. `index.html` (markup and CSP) and `src/styles.css` hold the markup and styles.
- `tests/e2e/`: Playwright specs (`smoke`, `framing`, `phase2`–`phase4`, `reduced-motion`).
- `scripts/`: `check-bundle.mjs` (gzip budgets) and `lint.mjs` (CSP, inline-code and `amplify.jsonc` shape checks).
- `public/`: `favicon.svg` only.

## Gotchas

- The production build emits three JS files (approximate raw sizes). The app (61.4 kB) and Three.js (562.7 kB) load initially, so app-only edits can leave the Three.js URL unchanged. Furnishings (32.2 kB) load when a floor opens. Three.js triggers the 500 kB build warning. `check-bundle.mjs` enforces the gzip budget across all chunks.
- `check:bundle` reads `dist/`, so run `npm run build` first (`verify` does this for you).
- `ci.yml` has no path filters, so docs-only PRs run the full pipeline, Playwright and gitleaks included.
- The Playwright web server reuses an existing server on port 4173 outside CI. A stale `npm run preview` there means e2e tests old code.
- gitleaks runs only in CI. It scans full history, so a secret pushed once fails every later run until history is cleaned. That cleanup is Daniel's call.
