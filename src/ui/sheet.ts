// sheet.ts — Phase 4 mobile bottom-sheet geometry (pure, no DOM).
// The sheet animates its height, so camera/label framing must use the
// *target* geometry, never the mid-transition rect.

/** Matches the `max-width` media query for the mobile layout in styles.css. */
export const SHEET_MAX_VIEWPORT_WIDTH = 767;
/** Mobile sheet never grows beyond this fraction of the viewport height. */
export const SHEET_MAX_FRACTION = 0.46;
/** Gap between the sheet and the viewport edge (CSS: bottom/left/right 8px). */
export const SHEET_INSET_PX = 8;

export interface SheetMetrics {
  expanded: boolean;
  /** Toggle bar + sheet padding + border: the part that never collapses. */
  chromeH: number;
  /** Full height of the body content (scrollHeight). */
  contentH: number;
  viewportH: number;
}

/** Height the scrollable body should settle at. */
export function sheetBodyHeight(m: SheetMetrics): number {
  if (!m.expanded) return 0;
  const room = Math.max(0, m.viewportH * SHEET_MAX_FRACTION - m.chromeH);
  return Math.max(0, Math.min(m.contentH, room));
}

export interface PxRect {
  l: number;
  t: number;
  r: number;
  b: number;
}

/** Target screen rect of the sheet in viewport coordinates. */
export function sheetTargetRect(m: SheetMetrics, viewportW: number): PxRect {
  const height = m.chromeH + sheetBodyHeight(m);
  const bottom = m.viewportH - SHEET_INSET_PX;
  return { l: SHEET_INSET_PX, r: viewportW - SHEET_INSET_PX, t: bottom - height, b: bottom };
}

export function isSheetLayout(viewportW: number): boolean {
  return viewportW <= SHEET_MAX_VIEWPORT_WIDTH;
}
