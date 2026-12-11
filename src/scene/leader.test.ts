import { describe, expect, it } from 'vitest';
import { nearestPointOnRect, planLeader, segmentHitsRect } from './leader';

const box = { l: 100, t: 100, r: 200, b: 120 };

describe('leader geometry', () => {
  it('finds the nearest point on a rect (clamped)', () => {
    expect(nearestPointOnRect(box, 150, 300)).toEqual({ x: 150, y: 120 });
    expect(nearestPointOnRect(box, 0, 0)).toEqual({ x: 100, y: 100 });
    expect(nearestPointOnRect(box, 150, 110)).toEqual({ x: 150, y: 110 });
  });

  it('detects a segment crossing a rect and one that misses', () => {
    expect(segmentHitsRect({ x1: 0, y1: 110, x2: 300, y2: 110 }, box)).toBe(true);
    expect(segmentHitsRect({ x1: 0, y1: 50, x2: 300, y2: 50 }, box)).toBe(false);
    expect(segmentHitsRect({ x1: 150, y1: 0, x2: 150, y2: 90 }, box)).toBe(false);
  });

  it('a segment that only touches the box edge does not count as crossing', () => {
    expect(segmentHitsRect({ x1: 150, y1: 120, x2: 150, y2: 300 }, box)).toBe(false);
  });

  it('draws a leader from the label edge to the anchor', () => {
    const l = planLeader(box, 150, 220, []);
    expect(l).toEqual({ x1: 150, y1: 120, x2: 150, y2: 220 });
  });

  it('skips leaders that are too short (anchor at or beside the label)', () => {
    expect(planLeader(box, 150, 110, [])).toBeNull();
    expect(planLeader(box, 150, 125, [])).toBeNull();
  });

  it('skips a leader that would cross another box', () => {
    const blocker = { l: 120, t: 150, r: 180, b: 170 };
    expect(planLeader(box, 150, 220, [blocker])).toBeNull();
    expect(planLeader(box, 150, 220, [{ l: 300, t: 150, r: 340, b: 170 }])).not.toBeNull();
  });
});
