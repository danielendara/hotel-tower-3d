// tour.test.ts — Phase 3 hero tour state machine.
import { describe, expect, it } from 'vitest';
import { HERO_INTERIORS, HERO_STOP_COUNT } from './data/hero-interiors';
import { canNext, canPrev, clampStop, currentStop, TOUR_INITIAL, tourReducer, tourStatusText, type TourState } from './tour';

describe('tourReducer', () => {
  it('starts inactive and ignores NEXT/PREV until started', () => {
    expect(TOUR_INITIAL).toEqual({ active: false, index: 0 });
    expect(tourReducer(TOUR_INITIAL, { type: 'NEXT' })).toBe(TOUR_INITIAL);
    expect(tourReducer(TOUR_INITIAL, { type: 'PREV' })).toBe(TOUR_INITIAL);
    expect(tourReducer(TOUR_INITIAL, { type: 'EXIT' })).toBe(TOUR_INITIAL);
  });

  it('START enters stop 0 and is idempotent', () => {
    const s = tourReducer(TOUR_INITIAL, { type: 'START' });
    expect(s).toEqual({ active: true, index: 0 });
    expect(tourReducer(s, { type: 'START' })).toBe(s);
  });

  it('NEXT visits all 7 stops in order, then clamps at the last (no wraparound)', () => {
    let s = tourReducer(TOUR_INITIAL, { type: 'START' });
    const visited = [s.index];
    for (let i = 0; i < HERO_STOP_COUNT - 1; i += 1) {
      s = tourReducer(s, { type: 'NEXT' });
      visited.push(s.index);
    }
    expect(visited).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(canNext(s)).toBe(false);
    expect(tourReducer(s, { type: 'NEXT' })).toBe(s);
    expect(s.index).toBe(6);
  });

  it('PREV clamps at the first stop (no wraparound)', () => {
    const s = tourReducer(TOUR_INITIAL, { type: 'START' });
    expect(canPrev(s)).toBe(false);
    expect(tourReducer(s, { type: 'PREV' })).toBe(s);
    const s2 = tourReducer(s, { type: 'NEXT' });
    expect(tourReducer(s2, { type: 'PREV' })).toEqual({ active: true, index: 0 });
  });

  it('EXIT resets from any stop', () => {
    const mid: TourState = { active: true, index: 3 };
    expect(tourReducer(mid, { type: 'EXIT' })).toEqual(TOUR_INITIAL);
  });

  it('GOTO clamps out-of-range and non-finite indices', () => {
    expect(tourReducer(TOUR_INITIAL, { type: 'GOTO', index: 99 })).toEqual({ active: true, index: 6 });
    expect(tourReducer(TOUR_INITIAL, { type: 'GOTO', index: -4 })).toEqual({ active: true, index: 0 });
    expect(clampStop(Number.NaN)).toBe(0);
  });

  it('exposes the current stop and a status line naming it', () => {
    expect(currentStop(TOUR_INITIAL)).toBeNull();
    const s: TourState = { active: true, index: 4 };
    expect(currentStop(s)).toBe(HERO_INTERIORS[4]);
    expect(tourStatusText(s)).toContain('Stop 5 of 7');
    expect(tourStatusText(s)).toContain('Ember XXV Steakhouse');
  });
});
