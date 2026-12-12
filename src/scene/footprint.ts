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
