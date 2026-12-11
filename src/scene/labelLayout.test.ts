// labelLayout.test.ts — Phase 3 room-label placement guarantees.
import { describe, expect, it } from 'vitest';
import { placeLabels, rectsOverlap, type LabelRequest, type Rect } from './labelLayout';

const safe: Rect = { l: 0, t: 0, r: 400, b: 600 };
const plate: Rect = { l: 0, t: 250, r: 400, b: 350 };

function req(id: string, ay: number): LabelRequest {
  return { id, w: 100, h: 22, ax: 200, ay };
}

describe('placeLabels', () => {
  it('keeps labels inside the safe area, off obstacles and off each other', () => {
    const reqs = ['a', 'b', 'c', 'd'].map((id, i) => req(id, 290 + i * 8));
    const chip: Rect = { l: 10, t: 100, r: 160, b: 122 };
    const out = placeLabels(reqs, safe, [plate, chip], 4);
    expect(out.length).toBe(4);
    const rects = out.map((p) => ({ l: p.x, t: p.y, r: p.x + 100, b: p.y + 22 }));
    for (const r of rects) {
      expect(r.l).toBeGreaterThanOrEqual(safe.l);
      expect(r.r).toBeLessThanOrEqual(safe.r);
      expect(r.t).toBeGreaterThanOrEqual(safe.t);
      expect(r.b).toBeLessThanOrEqual(safe.b);
      expect(rectsOverlap(r, plate)).toBe(false);
      expect(rectsOverlap(r, chip)).toBe(false);
    }
    for (let i = 0; i < rects.length; i += 1)
      for (let j = i + 1; j < rects.length; j += 1) expect(rectsOverlap(rects[i]!, rects[j]!)).toBe(false);
  });

  it('drops labels instead of overlapping when there is no room', () => {
    const wall: Rect = { l: 0, t: 0, r: 400, b: 600 };
    expect(placeLabels([req('a', 300)], safe, [wall], 4)).toEqual([]);
    const tiny: Rect = { l: 0, t: 0, r: 50, b: 10 };
    expect(placeLabels([req('a', 5)], tiny, [], 4)).toEqual([]);
  });

  it('prefers the spot nearest the anchor', () => {
    const out = placeLabels([req('a', 300)], safe, [plate], 4);
    const p = out[0]!;
    expect(p.y + 22).toBeLessThanOrEqual(plate.t - 4 + 0.001);
  });
});
