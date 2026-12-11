// tower-manifest.ts — locked program (spec 3.2, decision D2).
// 50 floors, 8 archetypes, 9 bands. Pure data module: no Three.js import.

export type ArchetypeId =
  | 'lobby'
  | 'meeting'
  | 'amenity'
  | 'standardGuest'
  | 'club'
  | 'mechanical'
  | 'suite'
  | 'rooftop';

export type BandId =
  | 'podium'
  | 'lobby'
  | 'meeting'
  | 'amenity'
  | 'guestLow'
  | 'guestHigh'
  | 'club'
  | 'suites'
  | 'roof';

export type HeroSpaceId =
  | 'grandLobby'
  | 'ballroom'
  | 'amenitiesDeck'
  | 'standardRoom'
  | 'signatureSuite'
  | 'rooftopLounge';

export interface FloorSpec {
  level: number; // 1..50
  archetype: ArchetypeId;
  band: BandId;
  label: string; // "Level 23 · Standard Guest Rooms"
  heightM: number; // storey height; lobby is double height
  rooms: number; // theoretical room/key count on this floor
  features: string[];
  hero?: HeroSpaceId;
}

export interface BandSpec {
  id: BandId;
  label: string;
  levels: number[];
  tint: string; // hex used for per-instance color + labels
}

export interface ArchetypeInfo {
  id: ArchetypeId;
  name: string;
  description: string;
  rooms: number;
  features: string[];
}

export const ARCHETYPE_INFO: Record<ArchetypeId, ArchetypeInfo> = {
  lobby: {
    id: 'lobby',
    name: 'Grand Lobby',
    description: 'Double-height arrival hall with mezzanine and lobby bar.',
    rooms: 0,
    features: ['Double-height atrium', 'Reception desks', 'Lobby bar'],
  },
  meeting: {
    id: 'meeting',
    name: 'Meeting & Ballroom',
    description: 'Conference rooms and column-free ballroom with pre-function lobby.',
    rooms: 0,
    features: ['Grand ballroom', 'Breakout rooms', 'Pre-function lobby'],
  },
  amenity: {
    id: 'amenity',
    name: 'Pool, Spa & Fitness',
    description: 'Amenities deck with pool, spa treatment rooms and fitness hall.',
    rooms: 0,
    features: ['25 m lap pool', 'Spa & sauna', 'Fitness hall'],
  },
  standardGuest: {
    id: 'standardGuest',
    name: 'Standard Guest Rooms',
    description: 'Double-loaded corridor with 16 keys per floor around a central core.',
    rooms: 16,
    features: ['16 keys per floor', 'Double-loaded corridor', 'Corner accessible rooms'],
  },
  club: {
    id: 'club',
    name: 'Executive Club Floors',
    description: 'Club-level keys with shared lounge on each floor.',
    rooms: 12,
    features: ['12 keys per floor', 'Club lounge', 'Quiet work library'],
  },
  mechanical: {
    id: 'mechanical',
    name: 'Mechanical / Transfer',
    description: 'Plant level with air handling, water storage and structural transfer.',
    rooms: 0,
    features: ['Air handling plant', 'Water storage', 'Structural transfer'],
  },
  suite: {
    id: 'suite',
    name: 'Signature Suites',
    description: 'Large suites with living rooms, dining and wraparound terraces.',
    rooms: 6,
    features: ['6 suites per floor', 'Wraparound terraces', 'Private dining rooms'],
  },
  rooftop: {
    id: 'rooftop',
    name: 'Rooftop Skyline Lounge',
    description: 'Open-air skyline lounge with bar, kitchen and crown parapet.',
    rooms: 0,
    features: ['Skyline bar', 'Event terrace', 'Crown parapet'],
  },
};

const LEVEL_LABEL: Record<ArchetypeId, string> = {
  lobby: 'Grand Lobby',
  meeting: 'Meeting & Ballroom',
  amenity: 'Pool, Spa & Fitness',
  standardGuest: 'Standard Guest Rooms',
  club: 'Executive Club Floors',
  mechanical: 'Mechanical / Transfer',
  suite: 'Signature Suites',
  rooftop: 'Rooftop Lounge',
};

