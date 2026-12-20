# Contributing to Hotel Tower 3D

Start with the [local setup](README.md#local-development). You can develop and test the entire hotel offline after installing dependencies and Chromium.

For a bug, include a shareable floor URL, the browser and device, what you expected and what happened. Use the [security policy](SECURITY.md) if the report could expose a vulnerability.

## Finding the right file

| Change | Start here |
| --- | --- |
| Floor uses, levels and tour stops | [Tower manifest](src/data/tower-manifest.ts) and [hero interiors](src/data/hero-interiors.ts) |
| Room layouts and furniture | [Room plan](src/data/room-plan.ts) and [interior plan](src/scene/interiorPlan.ts) |
| Tower silhouette and proportions | [Footprints](src/scene/footprint.ts) and [tower renderer](src/scene/buildTower.ts) |
| Controls and navigation | [View state](src/mode-state.ts), [keyboard controls](src/ui/keyboard.ts) and [HUD](index.html) |

Keep scene geometry procedural. Reuse instance batches for repeated pieces and keep idle rendering at zero. Give each new action a keyboard-accessible control and respect reduced motion. Keep the static fallback useful. Avoid external requests, tracking, credentials and downloaded assets.

## Checking a change

1. Work on a branch from current `main`. Keep the change focused and add tests alongside the behavior it covers.
2. Run `npm run verify`. For a focused test, try `npm test -- src/scene/room-plan.test.ts`.
3. For scene or UI changes, run `npx playwright install chromium` once, then `npm run test:e2e`. Stop any existing preview on port 4173 first.
5. Optional: `npm run fuzz` builds the site, serves `dist/` on a free `127.0.0.1` port and lets [Bombadil](https://github.com/antithesishq/bombadil) click through it for 60 seconds (`npm run fuzz -- 2m` for longer) against the HUD properties in `fuzz/properties.ts`. It is local and on demand, never part of `verify` or CI. It needs Chrome or Chromium (set `CHROME` to override the path), blocks the browser from every non-loopback host, and writes traces to the gitignored `fuzz-out/`.
4. Compare the same view on both revisions. Try `/?debug=1#mode=floor&floor=25&light=dusk` and inspect `window.__tower.getStats()` in the browser console. Check the [budgets](README.md#budgets), keyboard navigation and reduced motion.

## Opening a pull request

Open a PR against `main`. Start with the [Purpose block in AGENTS.md](AGENTS.md#purpose-and-proof-required). Explain the change, how you tested it, the main risk and how to undo it. For a fix, demonstrate that the regression test fails without the fix.

Attach visual comparisons to the PR at 1440×900 and 390×844 with draw calls and triangle counts. Keep captures out of the repository. Remove private details from images and logs. Record any new third-party code in [the notices](THIRD_PARTY_NOTICES.md) and include applicable license text in the distribution.

Contributions are covered by the [MIT license](LICENSE). The maintainer handles merges, production deployment and repository settings.
