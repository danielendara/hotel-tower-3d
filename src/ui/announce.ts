// announce.ts — Phase 4 text for the single aria-live status region (pure).
import { ARCHETYPE_INFO } from '../data/archetype-info';
import { TOWER_FLOORS } from '../data/tower-manifest';
import type { ViewState } from '../mode-state';
import type { Lighting } from '../scene-state';

export function floorAnnouncement(level: number): string {
  const spec = TOWER_FLOORS[level - 1];
  if (!spec) return `Level ${level} selected.`;
  const info = ARCHETYPE_INFO[spec.archetype];
  const keys = info.rooms === 0 ? 'no guest keys' : `about ${info.rooms} keys`;
  return `Level ${level} selected: ${info.name} (${info.code}), ${keys}, theoretical.`;
}

/** Announce mode changes and floor selection; explode-slider drags stay silent. */
export function viewAnnouncement(prev: ViewState, next: ViewState): string | null {
  if (next.mode === 'floorIsolate' && next.selectedFloor !== null) {
    if (prev.mode !== 'floorIsolate' || prev.selectedFloor !== next.selectedFloor) {
      return floorAnnouncement(next.selectedFloor);
    }
    return null;
  }
  if (prev.mode === next.mode) return null;
  if (next.mode === 'exploded') return 'Exploded view. Bands separated; floor labels shown.';
  return 'Overview. Tower closed.';
}

export function lightingAnnouncement(l: Lighting): string {
  return l === 'dusk' ? 'Dusk lighting on.' : 'Day lighting on.';
}

export const CONTEXT_LOST_MESSAGE = '3D view paused: the graphics context was lost. Waiting for it to recover.';
export const CONTEXT_RESTORED_MESSAGE = '3D view restored. Your view has been kept.';
export const CONTEXT_FALLBACK_MESSAGE =
  '3D view could not be recovered. Showing a static tower poster and floor list instead.';
