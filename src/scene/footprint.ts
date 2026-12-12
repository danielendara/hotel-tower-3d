import type { FloorSpec } from '../data/tower-manifest';
import { ARCHETYPE_INFO } from '../data/archetype-info';

export const CORE_WIDTH = 7;
export const GUEST_BAYS = ARCHETYPE_INFO.standardGuest.rooms / 2;
export const PODIUM = { w: 52, d: 40 };
export const SHAFT = { w: 36, d: 30 };
const PENTHOUSE = { w: 32, d: 28 };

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
  { x: -11, entry: -1 }, { x: -6, entry: 1 }, { x: 11, entry: 1 },
].map(stair => ({ ...stair, w: 3.8, d: 6.4 }));
export const SERVICE = { x: 6.25, w: 5.3, d: 6.4, cars: 2 };
export const RISER = { x: -8.5, w: 1.2, d: 6.4 };
export const SWIM = { x: -20.6, z: -4, w: 4.5, d: 15 };
