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
      // A closest free rectangle either aligns with the anchor or touches
      // the viewport or a blocker. Already placed labels are blockers too.
      ys.add(clampY(o.t - gap - req.h));
      ys.add(clampY(o.b + gap));
    }

    let best: { x: number; y: number; cost: number } | null = null;
    const rect = { l: 0, t: 0, r: 0, b: 0 };
    for (const x of xs) {
      const dx = x + req.w / 2 - req.ax;
      if (best && dx * dx >= best.cost) continue;
      rect.l = x;
      rect.r = x + req.w;
      for (const y of ys) {
        const dy = y + req.h / 2 - req.ay;
        const cost = dx * dx + dy * dy;
        if (best && cost >= best.cost) continue;
        rect.t = y;
        rect.b = y + req.h;
        if (obstacles.some(o => rectsOverlap(rect, o, gap))) continue;
        if (placed.some(o => rectsOverlap(rect, o, gap))) continue;
        best = { x, y, cost };
      }
    }
    if (!best) continue;
    placed.push({ l: best.x, t: best.y, r: best.x + req.w, b: best.y + req.h });
    out.push({ id: req.id, x: best.x, y: best.y });
  }
  return out;
}
