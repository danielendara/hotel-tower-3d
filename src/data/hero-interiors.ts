// hero-interiors.ts — Phase 3 hero interior registry (pure data, no Three.js).
// Coordinates are shell-local metres: x/z centred on the slid-out plate
// (plate is 28 x 28, core block occupies |x|,|z| < 3.7), y measured from the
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

const WALL = '#f4efe2';
const WOOD = '#8a6f4d';
const GOLD = '#c98f3d';
const TEAL = '#5fd0c5';
const BLUE = '#7fb3d5';
const PINK = '#f0a6c0';
const GREY = '#9aa3ab';
const GREEN = '#6fae7a';
const SOFA = '#b7a58a';

function box(x: number, z: number, sx: number, sz: number, sy: number, color: string): BoxPart {
  return { x, y: sy / 2, z, sx, sy, sz, color };
}

function wallX(x: number, z0: number, z1: number, h: number): BoxPart {
  return box(x, (z0 + z1) / 2, 0.3, Math.abs(z1 - z0), h, WALL);
}

function wallZ(z: number, x0: number, x1: number, h: number): BoxPart {
  return box((x0 + x1) / 2, z, Math.abs(x1 - x0), 0.3, h, WALL);
}

function grandLobby(): HeroInteriorSpec {
  const h = 7.2;
  const partitions = [
    wallX(-12.5, -13, -7, 3.2),
    wallX(12.5, 7, 13, 3.2),
    box(-9, -12.5, 0.8, 0.8, h, WOOD),
    box(9, -12.5, 0.8, 0.8, h, WOOD),
    box(-9, 12.5, 0.8, 0.8, h, WOOD),
    box(9, 12.5, 0.8, 0.8, h, WOOD),
  ];
  const furniture = [
    box(-9, 6, 8, 1.8, 1.1, GOLD),
    box(-9, 4.8, 8, 0.5, 1.5, WOOD),
    box(9, -6, 4, 1.6, 0.7, SOFA),
    box(9, -9, 4, 1.6, 0.7, SOFA),
    box(7, -7.5, 1.6, 1.6, 0.4, WOOD),
    box(-9, -6, 4, 1.6, 0.7, SOFA),
    box(-9, -9, 4, 1.6, 0.7, SOFA),
    box(-7, -7.5, 1.6, 1.6, 0.4, WOOD),
    box(8.5, 7.5, 4, 2, 1.1, GOLD),
    box(0, 11, 3, 1.2, 0.5, GREEN),
  ];
  const labels = [
    { id: 'reception', text: 'Reception', x: -9, y: 1.4, z: 6 },
    { id: 'lounge', text: 'Lounge', x: 9, y: 0.9, z: -7.5 },
    { id: 'lobby-bar', text: 'Lobby Bar', x: 8.5, y: 1.3, z: 7.5 },
    { id: 'concierge', text: 'Concierge', x: -9, y: 0.9, z: -7.5 },
  ];
  return { id: 'grandLobby', level: 1, name: 'Grand Lobby', blurb: 'Double-height arrival hall with reception, lounge and lobby bar.', partitions, furniture, labels };
}

function ballroom(): HeroInteriorSpec {
  const h = 3.6;
  const partitions = [
    wallX(-4.6, -13.5, 13.5, h - 0.6),
    wallZ(-4.5, 5, 13.5, h - 0.6),
    wallZ(4.5, 5, 13.5, h - 0.6),
  ];
  const furniture: BoxPart[] = [box(-13, 0, 2, 10, 0.5, WOOD)];
  for (const x of [-10, -7]) {
    for (const z of [-10, -5, 0, 5, 10]) furniture.push(box(x, z, 1.6, 1.6, 0.8, '#d9c9a8'));
  }
  furniture.push(box(9.5, -9, 5, 2.2, 0.8, BLUE), box(9.5, 0, 5, 2.2, 0.8, BLUE), box(9.5, 9, 5, 2.2, 0.8, BLUE));
  const labels = [
    { id: 'ballroom', text: 'Ballroom', x: -8.5, y: 1.2, z: 0 },
    { id: 'stage', text: 'Stage', x: -13, y: 0.9, z: 0 },
    { id: 'meeting-a', text: 'Meeting Room A', x: 9.5, y: 1.2, z: -9 },
    { id: 'meeting-b', text: 'Meeting Room B', x: 9.5, y: 1.2, z: 9 },
  ];
  return { id: 'ballroom', level: 3, name: 'Meeting & Ballroom', blurb: 'Column-free ballroom with stage, plus partitioned meeting rooms.', partitions, furniture, labels };
}

