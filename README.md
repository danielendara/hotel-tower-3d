# hotel-tower-3d

Interactive 3D exploded-view architectural maquette of a **theoretical** 50-floor high-rise hotel. Everything is procedural geometry: no real hotel brands, no copied floor plans, no downloaded textures, fonts or images. Vanilla Three.js plus a plain DOM HUD, shipped as a static Vite site with no backend.

**Live URL:** https://hotel-tower-3d.amplify.app (unlisted)

## Features

- **Tower overview:** closed 50-floor tower (instanced floor plates, facade bays, core, crown) with orbit, pan and zoom inside bounds.
- **Band explode:** a 0–100 % slider separates the 9 bands around a visible core column; band chips (with archetype codes) appear past 30 %.
- **Floor cutaway:** the 50-floor scrubber, or a click on a floor plate, slides that floor sideways out of its band as a furnished cutaway with an info panel (level, archetype, band, storey height, theoretical keys, gross square footage, features).
- **Hero interiors:** Grand Lobby (L1), Meeting & Ballroom (L3), Amenities Deck (L5), Standard Guest Room (L12), Ember XXV Steakhouse (L25), Signature Suite (L47) and Rooftop Lounge (L50), each with room labels and thin leader lines to their rooms.
- **Guided hero tour:** Start / Prev / Next / Exit through the seven hero spaces. It never advances on its own.
- **Day / dusk lighting** with lit window panes at dusk, plus one elevator car in the core that rides to the selected floor.
- **Mobile bottom sheet** (viewport ≤ 767 px): collapsed in Overview, one toggle button, 44×44 px touch targets; camera framing and labels use the sheet's final height so nothing sits under it.
- **WebGL context-loss recovery:** the 3D view pauses, tells you, and rebuilds from the current state when the context returns. If it is not restored within 5 s (or the rebuild fails) a static poster and floor list is shown instead.
- **No WebGL2:** the same static poster plus the full 50-floor list, generated from the manifest.

## Model proportions

The 50 storeys rise 185.4 m to the roof slab. A stepped 7.2 m screen encloses the rooftop plant. The four-storey podium measures 64 × 50 m, the main shaft 46 × 36 m and the upper suites and lounge 40 × 34 m. The exterior, fallback poster and cutaways share these dimensions in `src/scene/footprint.ts`. Standard guest floors have two rows of eight rooms around a 7 × 7 m guest lift bank. Three stair enclosures, a utility chase and two service lifts stack through all 50 cutaways.

The [floor-by-floor feasibility audit](FEASIBILITY.md) explains the pool move, high-rise egress assumptions, operational tradeoffs and outstanding engineering checks.

These dimensions describe a concept model. The core, columns and transfer floors are schematic. The model does not calculate loads, wind response or structural capacity.

The façade approximates a reflected skyline using the viewing angle and elevation. At dusk a second set of panes adds warm light. A soft contact shadow anchors the plinth. Each instance records its floor so the explode animation can move the glazing, fins, planting and rooftop screen together.

## Interior rendering

**Ember XXV** occupies the entire 5.4 m high storey at level 25, 90 m above the street. Hotel guests and city diners can watch the chefs through glass at the counter, book either of two private tables for six or take a curved window booth. Matching host counters frame the centred glass entrance. The piano remains on the east side, opposite a wine gallery with two tasting tables. A window aisle links the six curved booths. The service bank opens on the kitchen side, with prep and wash-up counters flanking an electric cooking island. A dedicated exhaust enclosure rises beside the utility chase to a stack above the crown. Two king rooms at level 26 place bathrooms and storage above the cooking line. Select the steakhouse shortcut, visit tour stop 5 or open `#mode=floor&floor=25&light=dusk`. The hotel has 31 standard guest floors, five club floors and five suite floors (586 keys).

