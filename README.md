# hotel-tower-3d

Interactive 3D exploded-view architectural maquette of a theoretical 50-floor
hotel tower. Vanilla Three.js + plain DOM HUD, static Vite site, no backend.

Live URL: TBD (`<app>.amplify.app`, unlisted)

## Local development

```bash
npm ci
npm run dev        # Vite dev server
npm run verify     # typecheck + lint + unit tests + build + bundle budgets
npm run test:e2e   # Playwright suite (headless Chromium, SwiftShader WebGL)
```

## Controls

- Drag to orbit, scroll or pinch to zoom, click a floor plate to isolate it.
- **Band explode** slider (0–100%) separates the 9 bands; labels appear past 30%.
- **Floor** scrubber (1–50) slides any floor sideways into a cutaway shell with
  an `aria-live` info panel (level, archetype, band, theoretical keys, features).
- Arrow keys step floors on the scrubber or orbit on a focused canvas;
  `+`/`-` zoom; `Esc` steps back exactly one mode.
- Shareable URL hash state: `#mode=overview`, `#mode=exploded&explode=1`,
  `#mode=floor&floor=23`.

## Architecture

- `src/tower-manifest.ts` — locked program: 50 floors, 8 archetypes, 9 bands.
- `src/mode-state.ts` — pure mode state machine + hash codec (no Three.js import).
- `src/tower-scene.ts` — instanced tower, core column, single-floor cutaway shell.
- `src/app.ts` — reducer wiring, eased transitions, render-on-demand loop, HUD.

## Budgets (spec 3.3)

JS gzip < 300 KB, dist total < 2.0 MB (`npm run check:bundle`).
Draw calls closed < 40 / exploded < 80 desktop; triangles < 250k desktop.
