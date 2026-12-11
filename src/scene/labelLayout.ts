// labelLayout.ts — Phase 3 pure room-label placement (pixel space, no DOM).
// Each label is placed at the free spot nearest its anchor that lies inside
// the safe viewport and overlaps neither an obstacle (cutaway plate, band
// chips) nor a previously placed label. Labels with no free spot are dropped
// rather than overlapped.
export interface Rect {
  l: number;
  t: number;
  r: number;
  b: number;
}

export interface LabelRequest {
  id: string;
  w: number;
  h: number;
  /** Anchor in the same pixel space as `safe`. */
  ax: number;
  ay: number;
}

export interface LabelPlacement {
  id: string;
  x: number;
  y: number;
}

export function rectsOverlap(a: Rect, b: Rect, gap = 0): boolean {
  return a.l < b.r + gap && a.r > b.l - gap && a.t < b.b + gap && a.b > b.t - gap;
}

const STEPS = 6;

export function placeLabels(
  requests: readonly LabelRequest[],
  safe: Rect,
  obstacles: readonly Rect[],
  gap = 4,
): LabelPlacement[] {
  const placed: Rect[] = [];
  const out: LabelPlacement[] = [];
  for (const req of requests) {
    const minX = safe.l + 2;
    const maxX = safe.r - 2 - req.w;
    const minY = safe.t + 2;
    const maxY = safe.b - 2 - req.h;
    if (maxX < minX || maxY < minY) continue;
    const clampX = (x: number): number => Math.min(maxX, Math.max(minX, x));
    const clampY = (y: number): number => Math.min(maxY, Math.max(minY, y));

    const xs = new Set<number>([clampX(req.ax - req.w / 2), minX, maxX]);
    const ys = new Set<number>([clampY(req.ay - req.h / 2), minY, maxY]);
    for (const o of [...obstacles, ...placed]) {
      xs.add(clampX(o.l - gap - req.w));
      xs.add(clampX(o.r + gap));
      for (let k = 0; k <= STEPS; k += 1) {
        ys.add(clampY(o.t - gap - req.h - k * (req.h + gap)));
        ys.add(clampY(o.b + gap + k * (req.h + gap)));
      }
    }

    let best: { x: number; y: number; cost: number } | null = null;
    for (const x of xs) {
      for (const y of ys) {
        const rect: Rect = { l: x, t: y, r: x + req.w, b: y + req.h };
        if (obstacles.some((o) => rectsOverlap(rect, o, gap))) continue;
        if (placed.some((o) => rectsOverlap(rect, o, gap))) continue;
        const dx = x + req.w / 2 - req.ax;
        const dy = y + req.h / 2 - req.ay;
        const cost = dx * dx + dy * dy;
        if (!best || cost < best.cost) best = { x, y, cost };
      }
    }
    if (!best) continue;
    placed.push({ l: best.x, t: best.y, r: best.x + req.w, b: best.y + req.h });
    out.push({ id: req.id, x: best.x, y: best.y });
  }
  return out;
}
