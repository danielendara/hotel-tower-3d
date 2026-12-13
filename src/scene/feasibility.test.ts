import { expect, it } from 'vitest';
import * as THREE from 'three';
import { floorInfoFor } from '../data/archetype-info';
import { HERO_INTERIORS } from '../data/hero-interiors';
import { TOWER_FLOORS } from '../data/tower-manifest';
import { buildTower } from './buildTower';
import { CORE_WIDTH, footprint, GREASE, RISER, SERVICE, STAIRS, SWIM } from './footprint';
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

it('stacks one separate grease enclosure from the kitchen through the roof with clear cleanout access', () => {
  const { x, z, w, d } = GREASE;
  expect(inSpine(x, z, w, d)).toBe(false);
  for (const floor of TOWER_FLOORS) {
    let shafts = 0, hatches = 0;
    const conflicts: number[][] = [];
    furnishFloor(floor, (kind, _, px, pz, width, depth, h, y = 0, angle = 0) => {
      if (kind === 'box' && px === x && pz === z && width === w && depth === d) shafts++;
      if (kind === 'box' && px === x && pz === z - d / 2 && h > 1) hatches++;
      if (floor.level < 25 || y >= 2.1 || y + h < .15 || kind === 'shadow') return;
      const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
      if (Math.abs(px - x) < (width * c + depth * s + w) / 2 &&
          Math.abs(pz - (z - d / 2 - .85)) < (depth * c + width * s + 1.3) / 2) {
        conflicts.push([px, pz]);
      }
    });
    expect(shafts, floor.label).toBe(floor.level >= 25 ? 1 : 0);
    expect(hatches, floor.label).toBe(shafts);
    expect(conflicts, floor.label).toEqual([]);
  }
});

it('connects the capture hood to the riser above head height and buffers the rooms over it', () => {
  const ducts: number[][] = [];
  let sinks = 0, kings = 0;
  furnishFloor(TOWER_FLOORS[24]!, (kind, _, x, z, w, d, h, bottom = 0) => {
    if (kind === 'box' && bottom === 4.16 && h === .7) {
      ducts.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2].map(n => Math.round(n * 100)));
    }
  });
  // Contiguous legs and elbow boxes in centimetres.
  expect(ducts).toEqual(expect.arrayContaining([
    [-42, 42, -1442, -1358], [-938, -42, -1442, -1358],
    [-1022, -938, -1442, -1358], [-1022, -938, -1358, -267],
    [-1022, -938, -267, -183],
  ]));
  furnishFloor(TOWER_FLOORS[25]!, (kind, _, x, z, w, d) => {
    if (z >= 0 || Math.abs(x) > 5) return;
    if (kind === 'round' && z === -12.67) sinks++;
    if (kind === 'cushion' && w >= 2 && d >= 1) {
      kings++;
      expect(z - d / 2).toBeGreaterThan(-12.4);
    }
  });
  expect([sinks, kings]).toEqual([2, 2]);
});

it('buffers only the two kings over the hood and names the unbuffered rooms over the duct and wash-up', () => {
  // L25 equipment footprints as [x0, x1] in metres: island and hood, high duct run, warewasher.
  const island = [-3.3, 3.3], duct = [GREASE.x, 0], wash = [8.43, 9.43];
  let sawIsland = false, sawWash = false;
  furnishFloor(TOWER_FLOORS[24]!, (kind, _, x, z, w, d, h) => {
    if (kind !== 'box') return;
    if (x === 0 && z === -14 && w === 6.6 && d === 2.2 && h === 1.02) sawIsland = true;
    if (x === 8.93 && z === -15.1 && w === 1 && d === 1.52) sawWash = true;
  });
  expect([sawIsland, sawWash]).toEqual([true, true]);

  // South L26 rooms: bed nearest the corridor (largest z) and half the room pitch.
  // Buffered rooms drop the window bench (z -16.35) for the writing desk.
  const rooms = new Map<number, { z: number; half: number }>(), benches = new Set<number>();
  furnishFloor(TOWER_FLOORS[25]!, (kind, _, x, z, w, d) => {
    if (kind === 'cushion' && z === -16.35 && w === 2.98) benches.add(Math.round(x * 10) / 10);
    if (kind !== 'cushion' || z >= 0 || w < 2.1 || d < 1.5) return;
    const key = Math.round(x * 10) / 10;
    rooms.set(key, { z: Math.max(rooms.get(key)?.z ?? -Infinity, z), half: w === 2.1 ? 3.125 : 2.625 });
  });
  expect(rooms.size).toBe(8);
  const over = (x: number, half: number, [a, b]: number[]) => x + half > a! && x - half < b!;
  const buffered: number[] = [], exposed: number[] = [];
  for (const [x, { z, half }] of [...rooms].sort((a, b) => a[0] - b[0])) {
    const kitchen = over(x, half, island) || over(x, half, duct) || over(x, half, wash);
    const flipped = !benches.has(Math.round((x - .8) * 10) / 10);
    expect(z > -10, String(x)).toBe(flipped && half === 2.625);
    if (flipped) buffered.push(x);
    else if (kitchen) exposed.push(x);
  }
  // Only the kings over the island pull their beds to z -9.65. The double queens over the duct
  // (-7.58) and warewasher (9.18) keep the standard layout and rely on ceiling treatment.
  expect(buffered).toEqual([-1.8, 3.4]);
  expect(exposed).toEqual([-7.6, 9.2]);
});

it('rises the roof exhaust stack from the grease enclosure to 2.4 m above the plant screen', () => {
  const roof = TOWER_FLOORS[49]!;
  let enclosure: number[] | undefined;
  furnishFloor(roof, (kind, _, x, z, w, d) => {
    if (kind === 'box' && w === GREASE.w && d === GREASE.d) enclosure = [x, z];
  });
  expect(enclosure).toBeDefined();

  const { root } = buildTower();
  const matrix = new THREE.Matrix4(), pos = new THREE.Vector3(), scale = new THREE.Vector3();
  const roofParts = (name: string) => {
    const mesh = root.getObjectByName(name) as THREE.InstancedMesh;
    return (mesh.userData.levels as number[]).flatMap((level, i) => {
      if (level !== roof.level) return [];
      mesh.getMatrixAt(i, matrix);
      matrix.decompose(pos, new THREE.Quaternion(), scale);
      return [{ x: pos.x, z: pos.z, w: scale.x, d: scale.z, top: pos.y + scale.y / 2 }];
    });
  };
  const trim = roofParts('architectural-trim');
  const slab = Math.max(...roofParts('floor-slab-edges').map(p => p.top));
  // The bronze cap of the top screen tier is the highest trim part over the plant.
  const screen = Math.max(...trim.filter(p => Math.abs(p.x) < 1).map(p => p.top)) - slab;
  expect(screen).toBeCloseTo(7.2);
  // The stack shaft is the only .88 x .88 m part standing above the screen's first tier (the
  // bronze rim pieces beside the outlet are .88 wide but only .1 deep).
  const stack = trim.filter(p => Math.abs(p.w - .88) < 1e-6 && Math.abs(p.d - .88) < 1e-6 && p.top - slab > 2.4);
  expect(stack.length).toBeGreaterThan(0);
  for (const part of stack) {
    // Instance matrices are Float32, so compare with a tolerance.
    expect(part.x).toBeCloseTo(enclosure![0]!, 4);
    expect(part.z).toBeCloseTo(enclosure![1]!, 4);
  }
  expect(Math.max(...stack.map(p => p.top)) - slab).toBeGreaterThanOrEqual(screen + 2.4 - 1e-3);
});
