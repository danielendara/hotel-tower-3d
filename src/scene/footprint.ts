import type { FloorSpec } from '../data/tower-manifest';
import { ARCHETYPE_INFO } from '../data/archetype-info';

export const CORE_WIDTH = 7;
export const GUEST_BAYS = ARCHETYPE_INFO.standardGuest.rooms / 2;
export const PODIUM = { w: 64, d: 50 };
export const SHAFT = { w: 46, d: 36 };
const PENTHOUSE = { w: 40, d: 34 };

export function footprint(floor: FloorSpec) {
  switch (floor.archetype) {
    case 'lobby':
    case 'meeting':
      return PODIUM;
    case 'suite':
    case 'rooftop':
      return PENTHOUSE;
    default:
      return SHAFT;
  }
}

// Fixed service spine, in metres. Keep the outer stairs remote even at the crown.
export const STAIRS = [
  { x: -16.6, entry: 1 }, { x: -6, entry: 1 }, { x: 11, entry: -1 },
].map(stair => ({ ...stair, w: 3.8, d: 6.4 }));
export const SERVICE = { x: 6.25, w: 5.3, d: 6.4, cars: 2 };
export const RISER = { x: -8.5, w: 1.2, d: 6.4 };
export const SWIM = { x: -26.6, z: -4, w: 4.5, d: 15 };

// Independent enclosure alongside the utility chase, clear of the west aisle.
export const GREASE = { x: -9.8, z: -2.25, w: 1.2, d: 1.6, outletAboveRoof: 9.6 };
