import { expect, it } from 'vitest';
import { TOWER_FLOORS } from '../data/tower-manifest';
import { roomPlan } from '../data/room-plan';
import { furnishFloor, type DrawPart } from './interiorPlan';

const guestFloors = TOWER_FLOORS.filter(f => f.archetype === 'standardGuest' || f.archetype === 'club');

it('stacks the selected two-bed rooms and pairs each connecting room with a king', () => {
  let pairs = 0;
  for (const floor of guestFloors) {
    const plan = roomPlan(floor);
    const club = floor.level >= 40;
    const upper = floor.level >= 26 && !club;
    expect(plan.twoBeds).toEqual(club ? [1, 4] : upper ? [0, 2, 5, 7] : [2, 5]);
    expect(plan.type).toBe(floor.level >= 26 ? 'double queen' : 'twin');
    expect(plan.links).toHaveLength(club || floor.level % 2 === 0 ? 2 : 0);
    for (const boundary of plan.links) {
      expect(plan.twoBeds.includes(boundary)).not.toBe(plan.twoBeds.includes(boundary - 1));
    }
    pairs += 2 * plan.links.length;
  }
  expect(pairs).toBe(84);
});

it('cuts open the shared partition at each connecting pair and keeps the other walls continuous', () => {
  for (const floor of guestFloors) {
    const pieces: Parameters<DrawPart>[] = [];
    furnishFloor(floor, (...part) => pieces.push(part));
    const club = floor.level >= 40;
    const count = club ? 6 : 8;
    const { links } = roomPlan(floor);
    for (const side of [-1, 1]) {
      // The wider and narrower bays above L25 cancel out within each pair.
      for (let i = 1; i < count; i++) {
        const offset = floor.band === 'guestHigh' ? [0, .5, 0, .5, 0, -.5, 0, -.5][i]! : 0;
        const x = (i - count / 2) * 5.75 + offset;
        const wall = pieces.filter(([kind, , px, z, w, d, h]) =>
          kind === 'box' && px === x && w === .16 && h > 1.5 && Math.abs(z - side * 15.8) < d / 2);
        expect(wall, floor.label).toHaveLength(links.includes(i) ? 0 : 1);
        if (!links.includes(i)) continue;
        const leaves = pieces.filter(([kind, , px, z, w, d]) =>
          kind === 'box' && Math.abs(px - x) < 1 && z === side * 16.38 && w === 1.08 && d === .1);
        expect(leaves).toHaveLength(2);
      }
    }
  }
});

it('renders two sleeping surfaces in each designated bay and four open sofa beds per suite level', () => {
  for (const floor of [...guestFloors, ...TOWER_FLOORS.filter(f => f.archetype === 'suite')]) {
    let beds = 0;
    furnishFloor(floor, (shape, _, _x, _z, width, depth) => {
      if (shape === 'cushion' && width >= 2 && depth >= 1) beds++;
    });
    const expected = floor.archetype === 'suite' ? 10 : floor.archetype === 'club' ? 16 : floor.level < 25 ? 20 : 24;
    expect(beds, floor.label).toBe(expected);
  }
});