Guest room layouts repeat by bay. Levels 7–24 combine kings and twins. Levels 26–38 give wider bays to rooms with two queens. Club floors 40–44 combine kings and double queens with library seating. The even-numbered standard floors and every club floor have four connecting pairs each. Look near the window seats for the bronze-framed openings with green doors. Levels 6 and 39 remain mechanical. See the [room schedule and examples](FEASIBILITY.md#room-mix-and-connecting-pairs).

Selecting a floor loads the furnishing module once. The floor slab, lift core and tour landmarks are available while it loads. Each floor reuses the same instance buffers for furniture, planting, brass accents, lamps, water and contact shadows. The program distinguishes 16 standard rooms, 12 club rooms and six suites per respective floor. Public levels have their own layouts, including a 15 m garden pool on level 1, a dry wellness deck on level 5 and the rooftop bar on level 50.

The lift core bears an illuminated floor number. The model includes check-in kiosks in the lobby, conference displays on the meeting floors, equipment monitoring panels on the plant floors and media walls in the rooms. These are visual details. They show static graphics and collect no data.

Procedural shaders draw limestone joints, teak decking, pool mosaics and screen graphics. Each floor finish uses one plane. Soft contact shadows, rounded upholstery and glass rails share batches across floors. The model uses no image assets or idle animation loop.

## Controls

| Input | Action |
|---|---|
| Drag / one-finger drag | Orbit |
| Scroll / pinch | Zoom |
| Right-drag / two-finger drag | Pan |
| Click a floor plate | Isolate that floor |
| `←` `→` `↑` `↓` (canvas focused) | Orbit |
| `+` / `-` (canvas focused) | Zoom in / out |
| `Esc` | Exit the tour if active, then step back one mode (floor → exploded → overview) |
| Floor scrubber focused: `←` `→` / `↑` `↓` | Step floors 1–50 |
| Band explode slider focused: arrow keys | Change the explode amount |
| `Tab` / `Shift+Tab`, `Enter` / `Space` | Reach and operate every HUD control |

Every 3D action also has a DOM control in the HUD: Overview / Exploded buttons, explode slider, floor scrubber, Zoom in / Zoom out / Reset view, four orbit buttons, Start / Prev / Next / Exit for the tour, the dusk toggle and (on mobile) the sheet toggle. Every control shows a focus ring when reached by keyboard.

### Accessibility

- One `aria-live="polite"` status region announces floor selection, mode changes, tour stops, lighting changes and WebGL context loss / recovery.
- Colour is never the only archetype cue: every band swatch and chip carries a text code (LB, MT, AM, GR, CL, MX, SU, RF) and a name.
- `prefers-reduced-motion`: camera, explode and slide transitions jump to their end state, the sheet does not animate, orbit damping is off, and nothing renders while idle.
- HUD text meets WCAG AA contrast (4.5:1), checked by the end-to-end suite.

### URL state and query parameters

- Hash: `#mode=overview`, `#mode=exploded&explode=0.65`, `#mode=floor&floor=23` (optional `&explode=0..1`), plus `&light=dusk` and `&tour=1..7`. Invalid values clamp or fall back; they never throw.
- `?nowebgl=1` forces the static fallback view.
- `?debug=1` exposes read-only test hooks on `window.__tower` (used by the Playwright suite). Together with `?debug=1`, `glTimeout=<ms>` (50–60000) shortens the context-restore timeout so tests can reach the fallback quickly; without `?debug` the timeout is always 5 s.

## Local development

```bash
npm ci
npm run dev           # Vite dev server (default port 5173)
npm run build         # typecheck + production build into dist/
npm run preview       # serve dist/ (Playwright uses http://127.0.0.1:4173)
npm run typecheck
npm run lint          # ESLint + scripts/lint.mjs (CSP / no inline code / amplify.jsonc shape)
npm test              # Vitest unit tests
npm run check:bundle  # gzip budgets against dist/ (run after build)
npm run verify        # typecheck + lint + unit tests + build + bundle budgets
npx playwright install chromium   # once
npm run test:e2e      # Playwright, desktop 1440x900 + mobile 390x844 (SwiftShader WebGL)
```

## Architecture

- Vite + strict TypeScript + vanilla Three.js. Render on demand: a frame is drawn only on interaction, resize or a running transition, so an idle page renders nothing.
- `src/data/`: floor program and hero levels (`tower-manifest.ts`), archetype names / codes / features (`archetype-info.ts`), hero interior specs (`hero-interiors.ts`).
- `src/scene/`: `buildTower` (instanced exterior), `explode` (band layout and rig), `cutaway` and `heroInterior` (the isolated floor and tour landmarks), `interiorPlan` and `furnishings` (floor layouts and reusable instance batches), `elevator`, `materials`, `createRenderer` (renderer, lights, DPR cap, GPU release and rebuild), `createCamera` / `fitCamera` / `boundsInView` (framing), `labelLayout` and `leader` (pure label placement and leader lines), `contextLoss` (context-loss state machine and controller).
- `src/ui/`: keyboard navigation, `announce` (live-region text), `sheet` (bottom-sheet geometry), `fallback` (static view).
- Pure, unit-tested state: `mode-state.ts` (view reducer and hash codec), `scene-state.ts` (lighting and tour hash), `tour.ts` (tour reducer).
- `src/main.ts` wires state, scene and the DOM HUD together; `index.html` and `src/styles.css` hold the markup and styles.
- Static hosting through AWS Amplify (`amplify.jsonc`); production auto-deploys to https://hotel-tower-3d.amplify.app on every push to main; other branches build to the preview environment.

## Security and privacy

- Strict `<meta>` Content-Security-Policy: `default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'`. No inline scripts or styles, no `unsafe-inline` / `unsafe-eval`.
- No cookies, analytics or third-party requests; every request is same-origin.

## Budgets

| Budget | Desktop | Mobile |
|---|---|---|
| JS gzip | < 300 KB | same |
| All assets gzip | < 2.0 MB | same |
| Draw calls, closed / exploded | < 40 / < 80 | < 30 / < 60 |
| Triangles | < 250k | < 120k |
| Device pixel ratio cap | 2 | 1.5 (coarse pointer or viewport < 768 px) |

`npm run check:bundle` fails (and so does CI) when a size budget is exceeded; the Playwright suite asserts the draw-call, triangle and pixel-ratio budgets.

## License

MIT, see `LICENSE`. Third-party notices: `THIRD_PARTY_NOTICES.md`.
