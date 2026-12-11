# hotel-tower-3d

Interactive 3D exploded-view architectural maquette of a **theoretical** 50-floor high-rise hotel. Procedural geometry only; no real hotel brands or copied floor plans. Vanilla Three.js + plain DOM HUD, static Vite site, no backend.

**Live URL:** pending (`<app>.amplify.app`, unlisted)

## Local development

```bash
npm ci
npm run dev        # Vite dev server (default port 5173)
npm run verify     # typecheck + lint + unit tests + build + bundle budgets
npm run test:e2e   # Playwright suite (headless Chromium, SwiftShader WebGL)
```

## Controls

- **Mouse / touch:** orbit, pan, and zoom around the tower (OrbitControls); click a floor plate to isolate it.
- **Keyboard** (when the canvas is focused): arrow keys to orbit, `+` / `-` to zoom. Arrow keys step floors on the scrubber; `Esc` steps back one mode.
- **Band explode** slider (0–100%) separates the 9 bands around a visible core column; labels appear past 30%.
- **Floor** scrubber (1–50) slides any floor sideways into a cutaway shell with an `aria-live` info panel (level, archetype, band, theoretical keys, features).
- Shareable URL hash state: `#mode=overview`, `#mode=exploded&explode=1`, `#mode=floor&floor=23`.
- **No WebGL2:** a static SVG silhouette poster and a full 50-floor list generated from the manifest.

## Architecture (summary)

- Vite + strict TypeScript + vanilla Three.js
- Floor program and hero levels live in `src/data/tower-manifest.ts`; per-archetype presentation data in `src/data/archetype-info.ts`
- Phase 1 closed-tower exterior: `src/scene/buildTower.ts` (`InstancedMesh` parts), camera/renderer/fit helpers in `src/scene/`
- Phase 2 interaction: pure mode state machine + hash codec in `src/mode-state.ts`, band explode rig in `src/scene/explode.ts`, single-floor cutaway shell in `src/scene/cutaway.ts`, all wired in `src/main.ts`
- Static hosting via AWS Amplify Gen 3 (`amplify.jsonc`); production deploy is manual

Phases 3–4 (hero interiors, guided tour, day/dusk) are not in this repo yet.

## Budgets (spec 3.3)

JS gzip < 300 KB, dist total gzip < 2.0 MB (`npm run check:bundle`).
Draw calls closed < 40 / exploded < 80 desktop; triangles < 250k desktop.
