// leader.ts — Phase 4 pure leader-line geometry for room labels.
// A leader runs from the nearest point on the label box to the room anchor.
// It is drawn only when it is long enough to matter and crosses no other box.
import type { Rect } from './labelLayout';

export interface Leader {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/** Closest point of `r` to (px, py). */
export function nearestPointOnRect(r: Rect, px: number, py: number): { x: number; y: number } {
  return { x: Math.min(r.r, Math.max(r.l, px)), y: Math.min(r.b, Math.max(r.t, py)) };
}

/** Liang–Barsky: does the segment pass through the open interior of `r`? */
export function segmentHitsRect(s: Leader, r: Rect): boolean {
  const dx = s.x2 - s.x1;
  const dy = s.y2 - s.y1;
  let t0 = 0;
  let t1 = 1;
  const clip = (p: number, q: number): boolean => {
    if (p === 0) return q > 0;
    const t = q / p;
    if (p < 0) {
      if (t > t1) return false;
      if (t > t0) t0 = t;
    } else {
      if (t < t0) return false;
      if (t < t1) t1 = t;
    }
    return true;
  };
  const inside =
    clip(-dx, s.x1 - r.l) && clip(dx, r.r - s.x1) && clip(-dy, s.y1 - r.t) && clip(dy, r.b - s.y1);
  return inside && t1 - t0 > 1e-6;
}

export const MIN_LEADER_PX = 10;

/**
 * Leader for `label`, or null when the anchor is already at/inside the label,
 * the line would be shorter than MIN_LEADER_PX, or it crosses any `others` box.
 */
export function planLeader(label: Rect, ax: number, ay: number, others: readonly Rect[]): Leader | null {
  const p = nearestPointOnRect(label, ax, ay);
  const len = Math.hypot(ax - p.x, ay - p.y);
  if (len < MIN_LEADER_PX) return null;
  const leader: Leader = { x1: p.x, y1: p.y, x2: ax, y2: ay };
  return others.some((o) => segmentHitsRect(leader, o)) ? null : leader;
}
