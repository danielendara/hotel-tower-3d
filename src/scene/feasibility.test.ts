import { expect, it } from 'vitest';
import { floorInfoFor } from '../data/archetype-info';
import { HERO_INTERIORS } from '../data/hero-interiors';
import { TOWER_FLOORS } from '../data/tower-manifest';
import { CORE_WIDTH, footprint, RISER, SERVICE, STAIRS, SWIM } from './footprint';
import { furnishFloor } from './interiorPlan';

const spine = [...STAIRS, SERVICE, RISER];
function inSpine(x: number, z: number, w: number, d: number) {
  return spine.some(space => Math.abs(x - space.x) < (w + space.w) / 2 - .001 &&
    Math.abs(z) < (d + space.d) / 2 - .001);
}

it('reserves separate shafts on the smallest plate and keeps the outer stairs remote', () => {
  expect(STAIRS).toHaveLength(3);
  expect(SERVICE.cars).toBe(2);
  const zones = [...spine, { x: 0, w: CORE_WIDTH, d: CORE_WIDTH }].sort((a, b) => a.x - b.x);
  for (const [i, zone] of zones.entries()) {
    const prev = zones[i - 1];
    if (prev) expect(zone.x - prev.x + .001).toBeGreaterThanOrEqual((zone.w + prev.w) / 2);
    for (const floor of TOWER_FLOORS) {
      expect(Math.abs(zone.x) + zone.w / 2).toBeLessThan(footprint(floor).w / 2);
    }
  }
  const [west, , east] = STAIRS;
  expect(east!.x - west!.x - (west!.w + east!.w) / 2).toBeGreaterThan(9.144);
});

it('keeps the same circulation geometry clear of room furnishings on all 50 levels', () => {
  for (const hero of HERO_INTERIORS) {
    for (const part of [...hero.partitions, ...hero.furniture]) {
      expect(inSpine(part.x, part.z, part.sx, part.sz), hero.name).toBe(false);
    }
  }
  let reference: string[] | undefined;
  for (const floor of TOWER_FLOORS) {
    const parts: string[] = [];
    furnishFloor(floor, (shape, _, x, z, w, d, h, y = 0, angle = 0) => {
      if (shape === 'shadow' || y + h < .12) return;
      const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
      if (inSpine(x, z, w * c + d * s, d * c + w * s)) parts.push([shape, x, z, w, d, h, y, angle].join());
    });
    expect(parts.length).toBeGreaterThan(0);
    reference ??= parts;
    expect(parts, floor.label).toEqual(reference);
  }
});

it('keeps the swim basin at grade and preserves the hotel inventory', () => {
  const pools: number[][] = [];
  for (const floor of TOWER_FLOORS) {
    furnishFloor(floor, (shape, _, x, z, w, d) => {
      if (shape === 'water') pools.push([floor.level, x, z, w, d]);
    });
  }
  expect(pools).toHaveLength(2);
  expect(pools.every(([level]) => level === 1)).toBe(true);
  expect(pools).toContainEqual([1, SWIM.x, SWIM.z, 4.5, 15]);
  expect(TOWER_FLOORS.reduce((sum, f) => sum + floorInfoFor(f).rooms, 0)).toBe(586);
});

it('adds at least 50% to the previous gross area on every level', () => {
  for (const floor of TOWER_FLOORS) {
    const previous = floor.level <= 4 ? 52 * 40 : floor.level < 45 ? 36 * 30 : 32 * 28;
    const { w, d } = footprint(floor);
    expect(w * d, floor.label).toBeGreaterThanOrEqual(previous * 1.5);
  }
});

it('keeps the Ember XXV arrival, dining promenade and service routes open', () => {
  // Clear rectangles in plan, including the two links around the core.
  const routes = [
    { name: 'guest arrival', x: 0, z: 7.75, w: 3, d: 7.5 },
    { name: 'host to both dining wings', x: 0, z: 4.95, w: 41, d: 2 },
    { name: 'window promenade', x: 0, z: 10.85, w: 41, d: 2 },
    { name: 'service landing to kitchen', x: 7.3, z: -8, w: 1.8, d: 8.8 },
    { name: 'kitchen cross aisle', x: 0, z: -5.5, w: 40, d: 3 },
    { name: 'wine gallery link', x: -12, z: 0, w: 3, d: 10 },
    { name: 'piano lounge link', x: 14.45, z: 0, w: 2.4, d: 10 },
  ];
  const collisions: string[] = [];
  function check(x: number, z: number, w: number, d: number) {
    for (const route of routes) {
      if (Math.abs(x - route.x) < (w + route.w) / 2 && Math.abs(z - route.z) < (d + route.d) / 2) {
        collisions.push(`${route.name} at ${x}, ${z}`);
      }
    }
  }
  const restaurant = TOWER_FLOORS.find(f => f.hero === 'steakhouse')!;
  const hero = HERO_INTERIORS.find(h => h.id === restaurant.hero)!;
  for (const part of [...hero.partitions, ...hero.furniture]) check(part.x, part.z, part.sx, part.sz);
  furnishFloor(restaurant, (shape, _, x, z, w, d, h, y = 0, angle = 0) => {
    // Ignore the inlaid flooring, lamps' light pools and overhead fittings.
    if (shape === 'shadow' || y + h <= .15 || y >= 2.3) return;
    const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
    check(x, z, w * c + d * s, d * c + w * s);
  });
  expect(collisions).toEqual([]);
});
