// hero-interiors.ts — Phase 3 hero interior registry (pure data, no Three.js).
// Coordinates are shell-local metres: x/z centred on the slid-out plate
// (core block occupies |x|,|z| < 3.7), y measured from the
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
    partitions: [box(-10, 6, 7, 0.32, 2.5, oak), box(12, 6, 11, 0.32, 2.5, oak)],
    furniture: [...counter(-10, 8.5), ...counter(12, 8.5, 11), ...counter(-10, -10, 3.8)],
    labels: [label('reception', 'Reception', -10, 8.5), label('pool', 'Garden Pool', -26.6, -4),
      label('lobby-bar', 'Lobby Bar', 12, 8.5), label('concierge', 'Concierge', -10, -10)],
  },
  {
    id: 'ballroom', level: 3, name: 'Meeting & Ballroom',
    blurb: 'Banquet hall with stage, plus partitioned meeting rooms.',
    partitions: [box(6, -13.5, 0.25, 13, 1.8, oak), box(6, 13.5, 0.25, 13, 1.8, oak)],
    furniture: [box(13, -13, 8, 3, 0.82, oak), box(13, 13, 8, 3, 0.82, oak)],
    labels: [label('ballroom', 'Ballroom', -21, 10), label('stage', 'Stage', -28, 0),
      label('meeting-a', 'Meeting Room A', 13, -13), label('meeting-b', 'Meeting Room B', 13, 13)],
  },
  {
    id: 'amenitiesDeck', level: 5, name: 'Amenities Deck',
    blurb: 'Yoga, spa treatments and fitness. The garden pool is on level 1.',
    partitions: [box(7, -13, 0.22, 8, 1.6, oak), box(-5, 13, 0.22, 8, 1.6, oak)],
    furniture: [box(11, -12, 1.35, 3.6, 0.74, cream), box(17, -12, 1.35, 3.6, 0.74, cream)],
    labels: [label('studio', 'Yoga Studio', -14, -12), label('spa', 'Spa', 14, -12), label('fitness', 'Fitness', 14, 11)],
  },
  {
    id: 'standardRoom', level: 12, name: 'Standard Guest Room',
    blurb: 'A typical guest room with a work desk and private bathroom.',
    partitions: [box(13.675, 8.05, 0.17, 1.7, 1.5, oak), box(15.125, 10.1, 2.7, 0.16, 1.5, jade)],
    furniture: [box(15.625, 8.45, 1.2, 2, 0.57, cream), box(14.375, 7.6, 0.84, 0.7, 0.9, jade)],
    labels: [label('bedroom', 'Bedroom', 15.175, 12.7), label('bathroom', 'Bathroom', 15.625, 8.25),
      label('work-desk', 'Work Desk', 12.35, 14), label('entry', 'Entry Corridor', 12.125, 7)],
  },
  {
    id: 'steakhouse', level: 25, name: 'Ember XXV Steakhouse',
    blurb: 'A full-floor steakhouse with a glazed show kitchen and city views 90 m above the street.',
    partitions: [box(-10, -13, 0.24, 8, 2.5, oak), box(10, -13, 0.24, 8, 2.5, oak)],
    furniture: [...counter(0, -10, 12), ...counter(-3.55, 8.2, 2.85), ...counter(3.55, 8.2, 2.85)],
    labels: [label('hearth', 'Chef’s Counter', 0, -10), label('cellar', 'Wine Gallery', -16, -13),
      label('private', 'Private Dining', 16, -13), label('booths', 'Skyline Booths', 8, 14)],
  },
  {
    id: 'signatureSuite', level: 47, name: 'Signature Suite',
    blurb: 'Sky suite with living room, master bedroom and spa bath.',
    partitions: [box(-13.3, 8.5, 0.2, 3, 1.65, oak), box(-15.1, 10, 3, 0.18, 1.65, jade)],
    furniture: [box(-15.2, 8.5, 2.2, 1.15, 0.6, cream), box(-15.2, 8.5, 1.9, 0.88, 0.05, jade, 0.6)],
    labels: [label('living', 'Living Room', -9, 13), label('master', 'Master Bedroom', -15, 12.8),
      label('spa-bath', 'Spa Bath', -15.2, 8.5), label('dining', 'Dining', -9.5, 8.5)],
  },
  {
    id: 'rooftopLounge', level: 50, name: 'Rooftop Lounge',
    blurb: 'Open skyline lounge with bar, two fire pits and planted terrace.',
    partitions: [box(0, -15.5, 16, 0.5, 2.1, oak)],
    furniture: [...counter(0, -12, 15), box(0, -15, 15, 0.8, 1, jade)],
    labels: [label('sky-bar', 'Sky Bar', 0, -12), label('fire-pit', 'Fire Pit', 10, 10),
      label('lounge', 'Fireside Lounge', -10, 10), label('terrace', 'Terrace', 17, 11)],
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