function amenitiesDeck(): HeroInteriorSpec {
  const h = 3.6;
  const partitions = [
    wallZ(-1, -13.5, -4.6, h - 0.8),
    wallX(5.2, -13.5, -2, h - 0.8),
    wallZ(5, 5.2, 13.5, h - 0.8),
  ];
  const furniture = [
    box(-9, -7, 9, 10, 0.3, TEAL),
    box(-13, -7, 0.8, 10, 0.6, WALL),
    box(10, -8, 5, 2.4, 0.8, '#e2c9a6'),
    box(10, -4, 3, 3, 0.6, TEAL),
    box(-10, 8, 2.4, 1.2, 1.1, GREY),
    box(-6, 8, 2.4, 1.2, 1.1, GREY),
    box(-10, 11, 2.4, 1.2, 1.1, GREY),
    box(-6, 11, 2.4, 1.2, 1.1, GREY),
    box(10, 9, 4, 1.2, 0.5, BLUE),
  ];
  const labels = [
    { id: 'pool', text: 'Pool', x: -9, y: 0.6, z: -7 },
    { id: 'spa', text: 'Spa', x: 10, y: 1.1, z: -6 },
    { id: 'fitness', text: 'Fitness', x: -8, y: 1.4, z: 9.5 },
  ];
  return { id: 'amenitiesDeck', level: 5, name: 'Amenities Deck', blurb: 'Plunge pool, spa suite and fitness floor on the fifth level.', partitions, furniture, labels };
}

function standardRoom(): HeroInteriorSpec {
  const h = 3.6;
  const partitions = [
    wallZ(-5, 4.6, 13.8, h - 0.6),
    wallZ(5, 4.6, 13.8, h - 0.6),
    wallX(13.8, -5, 5, h - 0.6),
    wallX(9, 1.4, 5, h - 0.6),
    wallZ(1.4, 9, 13.8, h - 0.6),
  ];
  const furniture = [
    box(11.6, -2.6, 2.2, 2.6, 0.6, '#f2ede2'),
    box(12.9, -2.6, 0.4, 2.8, 1.2, WOOD),
    box(8, -4.2, 1.2, 1.2, 0.5, WOOD),
    box(6, 3.4, 1.4, 3, 0.8, WOOD),
    box(6.6, 1.4, 0.8, 0.8, 0.5, GREY),
    box(11.5, 3.3, 1.6, 1.2, 0.5, '#e8e8f0'),
    box(12.9, 2.6, 0.8, 0.8, 0.5, '#e8e8f0'),
    box(5.5, -1, 1.6, 2.2, 0.6, SOFA),
  ];
  const labels = [
    { id: 'bedroom', text: 'Bedroom', x: 11.6, y: 0.9, z: -2.6 },
    { id: 'bathroom', text: 'Bathroom', x: 11.5, y: 0.8, z: 3.3 },
    { id: 'work-desk', text: 'Work Desk', x: 6, y: 1, z: 3.4 },
    { id: 'entry', text: 'Entry Corridor', x: 6, y: 0.5, z: 0 },
  ];
  return { id: 'standardRoom', level: 12, name: 'Standard Guest Room', blurb: 'A typical 32 m² key: bedroom, work desk, sofa and bathroom.', partitions, furniture, labels };
}

