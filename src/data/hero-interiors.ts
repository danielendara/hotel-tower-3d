// hero-interiors.ts — Phase 3 hero interior registry (pure data, no Three.js).
// Coordinates are shell-local metres: x/z centred on the slid-out plate
// (central furnishing area is 28 x 28, core block occupies |x|,|z| < 3.7), y measured from the
// plate's top surface. One spec per Hero Tour stop, in tour order.
import { TOWER_FLOORS, type HeroSpaceId } from './tower-manifest';

export interface BoxPart {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  color: string;
}

export interface RoomLabelSpec {
  id: string;
  text: string;
  x: number;
  y: number;
  z: number;
}

export interface HeroInteriorSpec {
  id: HeroSpaceId;
  /** Floor level the interior is built for. */
  level: number;
  /** Short name used on tour controls and the HUD. */
  name: string;
  blurb: string;
  partitions: BoxPart[];
  furniture: BoxPart[];
  labels: RoomLabelSpec[];
}

export const PLATE_HALF = 14;
export const CORE_HALF = 3.7;

// Landmark joinery for the tour. Repeated fittings live in the selected floor batch.
const oak = '#754630';
const cream = '#fff3db';
const brass = '#dba95b';
const jade = '#26625f';

function box(x: number, z: number, sx: number, sz: number, sy: number, color: string, bottom = 0): BoxPart {
  return { x, y: bottom + sy / 2, z, sx, sy, sz, color };
}

function label(id: string, text: string, x: number, z: number): RoomLabelSpec {
  return { id, text, x, z, y: 1.1 };
}

function counter(x: number, z: number, width = 7): BoxPart[] {
  return [
    box(x, z, width, 1.15, 1.05, jade),
    box(x, z, width + 0.2, 1.3, 0.09, brass, 1.05),
    box(x, z, width + 0.3, 1.4, 0.12, cream, 1.14),
  ];
}

/** Hero interiors in Hero Tour order. */
export const HERO_INTERIORS: readonly HeroInteriorSpec[] = Object.freeze([
  {
    id: 'grandLobby', level: 1, name: 'Grand Lobby',
    blurb: 'Double-height arrival hall with reception, lobby bar and a separate pool wing.',
    partitions: [box(-10, 6, 7, 0.32, 2.5, oak), box(10, 6, 7, 0.32, 2.5, oak)],
    furniture: [...counter(-10, 8.5), ...counter(10, 8.5), ...counter(-10, -10, 3.8)],
    labels: [label('reception', 'Reception', -10, 8.5), label('pool', 'Garden Pool', -20.6, -4),
      label('lobby-bar', 'Lobby Bar', 10, 8.5), label('concierge', 'Concierge', -10, -10)],
  },
  {
    id: 'ballroom', level: 3, name: 'Meeting & Ballroom',
    blurb: 'Banquet hall with stage, plus partitioned meeting rooms.',
    partitions: [box(6, -9.5, 0.25, 8, 1.8, oak), box(6, 9.5, 0.25, 8, 1.8, oak)],
    furniture: [box(10, -10, 6, 2, 0.82, oak), box(10, 10, 6, 2, 0.82, oak)],
    labels: [label('ballroom', 'Ballroom', -12, 9), label('stage', 'Stage', -22, 0),
      label('meeting-a', 'Meeting Room A', 10, -10), label('meeting-b', 'Meeting Room B', 10, 10)],
  },
  {
    id: 'amenitiesDeck', level: 5, name: 'Amenities Deck',
    blurb: 'Yoga, spa treatments and fitness. The garden pool is on level 1.',
    partitions: [box(6, -9.5, 0.22, 8, 1.6, oak), box(6, 9.5, 0.22, 8, 1.6, oak)],
    furniture: [box(9, -9, 1.35, 3.6, 0.74, cream), box(13, -9, 1.35, 3.6, 0.74, cream)],
    labels: [label('studio', 'Yoga Studio', -10, -9), label('spa', 'Spa', 11, -9), label('fitness', 'Fitness', 11, 9)],
  },
  {
    id: 'standardRoom', level: 12, name: 'Standard Guest Room',
    blurb: 'A typical guest room with a work desk and private bathroom.',
    partitions: [box(10.55, 6.55, 0.17, 1.7, 1.5, oak), box(12, 8.6, 2.7, 0.16, 1.5, jade)],
    furniture: [box(12.5, 6.95, 1.2, 2, 0.57, cream), box(11.25, 6.1, 0.84, 0.7, 0.9, jade)],
    labels: [label('bedroom', 'Bedroom', 12, 11.1), label('bathroom', 'Bathroom', 12.5, 6.75),
      label('work-desk', 'Work Desk', 9.55, 12.5), label('entry', 'Entry Corridor', 9.6, 5.5)],
  },
  {
    id: 'steakhouse', level: 25, name: 'Ember XXV Steakhouse',
    blurb: 'A full-floor steakhouse with an open hearth and city views 90 m above the street.',
    partitions: [box(-8, -10, 0.24, 8, 2.5, oak), box(8, -10, 0.24, 8, 2.5, oak)],
    furniture: [...counter(0, -7, 12), ...counter(-4.8, 5.8, 2.6)],
    labels: [label('hearth', 'Chef’s Counter', 0, -7), label('cellar', 'Wine Gallery', -12, -10),
      label('private', 'Private Dining', 12, -10), label('booths', 'Skyline Booths', 6.7, 11)],
  },
  {
    id: 'signatureSuite', level: 47, name: 'Signature Suite',
    blurb: 'Sky suite with living room, master bedroom and spa bath.',
    partitions: [box(-10.7, 7, 0.2, 3, 1.65, oak), box(-12.3, 8.5, 3, 0.18, 1.65, jade)],
    furniture: [box(-12.4, 7, 2.2, 1.15, 0.6, cream), box(-12.4, 7, 1.9, 0.88, 0.05, jade, 0.6)],
    labels: [label('living', 'Living Room', -7, 11), label('master', 'Master Bedroom', -12, 11),
      label('spa-bath', 'Spa Bath', -12.4, 7), label('dining', 'Dining', -7.5, 7)],
  },
  {
    id: 'rooftopLounge', level: 50, name: 'Rooftop Lounge',
    blurb: 'Open skyline lounge with bar, fire pit and planted terrace.',
    partitions: [box(0, -12, 12, 0.5, 2.1, oak)],
    furniture: [...counter(0, -9, 12), box(0, -11.6, 11, 0.8, 1, jade)],
    labels: [label('sky-bar', 'Sky Bar', 0, -9), label('fire-pit', 'Fire Pit', 8, 8),
      label('lounge', 'Lounge', -8, 8), label('terrace', 'Terrace', 13, 9)],
  },
]);

export const HERO_STOP_COUNT = HERO_INTERIORS.length;

export function heroInteriorForLevel(level: number): HeroInteriorSpec | null {
  return HERO_INTERIORS.find((h) => h.level === level) ?? null;
}

/** Tour stop index for a floor level, or -1 when the floor has no hero interior. */
export function heroStopIndexForLevel(level: number): number {
  return HERO_INTERIORS.findIndex((h) => h.level === level);
}

export function heroFloorHeight(spec: HeroInteriorSpec): number {
  return TOWER_FLOORS[spec.level - 1]?.heightM ?? 3.6;
}
