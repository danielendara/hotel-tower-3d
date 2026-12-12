// scene-state.test.ts — Phase 3 hash codec (tour + dusk) and dusk toggle state.
import { describe, expect, it } from 'vitest';
import { HERO_INTERIORS } from './data/hero-interiors';
import { parseSceneHash, serializeSceneHash, toggleLighting, type SceneState } from './scene-state';
import { INITIAL_STATE } from './mode-state';

const roundTrip = (s: SceneState): SceneState => parseSceneHash(serializeSceneHash(s));

describe('scene hash codec', () => {
  it('empty hash is overview, day, no tour', () => {
    expect(parseSceneHash('')).toEqual({ view: INITIAL_STATE, lighting: 'day', tourStop: null });
    expect(serializeSceneHash(parseSceneHash(''))).toBe('#mode=overview');
  });

  it('round-trips every tour stop with day and dusk lighting', () => {
    HERO_INTERIORS.forEach((stop, i) => {
      for (const lighting of ['day', 'dusk'] as const) {
        const scene: SceneState = {
          view: { mode: 'floorIsolate', explodeT: 1, selectedFloor: stop.level },
          lighting,
          tourStop: i,
        };
        const hash = serializeSceneHash(scene);
        expect(hash).toContain(`tour=${i + 1}`);
        expect(roundTrip(scene)).toEqual(scene);
        expect(serializeSceneHash(roundTrip(scene))).toBe(hash);
      }
    });
  });

  it('round-trips dusk on overview and exploded views', () => {
    const overview: SceneState = { view: INITIAL_STATE, lighting: 'dusk', tourStop: null };
    expect(serializeSceneHash(overview)).toBe('#mode=overview&light=dusk');
    expect(roundTrip(overview)).toEqual(overview);
    const exploded: SceneState = { view: { mode: 'exploded', explodeT: 0.5, selectedFloor: null }, lighting: 'dusk', tourStop: null };
    expect(roundTrip(exploded)).toEqual(exploded);
  });

  it('keeps previously shared suite and rooftop links on their original floors', () => {
    expect(parseSceneHash('#mode=floor&floor=47&tour=5').tourStop).toBe(5);
    expect(parseSceneHash('#mode=floor&floor=50&tour=6').tourStop).toBe(6);
  });

  it('a bare tour=N restores the matching hero floor', () => {
    const s = parseSceneHash('#tour=7');
    expect(s.tourStop).toBe(6);
    expect(s.view).toEqual({ mode: 'floorIsolate', explodeT: 1, selectedFloor: 50 });
  });

  it('malformed tour values never throw and leave the tour off', () => {
    for (const bad of ['tour=abc', 'tour=0', 'tour=8', 'tour=-1', 'tour=2.5', 'tour=', 'tour=%00', 'tour=1e1', 'tour=NaN']) {
      const s = parseSceneHash(`#mode=exploded&${bad}`);
      expect(s.tourStop).toBeNull();
      expect(s.view.mode).toBe('exploded');
    }
  });

  it('malformed light values fall back to day; hostile hashes do not throw', () => {
    expect(parseSceneHash('#light=midnight').lighting).toBe('day');
    expect(parseSceneHash('#light=').lighting).toBe('day');
    expect(parseSceneHash('#light=DUSK').lighting).toBe('dusk');
    for (const junk of ['#%%%', '#=&=&&', '#mode=floor&floor=NaN&tour=3&light=dusk&tour=9', 'garbage', '#' + 'a=b&'.repeat(500)]) {
      expect(() => parseSceneHash(junk)).not.toThrow();
    }
  });

  it('drops the tour param when the view is no longer on the stop floor', () => {
    const scene: SceneState = { view: { mode: 'floorIsolate', explodeT: 1, selectedFloor: 23 }, lighting: 'day', tourStop: 2 };
    expect(serializeSceneHash(scene)).toBe('#mode=floor&floor=23');
  });
});

describe('dusk toggle state', () => {
  it('toggles day <-> dusk and is an involution', () => {
    expect(toggleLighting('day')).toBe('dusk');
    expect(toggleLighting('dusk')).toBe('day');
    expect(toggleLighting(toggleLighting('day'))).toBe('day');
  });
});
