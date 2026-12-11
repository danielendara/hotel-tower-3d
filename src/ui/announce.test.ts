import { describe, expect, it } from 'vitest';
import { INITIAL_STATE, type ViewState } from '../mode-state';
import { floorAnnouncement, lightingAnnouncement, viewAnnouncement } from './announce';
import { TOWER_FLOORS } from '../data/tower-manifest';
import { ARCHETYPE_INFO } from '../data/archetype-info';

const exploded: ViewState = { mode: 'exploded', explodeT: 1, selectedFloor: null };
const floor = (n: number): ViewState => ({ mode: 'floorIsolate', explodeT: 1, selectedFloor: n });

describe('announcements', () => {
  it('names the archetype and its text code for a floor', () => {
    expect(floorAnnouncement(23)).toBe('Level 23 selected: Standard Guest Rooms (GR), about 16 keys, theoretical.');
    expect(floorAnnouncement(1)).toContain('Grand Lobby (LB)');
    expect(floorAnnouncement(1)).toContain('no guest keys');
  });

  it('announces every floor with a non-empty archetype name', () => {
    for (const f of TOWER_FLOORS) expect(floorAnnouncement(f.level)).toContain(ARCHETYPE_INFO[f.archetype].name);
  });

  it('announces mode changes', () => {
    expect(viewAnnouncement(INITIAL_STATE, exploded)).toMatch(/^Exploded view/);
    expect(viewAnnouncement(exploded, INITIAL_STATE)).toMatch(/^Overview/);
    expect(viewAnnouncement(floor(5), exploded)).toMatch(/^Exploded view/);
  });

  it('announces floor selection and each floor step, not repeats', () => {
    expect(viewAnnouncement(exploded, floor(12))).toContain('Level 12 selected');
    expect(viewAnnouncement(floor(12), floor(13))).toContain('Level 13 selected');
    expect(viewAnnouncement(floor(12), floor(12))).toBeNull();
  });

  it('stays silent for explode-slider drags within a mode', () => {
    expect(viewAnnouncement(exploded, { ...exploded, explodeT: 0.6 })).toBeNull();
    expect(viewAnnouncement(floor(4), { ...floor(4), explodeT: 0.7 })).toBeNull();
  });

  it('announces lighting', () => {
    expect(lightingAnnouncement('dusk')).toBe('Dusk lighting on.');
    expect(lightingAnnouncement('day')).toBe('Day lighting on.');
  });
});
