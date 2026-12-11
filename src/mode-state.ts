// mode-state.ts — Phase 2 mode state machine + URL hash sync.
// Pure module: no Three.js import. Typed reducer + bidirectional hash codec.
import { ALL_BANDS, expectedBandForLevel, FLOOR_COUNT } from './data/tower-manifest';

export type Mode = 'overview' | 'exploded' | 'floorIsolate';

export interface ViewState {
  mode: Mode;
  /** Band explode amount, 0 (closed) .. 1 (fully separated). */
  explodeT: number;
  /** Selected floor 1..50, or null when no floor is isolated. */
  selectedFloor: number | null;
}

export const INITIAL_STATE: ViewState = {
  mode: 'overview',
  explodeT: 0,
  selectedFloor: null,
};

export type ViewAction =
  | { type: 'EXPLODE_SET'; value: number }
  | { type: 'ENTER_EXPLODED' }
  | { type: 'COLLAPSE' }
  | { type: 'SELECT_FLOOR'; level: number }
  | { type: 'DESELECT_FLOOR' }
  | { type: 'ESC' }
  | { type: 'HASH_RESTORE'; hash: string }
  | { type: 'RESTORE'; state: ViewState };

export const BAND_ORDER: readonly string[] = ALL_BANDS;

export function bandIndexForLevel(level: number): number {
  const idx = ALL_BANDS.indexOf(expectedBandForLevel(level));
  return idx < 0 ? 0 : idx;
}

export function clampLevel(level: number): number {
  if (!Number.isFinite(level)) return 1;
  return Math.min(FLOOR_COUNT, Math.max(1, Math.round(level)));
}

export function clampExplodeT(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(1, Math.max(0, value));
}

/**
 * Typed reducer for the Phase 2 mode flow:
 * overview <-> exploded (explode slider 0..1) <-> floorIsolate (any floor 1..50).
 * Esc / Back returns exactly one mode level.
 */
export function viewReducer(state: ViewState, action: ViewAction): ViewState {
  switch (action.type) {
    case 'EXPLODE_SET': {
      const t = clampExplodeT(action.value);
      if (state.mode === 'floorIsolate') {
        // Collapsing fully while a floor is isolated returns to overview.
        if (t <= 0) return { mode: 'overview', explodeT: 0, selectedFloor: null };
        return { ...state, explodeT: t };
      }
      if (t <= 0) return { mode: 'overview', explodeT: 0, selectedFloor: null };
      return { mode: 'exploded', explodeT: t, selectedFloor: null };
    }
    case 'ENTER_EXPLODED': {
      if (state.mode === 'floorIsolate' && state.selectedFloor !== null) return state;
      const t = state.explodeT > 0 ? state.explodeT : 1;
      return { mode: 'exploded', explodeT: t, selectedFloor: null };
    }
    case 'COLLAPSE':
      return { mode: 'overview', explodeT: 0, selectedFloor: null };
    case 'SELECT_FLOOR': {
      const level = clampLevel(action.level);
      // Entering isolation always fully separates bands so the slide-out reads well,
      // unless the caller already set a partial explode (kept when > 0).
      const t = state.explodeT > 0 ? state.explodeT : 1;
      return { mode: 'floorIsolate', explodeT: t, selectedFloor: level };
    }
    case 'DESELECT_FLOOR': {
      if (state.mode !== 'floorIsolate') return state;
      return { mode: 'exploded', explodeT: state.explodeT > 0 ? state.explodeT : 1, selectedFloor: null };
    }
    case 'ESC': {
      if (state.mode === 'floorIsolate') {
        return {
          mode: 'exploded',
          explodeT: state.explodeT > 0 ? state.explodeT : 1,
          selectedFloor: null,
        };
      }
      if (state.mode === 'exploded') {
        return { mode: 'overview', explodeT: 0, selectedFloor: null };
      }
      return state;
    }
    case 'HASH_RESTORE':
      return parseHash(action.hash);
    case 'RESTORE':
      // Phase 3: callers that already parsed a richer hash (tour=N) hand over the view.
      return { ...action.state };
  }
}

