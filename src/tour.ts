// tour.ts — Phase 3 Guided Hero Tour state machine (pure, no DOM / Three.js).
// Seven stops in HERO_INTERIORS order. The tour never auto-advances: every step
// is a user action, so prefers-reduced-motion needs no special casing here.
import { HERO_INTERIORS, HERO_STOP_COUNT, type HeroInteriorSpec } from './data/hero-interiors';

export interface TourState {
  active: boolean;
  /** Current stop 0..HERO_STOP_COUNT-1 (0 while inactive). */
  index: number;
}

export const TOUR_INITIAL: TourState = { active: false, index: 0 };

export type TourAction =
  | { type: 'START' }
  | { type: 'NEXT' }
  | { type: 'PREV' }
  | { type: 'EXIT' }
  | { type: 'GOTO'; index: number };

export function clampStop(index: number): number {
  if (!Number.isFinite(index)) return 0;
  return Math.min(HERO_STOP_COUNT - 1, Math.max(0, Math.round(index)));
}

/** Returns the same reference when the action changes nothing. */
export function tourReducer(state: TourState, action: TourAction): TourState {
  switch (action.type) {
    case 'START':
      return state.active ? state : { active: true, index: 0 };
    case 'NEXT':
      if (!state.active || state.index >= HERO_STOP_COUNT - 1) return state;
      return { active: true, index: state.index + 1 };
    case 'PREV':
      if (!state.active || state.index <= 0) return state;
      return { active: true, index: state.index - 1 };
    case 'GOTO': {
      const index = clampStop(action.index);
      return state.active && state.index === index ? state : { active: true, index };
    }
    case 'EXIT':
      return state.active ? TOUR_INITIAL : state;
  }
}

export function canNext(state: TourState): boolean {
  return state.active && state.index < HERO_STOP_COUNT - 1;
}

export function canPrev(state: TourState): boolean {
  return state.active && state.index > 0;
}

export function currentStop(state: TourState): HeroInteriorSpec | null {
  return state.active ? (HERO_INTERIORS[state.index] ?? null) : null;
}

export function tourStatusText(state: TourState): string {
  const stop = currentStop(state);
  if (!stop) return `Guided tour of ${HERO_STOP_COUNT} hero spaces. Press Start.`;
  return `Stop ${state.index + 1} of ${HERO_STOP_COUNT}: ${stop.name} (Level ${stop.level}). ${stop.blurb}`;
}
