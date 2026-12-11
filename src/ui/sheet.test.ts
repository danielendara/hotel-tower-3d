import { describe, expect, it } from 'vitest';
import { isSheetLayout, sheetBodyHeight, sheetTargetRect, type SheetMetrics } from './sheet';

const base: SheetMetrics = { expanded: true, chromeH: 70, contentH: 900, viewportH: 844 };

describe('sheet geometry', () => {
  it('collapsed sheet has no body, only the chrome', () => {
    const m = { ...base, expanded: false };
    expect(sheetBodyHeight(m)).toBe(0);
    const r = sheetTargetRect(m, 390);
    expect(r.b - r.t).toBe(70);
    expect(r.b).toBe(836);
  });

  it('expanded body is capped at 46% of the viewport minus the chrome', () => {
    expect(sheetBodyHeight(base)).toBeCloseTo(844 * 0.46 - 70, 5);
    const r = sheetTargetRect(base, 390);
    expect(r.b - r.t).toBeCloseTo(844 * 0.46, 5);
  });

  it('short content is not padded up to the cap', () => {
    expect(sheetBodyHeight({ ...base, contentH: 120 })).toBe(120);
  });

  it('never returns a negative body on tiny viewports', () => {
    expect(sheetBodyHeight({ ...base, viewportH: 100 })).toBe(0);
  });

  it('insets the rect from the viewport edges', () => {
    const r = sheetTargetRect(base, 390);
    expect(r.l).toBe(8);
    expect(r.r).toBe(382);
  });

  it('uses the sheet layout at <= 767px only', () => {
    expect(isSheetLayout(390)).toBe(true);
    expect(isSheetLayout(767)).toBe(true);
    expect(isSheetLayout(768)).toBe(false);
  });
});
