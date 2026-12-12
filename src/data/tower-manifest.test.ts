import { floorInfoFor } from './archetype-info';
import { describe, expect, it } from 'vitest';
import {
  ALL_ARCHETYPES,
  ALL_BANDS,
  expectedBandForLevel,
  FLOOR_COUNT,
  TOWER_FLOORS,
} from './tower-manifest';

describe('tower-manifest', () => {
  it('has exactly 50 floor entries', () => {
    expect(TOWER_FLOORS.length).toBe(50);
    expect(FLOOR_COUNT).toBe(50);
  });

  it('has contiguous unique levels 1..50', () => {
    const levels = TOWER_FLOORS.map((f) => f.level);
    expect(new Set(levels).size).toBe(50);
    expect(Math.min(...levels)).toBe(1);
    expect(Math.max(...levels)).toBe(50);
    for (let n = 1; n <= 50; n += 1) {
      expect(levels).toContain(n);
    }
  });

  it('uses every archetype at least once', () => {
    const used = new Set(TOWER_FLOORS.map((f) => f.archetype));
    for (const id of ALL_ARCHETYPES) {
      expect(used.has(id)).toBe(true);
    }
    expect(used.size).toBe(ALL_ARCHETYPES.length);
  });

  it('uses every band at least once', () => {
    const used = new Set(TOWER_FLOORS.map((f) => f.band));
    for (const id of ALL_BANDS) {
      expect(used.has(id)).toBe(true);
    }
    expect(used.size).toBe(ALL_BANDS.length);
  });

  it('assigns band per level per locked program table', () => {
    for (const floor of TOWER_FLOORS) {
      expect(floor.band).toBe(expectedBandForLevel(floor.level));
    }
  });

  it('has positive storey heights', () => {
    for (const floor of TOWER_FLOORS) {
      expect(floor.heightM).toBeGreaterThan(0);
    }
    expect(TOWER_FLOORS[0]?.heightM).toBeGreaterThan(TOWER_FLOORS[1]?.heightM ?? 0);
  });

  it('dedicates the midpoint to dining and preserves the rooftop lounge', () => {
    expect(TOWER_FLOORS[24]).toMatchObject({ hero: 'steakhouse', archetype: 'amenity' });
    expect(TOWER_FLOORS.slice(0, 24).reduce((sum, f) => sum + f.heightM, 0)).toBeCloseTo(90);
    expect(TOWER_FLOORS.filter(f => f.archetype === 'standardGuest')).toHaveLength(31);
    expect(floorInfoFor(TOWER_FLOORS[24]!)).toMatchObject({ name: 'Ember XXV Steakhouse', rooms: 0 });
    expect(TOWER_FLOORS.reduce((total, floor) => total + floorInfoFor(floor).rooms, 0)).toBe(586);
    expect(TOWER_FLOORS[49]?.hero).toBe('rooftopLounge');
  });

  it('marks hero spaces on levels 1, 3, 5, 12, 25, 47, 50', () => {
    const heroLevels = TOWER_FLOORS.filter((f) => f.hero !== undefined).map((f) => f.level);
    expect(heroLevels.sort((a, b) => a - b)).toEqual([1, 3, 5, 12, 25, 47, 50]);
  });

  it('keeps mechanical floors on 6 and 39', () => {
    const mech = TOWER_FLOORS.filter((f) => f.archetype === 'mechanical').map((f) => f.level);
    expect(mech.sort((a, b) => a - b)).toEqual([6, 39]);
  });
});