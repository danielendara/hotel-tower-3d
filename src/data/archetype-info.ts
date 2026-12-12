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
    features: ['Double-height atrium', 'Reception desks', 'Lobby bar'],
  },
  meeting: {
    id: 'meeting',
    code: 'MT',
    name: 'Meeting & Ballroom',
    description: 'Conference rooms and column-free ballroom with pre-function lobby.',
    rooms: 0,
    features: ['Grand ballroom', 'Breakout rooms', 'Pre-function lobby'],
  },
  amenity: {
    id: 'amenity',
    code: 'AM',
    name: 'Pool, Spa & Fitness',
    description: 'Amenities deck with pool, spa treatment rooms and fitness hall.',
    rooms: 0,
    features: ['25 m lap pool', 'Spa & sauna', 'Fitness hall'],
  },
  standardGuest: {
    id: 'standardGuest',
    code: 'GR',
    name: 'Standard Guest Rooms',
    description: 'Double-loaded corridor with 16 keys per floor around a central core.',
    rooms: 16,
    features: ['16 keys per floor', 'Double-loaded corridor', 'Corner accessible rooms'],
  },
  club: {
    id: 'club',
    code: 'CL',
    name: 'Executive Club Floors',
    description: 'Club-level keys with a shared lounge on each floor.',
    rooms: 12,
    features: ['12 keys per floor', 'Club lounge', 'Quiet work library'],
  },
  mechanical: {
    id: 'mechanical',
    code: 'MX',
    name: 'Mechanical / Transfer',
    description: 'Plant level with air handling, water storage and structural transfer.',
    rooms: 0,
    features: ['Air handling plant', 'Water storage', 'Structural transfer'],
  },
  suite: {
    id: 'suite',
    code: 'SU',
    name: 'Signature Suites',
    description: 'Large suites with living rooms, dining and wraparound terraces.',
    rooms: 6,
    features: ['6 suites per floor', 'Wraparound terraces', 'Private dining rooms'],
  },
  rooftop: {
    id: 'rooftop',
    code: 'RF',
    name: 'Rooftop Skyline Lounge',
    description: 'Open-air skyline lounge with bar, kitchen and crown parapet.',
    rooms: 0,
    features: ['Skyline bar', 'Event terrace', 'Crown parapet'],
  },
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
  return floor.hero === 'steakhouse' ? STEAKHOUSE : ARCHETYPE_INFO[floor.archetype];
}
