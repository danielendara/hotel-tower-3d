// scene-state.ts — Phase 3 URL hash codec layered over the Phase 2 mode codec.
// Adds `light=dusk` and `tour=N` (1-based stop). The Phase 2 view hash stays
// the source of truth for mode/explode/floor; unknown or malformed Phase 3
// params degrade to day lighting / no tour and never throw.
import { HERO_INTERIORS, HERO_STOP_COUNT } from './data/hero-interiors';
import { parseHash, serializeHash, type ViewState } from './mode-state';

export type Lighting = 'day' | 'dusk';

export interface SceneState {
  view: ViewState;
  lighting: Lighting;
  /** Active tour stop (0-based) or null. */
  tourStop: number | null;
}

function parseTourStop(raw: string | null): number | null {
  if (raw === null || !/^\d+$/.test(raw.trim())) return null;
  const n = Number(raw.trim());
  return n >= 1 && n <= HERO_STOP_COUNT ? n - 1 : null;
}

export function parseSceneHash(rawHash: string): SceneState {
  const hash = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
  const params = new URLSearchParams(hash);
  const lighting: Lighting = (params.get('light') ?? '').toLowerCase() === 'dusk' ? 'dusk' : 'day';
  let view = parseHash(rawHash);
  let tourStop = parseTourStop(params.get('tour'));
  // Shared links made before the dining stop paired stops 5 and 6 with L47 and L50.
  if (view.mode === 'floorIsolate' && tourStop !== null &&
      ((tourStop === 4 && view.selectedFloor === 47) || (tourStop === 5 && view.selectedFloor === 50))) {
    tourStop++;
  }
  if (tourStop !== null) {
    const stop = HERO_INTERIORS[tourStop];
    if (stop) view = { mode: 'floorIsolate', explodeT: 1, selectedFloor: stop.level };
  }
  return { view, lighting, tourStop };
}

export function serializeSceneHash(scene: SceneState): string {
  let hash = serializeHash(scene.view);
  const stop = scene.tourStop === null ? undefined : HERO_INTERIORS[scene.tourStop];
  if (
    stop &&
    scene.view.mode === 'floorIsolate' &&
    scene.view.selectedFloor === stop.level &&
    scene.view.explodeT === 1
  ) {
    hash += `&tour=${(scene.tourStop ?? 0) + 1}`;
  }
  if (scene.lighting === 'dusk') hash += '&light=dusk';
  return hash;
}

export function toggleLighting(l: Lighting): Lighting {
  return l === 'day' ? 'dusk' : 'day';
}