function signatureSuite(): HeroInteriorSpec {
  const h = 3.6;
  const partitions = [
    wallX(-4.8, -13.5, 13.5, h - 0.6),
    wallZ(0, -13.5, -4.8, h - 0.6),
    wallX(-13.7, -13.5, 13.5, h - 0.6),
    wallX(-9.5, 6, 13.5, h - 0.6),
  ];
  const furniture = [
    box(-8, -7, 5, 1.8, 0.8, PINK),
    box(-8, -9.5, 4, 1.4, 0.7, PINK),
    box(-8, -4.8, 2.4, 1.4, 0.4, WOOD),
    box(-11, -12, 2.4, 1.2, 1.6, '#3a4048'),
    box(-9, 4, 4, 2.6, 0.8, WALL),
    box(-12.8, 4, 0.5, 4, 1.4, WOOD),
    box(-7, 4, 1.2, 1.2, 0.5, WOOD),
    box(-10, 9.5, 2.6, 1.4, 0.7, WALL),
    box(-6.5, 10.5, 2.4, 1.4, 0.6, TEAL),
    box(-12, 11.5, 2, 3, 0.6, '#e8e8f0'),
  ];
  const labels = [
    { id: 'living', text: 'Living Room', x: -8, y: 1, z: -7 },
    { id: 'master', text: 'Master Bedroom', x: -9, y: 1, z: 4 },
    { id: 'spa-bath', text: 'Spa Bath', x: -6.5, y: 0.9, z: 10.5 },
    { id: 'dining', text: 'Dining', x: -11, y: 1.7, z: -12 },
  ];
  return { id: 'signatureSuite', level: 47, name: 'Signature Suite', blurb: 'Sky suite with living room, master bedroom and spa bath.', partitions, furniture, labels };
}

function rooftopLounge(): HeroInteriorSpec {
  const h = 3.6;
  const partitions = [wallZ(-13.3, -13, 13, 1.1), wallZ(13.3, -13, 13, 1.1), wallX(13.3, -13, 13, 1.1)];
  const furniture = [
    box(0, -9, 12, 1.4, 1.1, WOOD),
    box(-5, -7.4, 1, 1, 0.8, GOLD),
    box(0, -7.4, 1, 1, 0.8, GOLD),
    box(5, -7.4, 1, 1, 0.8, GOLD),
    box(8, 7, 2.4, 2.4, 0.5, '#d2603a'),
    box(8, 4.2, 4, 1.4, 0.6, SOFA),
    box(8, 9.8, 4, 1.4, 0.6, SOFA),
    box(-9, 8, 4, 1.6, 0.6, SOFA),
    box(-9, 11, 4, 1.6, 0.6, SOFA),
    box(-12.4, 0, 0.9, 12, 0.9, GREEN),
    box(12.4, 0, 0.9, 12, 0.9, GREEN),
    box(-9, 9.5, 1.5, 1.5, 0.4, WOOD),
  ];
  void h;
  const labels = [
    { id: 'sky-bar', text: 'Sky Bar', x: 0, y: 1.3, z: -9 },
    { id: 'fire-pit', text: 'Fire Pit', x: 8, y: 0.8, z: 7 },
    { id: 'lounge', text: 'Lounge', x: -9, y: 0.9, z: 9.5 },
    { id: 'terrace', text: 'Terrace', x: 12.4, y: 1.2, z: 0 },
  ];
  return { id: 'rooftopLounge', level: 50, name: 'Rooftop Lounge', blurb: 'Open skyline lounge with bar, fire pit and planted terrace.', partitions, furniture, labels };
}

/** Hero interiors in Hero Tour order. */
export const HERO_INTERIORS: readonly HeroInteriorSpec[] = Object.freeze([
  grandLobby(),
  ballroom(),
  amenitiesDeck(),
  standardRoom(),
  signatureSuite(),
  rooftopLounge(),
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
