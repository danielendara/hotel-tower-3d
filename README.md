# Hotel Tower 3D

[![Stylized bronze and jade elevation of a 50-storey hotel with 586 rooms, a garden pool, a mid-tower steakhouse and a sky lounge](docs/tower.svg)](https://hotel-tower-3d.amplify.app/)

**[Explore the hotel](https://hotel-tower-3d.amplify.app/) · [Start the guided tour](https://hotel-tower-3d.amplify.app/#mode=floor&floor=1&tour=1) · [Run locally](#local-development) · [Contribute](CONTRIBUTING.md)**

Pull apart a fictional Art Deco hotel, slide out any of its 50 floors and look inside. The browser builds everything from the bronze façade to the cutlery with Three.js and TypeScript. The scene uses no downloaded models, textures or fonts.

### Three ways to explore

| View | What to look for |
| --- | --- |
| [Separate the tower](https://hotel-tower-3d.amplify.app/#mode=exploded&explode=0.8) | Drag the band slider to see where the podium gives way to guest rooms and where the suites step back. |
| [Visit Ember XXV at dusk](https://hotel-tower-3d.amplify.app/#mode=floor&floor=25&light=dusk) | Follow the copper kitchen hood toward the service core. Go up one floor to see how two guest rooms adapt to the kitchen below. |
| [Head to the roof](https://hotel-tower-3d.amplify.app/#mode=floor&floor=50&light=dusk) | Orbit around the angled bar, the two fire pits and the seats facing the skyline. |

The interactive scene needs WebGL2. The [static view](https://hotel-tower-3d.amplify.app/?nowebgl=1) includes a tower illustration and all 50 floor descriptions.

## How the hotel evolved

Daniel Endara designed the hotel and built it with help from AI coding assistants. The design grew through repeated walkthroughs. Moving the pool to ground level freed the wellness floor for a larger gym. Widening the tower created room for service lifts, stairs and more varied guest rooms. Putting a restaurant halfway up raised a different question. What happens to the bedrooms above its kitchen?

The [design audit](FEASIBILITY.md) records those decisions and the engineering questions still open. The [release notes](CHANGELOG.md) summarize the first public release candidate.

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

Use npm and a current Node.js 22 release to match [CI](.github/workflows/ci.yml). No cloud account, API keys or environment file are needed.

```bash
git clone https://github.com/danielendara/hotel-tower-3d.git
cd hotel-tower-3d
npm ci
npm run dev
```

Open the URL printed by Vite, usually [localhost:5173](http://localhost:5173/). Select **Exploded**, then click a plate or use the floor slider. For a small first edit, change the room mix in [room-plan.ts](src/data/room-plan.ts) and inspect floors 12 and 26.

| Command | Purpose |
| --- | --- |
| `npm run verify` | Run type checks, lint, unit tests, the production build, gzip budgets and license checks |
| `npm run build` | Build the static site and both license notices into `dist/` |
| `npm run preview` | [Preview the production build](https://vite.dev/guide/static-deploy.html) locally |
| `npx playwright install chromium` | Install the test browser once |
| `npm run test:e2e` | Exercise desktop and mobile views with [Playwright](https://playwright.dev/docs/running-tests) |
| `npm run fuzz` | Optional, local only: fuzz the HUD with [Bombadil](https://github.com/antithesishq/bombadil) for 60 seconds (`npm run fuzz -- 90s` to change it). Needs Chrome or Chromium; set `CHROME` to its path if it is not found. Not part of `verify` or CI |

Stop any existing preview on port 4173 before running browser tests. See [Contributing](CONTRIBUTING.md) for focused checks and review guidance.

## Hosting your own copy

Serve the contents of `dist/` at the root of a static site. The floor, lighting and tour state live in the URL fragment, so deep links all request the same HTML page.

For AWS Amplify Hosting, use your own fork and follow the [GitHub connection guide](https://docs.aws.amazon.com/amplify/hosting/userguide/setting-up-GitHub-access.html). Select your deployment branch and confirm the settings in [amplify.jsonc](amplify.jsonc).

| Setting | Value |
| --- | --- |
| Project root | Repository root |
| Install | `npm ci` |
| Build | `npm run build` |
| Output directory | `dist` |

After deployment, open `/#mode=floor&floor=25&light=dusk` on your host and refresh it. Check that the restaurant loads and that `/THREE-LICENSE.txt` is served as text. This repository uses Amplify for production on `main` and branch previews. A fork has its own hosting configuration.

## Architecture

- Vite + strict TypeScript + vanilla Three.js. Render on demand: a frame is drawn only on interaction, resize or a running transition, so an idle page renders nothing.
- `src/data/`: floor program and hero levels (`tower-manifest.ts`), archetype names / codes / features (`archetype-info.ts`), hero interior specs (`hero-interiors.ts`).
- `src/scene/`: `buildTower` (instanced exterior), `explode` (band layout and rig), `cutaway` and `heroInterior` (the isolated floor and tour landmarks), `interiorPlan` and `furnishings` (floor layouts and reusable instance batches), `elevator`, `materials`, `createRenderer` (renderer, lights, DPR cap, GPU release and rebuild), `createCamera` / `fitCamera` / `boundsInView` (framing), `labelLayout` and `leader` (pure label placement and leader lines), `contextLoss` (context-loss state machine and controller).
- `src/ui/`: keyboard navigation, `announce` (live-region text), `sheet` (bottom-sheet geometry), `fallback` (static view).
- Pure, unit-tested state: `mode-state.ts` (view reducer and hash codec), `scene-state.ts` (lighting and tour hash), `tour.ts` (tour reducer).
- `src/main.ts` wires state, scene and the DOM HUD together; `index.html` and `src/styles.css` hold the markup and styles.

## Security and privacy

See [Security](SECURITY.md) for private reporting guidance.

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

[MIT](LICENSE) © 2026 Daniel Endara. See [third-party notices](THIRD_PARTY_NOTICES.md) for Three.js attribution.