interface LevelDef {
  archetype: ArchetypeId;
  band: BandId;
  heightM: number;
  hero?: HeroSpaceId;
}

function levelDef(level: number): LevelDef {
  if (level === 1) return { archetype: 'lobby', band: 'podium', heightM: 7.2, hero: 'grandLobby' };
  if (level === 2) return { archetype: 'lobby', band: 'lobby', heightM: 4.2 };
  if (level === 3 || level === 4)
    return {
      archetype: 'meeting',
      band: 'meeting',
      heightM: 4.8,
      ...(level === 3 ? { hero: 'ballroom' as HeroSpaceId } : {}),
    };
  if (level === 5) return { archetype: 'amenity', band: 'amenity', heightM: 4.8, hero: 'amenitiesDeck' };
  if (level === 6) return { archetype: 'mechanical', band: 'amenity', heightM: 3.6 };
  if (level >= 7 && level <= 24)
    return {
      archetype: 'standardGuest',
      band: 'guestLow',
      heightM: 3.3,
      ...(level === 12 ? { hero: 'standardRoom' as HeroSpaceId } : {}),
    };
  if (level >= 25 && level <= 38)
    return { archetype: 'standardGuest', band: 'guestHigh', heightM: 3.3 };
  if (level === 39) return { archetype: 'mechanical', band: 'club', heightM: 3.6 };
  if (level >= 40 && level <= 44) return { archetype: 'club', band: 'club', heightM: 3.5 };
  if (level >= 45 && level <= 49)
    return {
      archetype: 'suite',
      band: 'suites',
      heightM: 3.8,
      ...(level === 47 ? { hero: 'signatureSuite' as HeroSpaceId } : {}),
    };
  return { archetype: 'rooftop', band: 'roof', heightM: 5.2, hero: 'rooftopLounge' };
}

function buildFloors(): FloorSpec[] {
  const floors: FloorSpec[] = [];
  for (let level = 1; level <= 50; level += 1) {
    const def = levelDef(level);
    const info = ARCHETYPE_INFO[def.archetype];
    const spec: FloorSpec = {
      level,
      archetype: def.archetype,
      band: def.band,
      label: `Level ${level} · ${LEVEL_LABEL[def.archetype]}`,
      heightM: def.heightM,
      rooms: info.rooms,
      features: info.features,
    };
    if (def.hero !== undefined) spec.hero = def.hero;
    floors.push(spec);
  }
  return floors;
}

export const FLOORS: FloorSpec[] = buildFloors();

export const BAND_ORDER: BandId[] = [
  'podium',
  'lobby',
  'meeting',
  'amenity',
  'guestLow',
  'guestHigh',
  'club',
  'suites',
  'roof',
];

const BAND_LABEL: Record<BandId, string> = {
  podium: 'Podium · L1',
  lobby: 'Lobby · L2',
  meeting: 'Meeting · L3–4',
  amenity: 'Amenity · L5–6',
  guestLow: 'Guest Low · L7–24',
  guestHigh: 'Guest High · L25–38',
  club: 'Club · L39–44',
  suites: 'Suites · L45–49',
  roof: 'Roof · L50',
};

const BAND_TINT: Record<BandId, string> = {
  podium: '#d9a441',
  lobby: '#e0b65c',
  meeting: '#7fb3d5',
  amenity: '#5fd0c5',
  guestLow: '#9db8d2',
  guestHigh: '#8fa9c9',
  club: '#b79ce0',
  suites: '#f0a6c0',
  roof: '#f2e394',
};

export const BANDS: BandSpec[] = BAND_ORDER.map((id) => ({
  id,
  label: BAND_LABEL[id],
  levels: FLOORS.filter((f) => f.band === id).map((f) => f.level),
  tint: BAND_TINT[id],
}));

export function floorByLevel(level: number): FloorSpec | undefined {
  if (!Number.isInteger(level) || level < 1 || level > 50) return undefined;
  return FLOORS[level - 1];
}

export function bandOfLevel(level: number): BandId | undefined {
  return floorByLevel(level)?.band;
}
