// archetype-info.ts — Phase 2 presentation data keyed by locked archetype.
// Rooms are theoretical key counts; features feed the floor info panel.
import type { ArchetypeId, FloorSpec } from './tower-manifest';

export interface ArchetypeInfo {
  id: ArchetypeId;
  name: string;
  /** Short text badge so the archetype never relies on colour alone. */
  code: string;
  description: string;
  rooms: number;
  features: string[];
}

export const ARCHETYPE_INFO: Record<ArchetypeId, ArchetypeInfo> = {
  lobby: {
    id: 'lobby',
    code: 'LB',
    name: 'Grand Lobby',
    description: 'Double-height arrival hall with mezzanine and lobby bar.',
    rooms: 0,
    features: ['Double-height atrium', 'Self check-in kiosks', 'Backlit lobby bar'],
  },
  meeting: {
    id: 'meeting',
    code: 'MT',
    name: 'Meeting & Ballroom',
    description: 'Conference rooms and column-free ballroom with pre-function lobby.',
    rooms: 0,
    features: ['Ballroom video wall', 'Conference displays', 'Tabletop controls'],
  },
  amenity: {
    id: 'amenity',
    code: 'AM',
    name: 'Pool, Spa & Fitness',
    description: 'Amenities deck with pool, spa treatment rooms and fitness hall.',
    rooms: 0,
    features: ['25 m lap pool', 'Spa treatment rooms', 'Connected treadmills'],
  },
  standardGuest: {
    id: 'standardGuest',
    code: 'GR',
    name: 'Standard Guest Rooms',
    description: 'Double-loaded corridor with 16 keys per floor around a central core.',
    rooms: 16,
    features: ['16 keys per floor', 'Keyless entry', 'Art displays and charging pads'],
  },
  club: {
    id: 'club',
    code: 'CL',
    name: 'Executive Club Floors',
    description: 'Club-level keys with a shared lounge on each floor.',
    rooms: 12,
    features: ['12 keys per floor', 'Smart room controls', 'Club lounge and library'],
  },
  mechanical: {
    id: 'mechanical',
    code: 'MX',
    name: 'Mechanical / Transfer',
    description: 'Plant level with air handling, water storage and structural transfer.',
    rooms: 0,
    features: ['Air handling plant', 'Water storage', 'Equipment monitoring panels'],
  },
  suite: {
    id: 'suite',
    code: 'SU',
    name: 'Signature Suites',
    description: 'Large suites with living rooms, dining and wraparound terraces.',
    rooms: 6,
    features: ['6 suites per floor', 'Twin media walls', 'Spa baths and private dining'],
  },
  rooftop: {
    id: 'rooftop',
    code: 'RF',
    name: 'Rooftop Skyline Lounge',
    description: 'Open-air skyline lounge with bar, kitchen and crown parapet.',
    rooms: 0,
    features: ['Skyline bar', 'Louvred terrace and fire pit', 'City viewing scopes'],
  },
};

const MEZZANINE: ArchetypeInfo = {
  ...ARCHETYPE_INFO.lobby,
  name: 'Lobby Mezzanine',
  features: ['Lounge seating', 'Cafe tables', 'Digital directories'],
};

const CONFERENCE: ArchetypeInfo = {
  ...ARCHETYPE_INFO.meeting,
  name: 'Meeting Rooms',
  features: ['12 boardrooms', 'Conference displays', 'Tabletop controls'],
};

const STEAKHOUSE: ArchetypeInfo = {
  id: 'amenity',
  code: 'ST',
  name: 'Ember XXV Steakhouse',
  description: 'An open hearth and panoramic tables 90 m above the street.',
  rooms: 0,
  features: ['Hotel guests and city diners welcome', 'Oak-fired ribeye at the chef’s counter', 'Skyline booths · Private dining for eight'],
};

export function floorInfoFor(floor: FloorSpec): ArchetypeInfo {
  if (floor.hero === 'steakhouse') return STEAKHOUSE;
  if (floor.archetype === 'lobby' && !floor.hero) return MEZZANINE;
  if (floor.archetype === 'meeting' && !floor.hero) return CONFERENCE;
  return ARCHETYPE_INFO[floor.archetype];
}