// ---------------------------------------------------------------------------
// URL hash codec. Canonical forms:
//   overview:            "#mode=overview" (empty hash also means overview)
//   exploded:            "#mode=exploded&explode=0.65"
//   floor isolate:       "#mode=floor&floor=23" (optional &explode=0..1)
// Invalid params validate/clamp cleanly: unknown modes fall back to overview,
// out-of-range floors clamp to 1..50, non-numeric explode falls back to a
// sensible default instead of throwing. No router required.
// ---------------------------------------------------------------------------

const HASH_MODE_OVERVIEW = ['overview', 'closed', 'tower'];
const HASH_MODE_EXPLODED = ['exploded', 'explode', 'stack'];
const HASH_MODE_FLOOR = ['floor', 'isolate', 'cutaway', 'level'];

export function parseHash(rawHash: string): ViewState {
  const hash = rawHash.startsWith('#') ? rawHash.slice(1) : rawHash;
  if (hash.trim() === '') return { ...INITIAL_STATE };
  const params = new URLSearchParams(hash);
  const rawMode = (params.get('mode') ?? '').toLowerCase();

  if (HASH_MODE_FLOOR.includes(rawMode)) {
    const rawFloor = params.get('floor') ?? params.get('level');
    const parsed = rawFloor === null ? NaN : Number(rawFloor);
    const level = Number.isFinite(parsed) ? clampLevel(parsed) : 23;
    const rawExplode = params.get('explode') ?? params.get('explodeT');
    const explodeParsed = rawExplode === null ? NaN : Number(rawExplode);
    const explodeT = rawExplode === null ? 1 : Number.isFinite(explodeParsed) ? clampExplodeT(explodeParsed) : 1;
    return { mode: 'floorIsolate', explodeT, selectedFloor: level };
  }

  if (HASH_MODE_EXPLODED.includes(rawMode)) {
    const rawExplode = params.get('explode') ?? params.get('explodeT');
    const parsed = rawExplode === null ? NaN : Number(rawExplode);
    const t = rawExplode === null ? 1 : Number.isFinite(parsed) ? clampExplodeT(parsed) : 1;
    if (t <= 0) return { ...INITIAL_STATE };
    return { mode: 'exploded', explodeT: t, selectedFloor: null };
  }

  if (rawMode === '' && params.has('floor')) {
    const parsed = Number(params.get('floor'));
    const level = Number.isFinite(parsed) ? clampLevel(parsed) : 23;
    return { mode: 'floorIsolate', explodeT: 1, selectedFloor: level };
  }

  if (HASH_MODE_OVERVIEW.includes(rawMode) || rawMode === '') {
    // Bare "#explode=0.5" without a mode still opens the exploded view.
    if (params.has('explode') || params.has('explodeT')) {
      const parsed = Number(params.get('explode') ?? params.get('explodeT'));
      const t = Number.isFinite(parsed) ? clampExplodeT(parsed) : 0;
      if (t > 0) return { mode: 'exploded', explodeT: t, selectedFloor: null };
    }
    return { ...INITIAL_STATE };
  }

  // Unknown mode value: clean fallback to overview (never throw on load).
  return { ...INITIAL_STATE };
}

export function serializeHash(state: ViewState): string {
  switch (state.mode) {
    case 'floorIsolate': {
      const floor = state.selectedFloor ?? 23;
      const t = clampExplodeT(state.explodeT);
      if (t === 1) return `#mode=floor&floor=${clampLevel(floor)}`;
      return `#mode=floor&floor=${clampLevel(floor)}&explode=${round2(t)}`;
    }
    case 'exploded': {
      const t = clampExplodeT(state.explodeT);
      return `#mode=exploded&explode=${round2(t <= 0 ? 1 : t)}`;
    }
    case 'overview':
    default:
      return '#mode=overview';
  }
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
