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
  | 'steakhouse'
  | 'signatureSuite'
  | 'rooftopLounge';

export interface FloorSpec {
  level: number;
  archetype: ArchetypeId;
  band: BandId;
  label: string;
  heightM: number;
  hero?: HeroSpaceId;
}

const STOREY_M = 3.6;
const LOBBY_HEIGHT_M = STOREY_M * 2;

function meetingLabel(level: number): string {
  return level === 3 ? 'Level 3 · Meeting & Ballroom' : 'Level 4 · Meeting Rooms';
}

function standardGuestLabel(level: number): string {
  return `Level ${level} · Standard Guest Rooms`;
}

function clubLabel(level: number): string {
  return `Level ${level} · Executive Club`;
}

function suiteLabel(level: number): string {
  return `Level ${level} · Signature Suites`;
}

function buildFloors(): FloorSpec[] {
  const floors: FloorSpec[] = [];

  floors.push({
    level: 1,
    archetype: 'lobby',
    band: 'podium',
    label: 'Level 1 · Grand Lobby & Garden Pool',
    heightM: LOBBY_HEIGHT_M,
    hero: 'grandLobby',
  });

  floors.push({
    level: 2,
    archetype: 'lobby',
    band: 'lobby',
    label: 'Level 2 · Lobby Mezzanine',
    heightM: STOREY_M,
  });

  for (const level of [3, 4] as const) {
    floors.push({
      level,
      archetype: 'meeting',
      band: 'meeting',
      label: meetingLabel(level),
      heightM: STOREY_M,
      ...(level === 3 ? { hero: 'ballroom' as const } : {}),
    });
  }

  floors.push({
    level: 5,
    archetype: 'amenity',
    band: 'amenity',
    label: 'Level 5 · Spa, Yoga & Fitness',
    heightM: STOREY_M,
    hero: 'amenitiesDeck',
  });

  floors.push({
    level: 6,
    archetype: 'mechanical',
    band: 'amenity',
    label: 'Level 6 · Mechanical / Transfer',
    heightM: STOREY_M,
  });

  for (let level = 7; level <= 24; level += 1) {
    floors.push({
      level,
      archetype: 'standardGuest',
      band: 'guestLow',
      label: standardGuestLabel(level),
      heightM: STOREY_M,
      ...(level === 12 ? { hero: 'standardRoom' as const } : {}),
    });
  }

  floors.push({
    level: 25,
    archetype: 'amenity',
    band: 'guestHigh',
    label: 'Level 25 · Ember XXV Steakhouse',
    heightM: STOREY_M * 1.5,
    hero: 'steakhouse',
  });

  for (let level = 26; level <= 38; level += 1) {
    floors.push({
      level,
      archetype: 'standardGuest',
      band: 'guestHigh',
      label: standardGuestLabel(level),
      heightM: STOREY_M,
    });
  }

  floors.push({
    level: 39,
    archetype: 'mechanical',
    band: 'club',
    label: 'Level 39 · Mechanical / Transfer',
    heightM: STOREY_M,
  });

  for (let level = 40; level <= 44; level += 1) {
    floors.push({
      level,
      archetype: 'club',
      band: 'club',
      label: clubLabel(level),
      heightM: STOREY_M,
    });
  }

  for (let level = 45; level <= 49; level += 1) {
    floors.push({
      level,
      archetype: 'suite',
      band: 'suites',
      label: suiteLabel(level),
      heightM: STOREY_M,
      ...(level === 47 ? { hero: 'signatureSuite' as const } : {}),
    });
  }

  floors.push({
    level: 50,
    archetype: 'rooftop',
    band: 'roof',
    label: 'Level 50 · Rooftop Skyline Lounge',
    heightM: STOREY_M,
    hero: 'rooftopLounge',
  });

  return floors;
}

export const TOWER_FLOORS: readonly FloorSpec[] = Object.freeze(buildFloors());

export const FLOOR_COUNT = TOWER_FLOORS.length;

export const ALL_ARCHETYPES: readonly ArchetypeId[] = [
  'lobby',
  'meeting',
  'amenity',
  'standardGuest',
  'club',
  'mechanical',
  'suite',
  'rooftop',
] as const;

export const ALL_BANDS: readonly BandId[] = [
  'podium',
  'lobby',
  'meeting',
  'amenity',
  'guestLow',
  'guestHigh',
  'club',
  'suites',
  'roof',
] as const;

/** Expected band per level (locked program D2). */
export function expectedBandForLevel(level: number): BandId {
  if (level === 1) return 'podium';
  if (level === 2) return 'lobby';
  if (level === 3 || level === 4) return 'meeting';
  if (level === 5 || level === 6) return 'amenity';
  if (level >= 7 && level <= 24) return 'guestLow';
  if (level >= 25 && level <= 38) return 'guestHigh';
  if (level >= 39 && level <= 44) return 'club';
  if (level >= 45 && level <= 49) return 'suites';
  if (level === 50) return 'roof';
  throw new Error(`Invalid level: ${level}`);
}