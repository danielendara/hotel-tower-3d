// mode-state.test.ts — Vitest unit tests for the Phase 2 mode state machine
// and URL hash codec (spec 3.5, Phase 2 scope items 1).
import { describe, expect, it } from 'vitest';
import {
  INITIAL_STATE,
  clampExplodeT,
  clampLevel,
  parseHash,
  serializeHash,
  viewReducer,
  type ViewState,
} from './mode-state';

describe('viewReducer transitions', () => {
  it('starts in overview with explodeT 0 and no selection', () => {
    expect(INITIAL_STATE).toEqual({ mode: 'overview', explodeT: 0, selectedFloor: null });
  });

  it('EXPLODE_SET 0 stays/collapses to overview', () => {
    const next = viewReducer(INITIAL_STATE, { type: 'EXPLODE_SET', value: 0 });
    expect(next).toEqual({ mode: 'overview', explodeT: 0, selectedFloor: null });
  });

  it('EXPLODE_SET 0..1 enters exploded and clamps out-of-range input', () => {
    expect(viewReducer(INITIAL_STATE, { type: 'EXPLODE_SET', value: 0.65 })).toEqual({
      mode: 'exploded',
      explodeT: 0.65,
      selectedFloor: null,
    });
    expect(viewReducer(INITIAL_STATE, { type: 'EXPLODE_SET', value: 4 })).toEqual({
      mode: 'exploded',
      explodeT: 1,
      selectedFloor: null,
    });
    expect(viewReducer(INITIAL_STATE, { type: 'EXPLODE_SET', value: -2 })).toEqual({
      mode: 'overview',
      explodeT: 0,
      selectedFloor: null,
    });
    expect(viewReducer(INITIAL_STATE, { type: 'EXPLODE_SET', value: NaN })).toEqual({
      mode: 'overview',
      explodeT: 0,
      selectedFloor: null,
    });
  });

  it('ENTER_EXPLODED defaults a closed tower to fully exploded', () => {
    expect(viewReducer(INITIAL_STATE, { type: 'ENTER_EXPLODED' })).toEqual({
      mode: 'exploded',
      explodeT: 1,
      selectedFloor: null,
    });
  });

  it('SELECT_FLOOR isolates any floor 1..50 and clamps the edges', () => {
    const mid = viewReducer(
      { mode: 'exploded', explodeT: 1, selectedFloor: null },
      { type: 'SELECT_FLOOR', level: 23 },
    );
    expect(mid).toEqual({ mode: 'floorIsolate', explodeT: 1, selectedFloor: 23 });

    // Direct selection from overview still separates the bands.
    const fromOverview = viewReducer(INITIAL_STATE, { type: 'SELECT_FLOOR', level: 7 });
    expect(fromOverview.mode).toBe('floorIsolate');
    expect(fromOverview.selectedFloor).toBe(7);
    expect(fromOverview.explodeT).toBeGreaterThan(0);

    expect(viewReducer(INITIAL_STATE, { type: 'SELECT_FLOOR', level: 0 }).selectedFloor).toBe(1);
    expect(viewReducer(INITIAL_STATE, { type: 'SELECT_FLOOR', level: 99 }).selectedFloor).toBe(50);
    expect(viewReducer(INITIAL_STATE, { type: 'SELECT_FLOOR', level: 23.6 }).selectedFloor).toBe(24);
  });

  it('EXPLODE_SET 0 while a floor is isolated collapses to overview', () => {
    const next = viewReducer(
      { mode: 'floorIsolate', explodeT: 1, selectedFloor: 23 },
      { type: 'EXPLODE_SET', value: 0 },
    );
    expect(next).toEqual({ mode: 'overview', explodeT: 0, selectedFloor: null });
  });

  it('EXPLODE_SET keeps a partial explodeT when selecting a floor', () => {
    const next = viewReducer(
      { mode: 'exploded', explodeT: 0.5, selectedFloor: null },
      { type: 'SELECT_FLOOR', level: 12 },
    );
    expect(next).toEqual({ mode: 'floorIsolate', explodeT: 0.5, selectedFloor: 12 });
  });

  it('ESC steps back exactly one mode level', () => {
    const isolated: ViewState = { mode: 'floorIsolate', explodeT: 1, selectedFloor: 23 };
    const backToStack = viewReducer(isolated, { type: 'ESC' });
    expect(backToStack).toEqual({ mode: 'exploded', explodeT: 1, selectedFloor: null });

    const backToOverview = viewReducer(backToStack, { type: 'ESC' });
    expect(backToOverview).toEqual({ mode: 'overview', explodeT: 0, selectedFloor: null });

    // Esc in overview is a no-op (same state returned).
    expect(viewReducer(backToOverview, { type: 'ESC' })).toBe(backToOverview);
  });

  it('DESELECT_FLOOR returns to exploded and keeps explodeT', () => {
    const next = viewReducer(
      { mode: 'floorIsolate', explodeT: 0.8, selectedFloor: 47 },
      { type: 'DESELECT_FLOOR' },
    );
    expect(next).toEqual({ mode: 'exploded', explodeT: 0.8, selectedFloor: null });
  });

  it('COLLAPSE always returns to a clean overview', () => {
    const next = viewReducer(
      { mode: 'floorIsolate', explodeT: 0.7, selectedFloor: 5 },
      { type: 'COLLAPSE' },
    );
    expect(next).toEqual({ mode: 'overview', explodeT: 0, selectedFloor: null });
  });

  it('HASH_RESTORE delegates to parseHash without throwing', () => {
    const next = viewReducer(INITIAL_STATE, { type: 'HASH_RESTORE', hash: '#mode=floor&floor=23' });
    expect(next).toEqual({ mode: 'floorIsolate', explodeT: 1, selectedFloor: 23 });
  });

  it('clamp helpers handle non-finite input', () => {
    expect(clampLevel(NaN)).toBe(1);
    expect(clampLevel(Infinity)).toBe(1);
    expect(clampExplodeT(NaN)).toBe(0);
    expect(clampExplodeT(Infinity)).toBe(0);
  });
});

