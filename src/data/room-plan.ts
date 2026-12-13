import type { FloorSpec } from './tower-manifest';

// Repeat the same bays vertically so the room mix and paired openings are
// predictable. Indexes run left to right in each of the two room rows.
export function roomPlan(floor: FloorSpec) {
  const club = floor.archetype === 'club';
  const high = floor.band === 'guestHigh';
  const paired = club || floor.level % 2 === 0;
  const twoBeds = club ? [1, 4] : high ? [0, 2, 5, 7] : [2, 5];
  const links = !paired ? [] : club ? [2, 4] : [2, 6];
  return { twoBeds, links, type: club || high ? 'double queen' : 'twin' };
}
