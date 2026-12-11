// framing.spec.ts — Blocker 1 regression tests: every isolated floor's cutaway
// must be fully in frame and clear of the HUD, and all 9 band labels must be
// visible in the unobstructed viewport. Runs in both projects (chromium 1440×900,
// mobile 390×844).
import { expect, test, type Page } from '@playwright/test';

const FLOORS = [1, 12, 23, 35, 42, 47, 50];
const BAND_NAMES = [
  'Podium',
  'Lobby',
  'Meeting',
  'Amenity',
  'Guest Low',
  'Guest High',
  'Club',
  'Suites',
  'Roof',
];

async function settle(page: Page, ms = 1600): Promise<void> {
  await page.waitForTimeout(ms);
}

interface HudRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

async function hudRect(page: Page): Promise<HudRect | null> {
  return page.evaluate(() => {
    const hud = document.getElementById('hud');
    if (!hud) return null;
    const r = hud.getBoundingClientRect();
    return { x: r.x, y: r.y, width: r.width, height: r.height };
  });
}

function overlaps(
  a: { x: number; y: number; width: number; height: number },
  b: HudRect,
): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

test.describe('framing: cutaway stays in frame and clear of HUD', () => {
  for (const level of FLOORS) {
    test(`floor ${level} cutaway fully visible, clear of HUD`, async ({ page }) => {
      await page.goto(`/?debug=1#mode=floor&floor=${level}`);
      await page.waitForFunction(() => window.__tower !== undefined);
      await settle(page);

      const ndc = await page.evaluate(() => window.__towerCutawayNdc?.() ?? null);
      expect(ndc, `cutaway NDC for L${level}`).not.toBeNull();
      if (!ndc) return;
      expect(ndc.minX, `L${level} minX`).toBeGreaterThanOrEqual(-0.98);
      expect(ndc.maxX, `L${level} maxX`).toBeLessThanOrEqual(0.98);
      expect(ndc.minY, `L${level} minY`).toBeGreaterThanOrEqual(-0.98);
      expect(ndc.maxY, `L${level} maxY`).toBeLessThanOrEqual(0.98);

      const screen = await page.evaluate(() => window.__towerCutawayScreenRect?.() ?? null);
      expect(screen, `cutaway screen rect for L${level}`).not.toBeNull();
      if (!screen) return;
      const hud = await hudRect(page);
      const canvas = await page.locator('#tower-canvas').boundingBox();
      expect(canvas).not.toBeNull();
      if (!canvas) return;
      // Fully inside the canvas…
      expect(screen.x, `L${level} screen x`).toBeGreaterThanOrEqual(canvas.x - 1);
      expect(screen.y, `L${level} screen y`).toBeGreaterThanOrEqual(canvas.y - 1);
      expect(screen.x + screen.width, `L${level} screen right`).toBeLessThanOrEqual(
        canvas.x + canvas.width + 1,
      );
      expect(screen.y + screen.height, `L${level} screen bottom`).toBeLessThanOrEqual(
        canvas.y + canvas.height + 1,
      );
      // …and not covered by the HUD panel/drawer.
      if (hud && hud.width > 0 && hud.height > 0) {
        expect(overlaps(screen, hud), `L${level} cutaway overlaps HUD`).toBe(false);
      }
    });
  }

  test('exploded: all 9 band labels visible and clear of HUD', async ({ page }) => {
    await page.goto('/?debug=1#mode=exploded&explode=1');
    await page.waitForFunction(() => window.__tower !== undefined);
    await settle(page);

    const chips = page.locator('.band-chip:not([hidden])');
    await expect(chips).toHaveCount(9);
    for (const name of BAND_NAMES) {
      await expect(page.locator('.band-chip:not([hidden])', { hasText: name }).first()).toBeVisible();
    }

    const hud = await hudRect(page);
    const canvas = await page.locator('#tower-canvas').boundingBox();
    expect(canvas).not.toBeNull();
    if (!canvas) return;
    const boxes = await page.locator('.band-chip:not([hidden])').evaluateAll((els) =>
      els.map((el) => {
        const r = el.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
      }),
    );
    expect(boxes).toHaveLength(9);
    for (const box of boxes) {
      expect(box.x, 'chip left in canvas').toBeGreaterThanOrEqual(canvas.x - 1);
      expect(box.y, 'chip top in canvas').toBeGreaterThanOrEqual(canvas.y - 1);
      expect(box.x + box.width, 'chip right in canvas').toBeLessThanOrEqual(canvas.x + canvas.width + 1);
      expect(box.y + box.height, 'chip bottom in canvas').toBeLessThanOrEqual(
        canvas.y + canvas.height + 1,
      );
      if (hud && hud.width > 0 && hud.height > 0) {
        expect(overlaps(box, hud), 'chip overlaps HUD').toBe(false);
      }
    }
  });
});