describe('hash parse', () => {
  it('parses the canonical exploded and floor hashes', () => {
    expect(parseHash('#mode=exploded&explode=1')).toEqual({
      mode: 'exploded',
      explodeT: 1,
      selectedFloor: null,
    });
    expect(parseHash('#mode=floor&floor=23')).toEqual({
      mode: 'floorIsolate',
      explodeT: 1,
      selectedFloor: 23,
    });
  });

  it('treats empty hash as overview', () => {
    expect(parseHash('')).toEqual({ mode: 'overview', explodeT: 0, selectedFloor: null });
    expect(parseHash('#')).toEqual({ mode: 'overview', explodeT: 0, selectedFloor: null });
  });

  it('clamps invalid hash params cleanly instead of throwing', () => {
    expect(parseHash('#mode=floor&floor=999')).toEqual({
      mode: 'floorIsolate',
      explodeT: 1,
      selectedFloor: 50,
    });
    expect(parseHash('#mode=floor&floor=-3')).toEqual({
      mode: 'floorIsolate',
      explodeT: 1,
      selectedFloor: 1,
    });
    expect(parseHash('#mode=floor&floor=abc').selectedFloor).toBe(23);
    expect(parseHash('#mode=exploded&explode=7')).toEqual({
      mode: 'exploded',
      explodeT: 1,
      selectedFloor: null,
    });
    expect(parseHash('#mode=exploded&explode=nope').explodeT).toBe(1);
    expect(parseHash('#mode=nonsense')).toEqual({
      mode: 'overview',
      explodeT: 0,
      selectedFloor: null,
    });
  });

  it('accepts legacy aliases without a router', () => {
    expect(parseHash('#mode=explode').mode).toBe('exploded');
    expect(parseHash('#mode=level&floor=12').mode).toBe('floorIsolate');
    expect(parseHash('#explode=0.5').mode).toBe('exploded');
  });
});

describe('hash serialize + round-trips', () => {
  it('serializes each mode to its canonical hash', () => {
    expect(serializeHash({ mode: 'overview', explodeT: 0, selectedFloor: null })).toBe('#mode=overview');
    expect(serializeHash({ mode: 'exploded', explodeT: 1, selectedFloor: null })).toBe(
      '#mode=exploded&explode=1',
    );
    expect(serializeHash({ mode: 'floorIsolate', explodeT: 1, selectedFloor: 23 })).toBe(
      '#mode=floor&floor=23',
    );
  });

  it('round-trips every mode through parse(serialize(state))', () => {
    const states: ViewState[] = [
      { mode: 'overview', explodeT: 0, selectedFloor: null },
      { mode: 'exploded', explodeT: 0.35, selectedFloor: null },
      { mode: 'exploded', explodeT: 1, selectedFloor: null },
      { mode: 'floorIsolate', explodeT: 1, selectedFloor: 1 },
      { mode: 'floorIsolate', explodeT: 1, selectedFloor: 23 },
      { mode: 'floorIsolate', explodeT: 0.6, selectedFloor: 50 },
    ];
    for (const state of states) {
      expect(parseHash(serializeHash(state))).toEqual(state);
    }
  });

  it('round-trips all 50 floors', () => {
    for (let level = 1; level <= 50; level += 1) {
      const state: ViewState = { mode: 'floorIsolate', explodeT: 1, selectedFloor: level };
      expect(parseHash(serializeHash(state))).toEqual(state);
    }
  });
});
