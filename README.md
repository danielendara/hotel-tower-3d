# hotel-tower-3d

Interactive 3D architectural maquette of a **theoretical** 50-floor high-rise hotel. Procedural geometry only; no real hotel brands or copied floor plans.

**Live URL:** pending

## Local development

```bash
npm ci
npm run dev
```

Open the URL Vite prints (default port 5173).

## Controls

- **Mouse / touch:** orbit, pan, and zoom around the closed tower (OrbitControls).
- **Keyboard** (when the canvas is focused): arrow keys to orbit, `+` / `-` to zoom.
- **No WebGL2:** a static SVG silhouette poster and a full 50-floor list generated from the manifest.

## Architecture (summary)

- Vite + strict TypeScript + vanilla Three.js
- Floor program and hero levels live in `src/data/tower-manifest.ts`
- Static hosting via AWS Amplify Gen 3 (`amplify.jsonc`); production deploy is manual

Phases 2–4 (explode, floor selection, hero interiors, day/dusk) are not in this repo yet.