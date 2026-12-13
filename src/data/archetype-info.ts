// archetype-info.ts — Phase 2 presentation data keyed by locked archetype.
// Rooms are theoretical key counts; features feed the floor info panel.
import { roomPlan } from './room-plan';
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
    features: ['15 m garden pool', 'Self check-in kiosks', 'Nine-seat lobby bar'],
  },
  meeting: {
    id: 'meeting',
    code: 'MT',
    name: 'Meeting & Ballroom',
    description: 'Conference rooms and banquet hall with pre-function lobby.',
    rooms: 0,
    features: ['Ballroom video wall', 'Conference displays', 'Tabletop controls'],
  },
  amenity: {
    id: 'amenity',
    code: 'AM',
    name: 'Spa, Yoga & Fitness',
    description: 'Amenities deck with yoga, spa treatment rooms and fitness hall.',
    rooms: 0,
    features: ['Yoga studio · Pool on L1', 'Spa treatment rooms', 'Cardio and strength training'],
  },
  standardGuest: {
    id: 'standardGuest',
    code: 'GR',
    name: 'Standard Guest Rooms',
    description: 'Double-loaded corridor with 16 keys per floor around a central core.',
    rooms: 16,
    features: ['16 keys per floor', 'Keyless entry', 'Window seats and charging pads'],
  },
  club: {
    id: 'club',
    code: 'CL',
    name: 'Executive Club Floors',
    description: 'Club-level keys with reading tables and a library at the ends of each floor.',
    rooms: 12,
    features: ['12 keys per floor', 'Smart room controls', 'Reading tables and library'],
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
    description: 'Large suites with living rooms, dining and panoramic views.',
    rooms: 6,
    features: ['6 suites per floor', 'Family sofa beds', 'Spa baths and private dining'],
  },
  rooftop: {
    id: 'rooftop',
    code: 'RF',
    name: 'Rooftop Skyline Lounge',
    description: 'Open-air skyline lounge with bar, terrace and crown parapet.',
    rooms: 0,
    features: ['Skyline bar', 'Two fire pits and curved seating', 'City viewing scopes'],
  },
};

const MEZZANINE: ArchetypeInfo = {
  ...ARCHETYPE_INFO.lobby,
  name: 'Lobby Mezzanine',
  features: ['Curved lounge seating', 'Cafe tables', 'Digital directories'],
};

const CONFERENCE: ArchetypeInfo = {
  ...ARCHETYPE_INFO.meeting,
  name: 'Meeting Rooms',
  features: ['10 round and square meeting tables', 'Conference displays', 'Tabletop controls'],
};

const STEAKHOUSE: ArchetypeInfo = {
  id: 'amenity',
  code: 'ST',
  name: 'Ember XXV Steakhouse',
  description: 'A glazed show kitchen and panoramic tables 90 m above the street.',
  rooms: 0,
  features: ['Hotel guests and city diners welcome', 'Ribeye at the chef’s counter', 'Piano lounge · Two private dining tables'],
};

export function floorInfoFor(floor: FloorSpec): ArchetypeInfo {
  if (floor.hero === 'steakhouse') return STEAKHOUSE;
  if (floor.archetype === 'lobby' && !floor.hero) return MEZZANINE;
  if (floor.archetype === 'meeting' && !floor.hero) return CONFERENCE;
  const info = ARCHETYPE_INFO[floor.archetype];
  if (floor.archetype === 'standardGuest' || floor.archetype === 'club') {
    const { twoBeds, links, type } = roomPlan(floor);
    const doubles = twoBeds.length * 2;
    const mix = `${info.rooms - doubles} king · ${doubles} ${type}` +
      (links.length ? ` · ${links.length * 2} connecting pairs` : '');
    return { ...info, features: [mix, ...info.features.slice(1)] };
  }
  return info;
}
