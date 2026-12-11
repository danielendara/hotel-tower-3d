import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
] as const;

interface LayoutMetrics {
  canvasClientH: number;
  canvasRectH: number;
  canvasAttrH: number;
  scrollH: number;
  innerH: number;
  bottom: number;
}

async function waitForTower(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/?debug=1');
  await page.waitForFunction(() => {
    const fn = window.__towerStats;
    return typeof fn === 'function' && fn().triangles > 0;
  });
  await page.waitForTimeout(800);
}

async function readLayout(page: import('@playwright/test').Page): Promise<LayoutMetrics> {
  return page.evaluate(() => {
    const c = document.getElementById('tower-canvas');
    const innerH = window.innerHeight;
    const rect = c?.getBoundingClientRect();
    return {
      canvasClientH: c?.clientHeight ?? 0,
      canvasRectH: rect?.height ?? 0,
      canvasAttrH: c instanceof HTMLCanvasElement ? c.height : 0,
      scrollH: document.documentElement.scrollHeight,
      innerH,
      bottom: rect?.bottom ?? 0,
    };
  });
}

async function readNdc(page: import('@playwright/test').Page): Promise<{
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  corners: Array<{ x: number; y: number; z: number }>;
} | null> {
  return page.evaluate(() => window.__towerNdcExtents?.() ?? null);
}

async function expectTowerInFrame(page: import('@playwright/test').Page): Promise<void> {
  const ndc = await readNdc(page);
  expect(ndc).not.toBeNull();
  if (!ndc) return;
  expect(ndc.minX).toBeGreaterThanOrEqual(-1);
  expect(ndc.maxX).toBeLessThanOrEqual(1);
  expect(ndc.minY).toBeGreaterThanOrEqual(-1);
  expect(ndc.maxY).toBeLessThanOrEqual(1);
  for (const corner of ndc.corners) {
    expect(corner.x).toBeGreaterThanOrEqual(-1);
    expect(corner.x).toBeLessThanOrEqual(1);
    expect(corner.y).toBeGreaterThanOrEqual(-1);
    expect(corner.y).toBeLessThanOrEqual(1);
  }
}

function expectLayoutStable(baseline: LayoutMetrics, after: LayoutMetrics): void {
  expect(Math.abs(after.canvasRectH - baseline.canvasRectH)).toBeLessThanOrEqual(1);
  expect(Math.abs(after.canvasClientH - baseline.canvasClientH)).toBeLessThanOrEqual(1);
  expect(after.scrollH).toBeLessThanOrEqual(after.innerH + 1);
  expect(after.bottom).toBeLessThanOrEqual(after.innerH + 1);
}

test.describe('Phase 1 smoke', () => {
  test('loads tower canvas without console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await waitForTower(page);

    const canvas = page.locator('#tower-canvas');
    await expect(canvas).toBeVisible();

    const stats = await page.evaluate(() => window.__towerStats?.());
    expect(stats?.calls).toBeLessThan(40);
    expect(stats?.triangles).toBeLessThan(250_000);

    const blank = await page.evaluate(() => {
      const c = document.getElementById('tower-canvas');
      if (!(c instanceof HTMLCanvasElement)) return true;
      const gl = c.getContext('webgl2');
      if (!gl) return true;
      const px = new Uint8Array(4);
      const x = Math.floor(c.width / 2);
      const y = Math.floor(c.height / 2);
      gl.readPixels(x, y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const bg = [232, 238, 245];
      const dr = Math.abs(px[0]! - bg[0]!);
      const dg = Math.abs(px[1]! - bg[1]!);
      const db = Math.abs(px[2]! - bg[2]!);
      return dr + dg + db < 12;
    });
    expect(blank).toBe(false);

    expect(errors).toEqual([]);
  });

  for (const vp of VIEWPORTS) {
    test(`A2: tower fully in frame at zoom extremes (${vp.name})`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await waitForTower(page);

      for (const which of ['min', 'max'] as const) {
        const result = await page.evaluate((limit) => {
          const apply = window.__towerApplyZoomLimit;
          if (!apply) return null;
          return apply(limit);
        }, which);

        expect(result).not.toBeNull();
        expect(result?.fullyInView).toBe(true);
        expect(result?.cameraY).toBeGreaterThan(0);

        const { ndc } = result!;
        for (const corner of ndc.corners) {
          expect(corner.x).toBeGreaterThanOrEqual(-1);
          expect(corner.x).toBeLessThanOrEqual(1);
          expect(corner.y).toBeGreaterThanOrEqual(-1);
          expect(corner.y).toBeLessThanOrEqual(1);
        }

        if (which === 'min') {
          expect(result!.distance).toBeGreaterThanOrEqual(result!.minDistance * 0.995);
          expect(result!.distance).toBeLessThanOrEqual(result!.minDistance * 1.01);
        } else {
          expect(result!.distance).toBeGreaterThanOrEqual(result!.maxDistance * 0.98);
          expect(result!.distance).toBeLessThanOrEqual(result!.maxDistance * 1.02);
        }
      }
    });
  }

  for (const vp of VIEWPORTS) {
    test(`A2: real wheel and keyboard zoom keeps canvas stable (${vp.name})`, async ({
      page,
    }) => {
      test.setTimeout(120_000);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await waitForTower(page);

      const baseline = await readLayout(page);
      expect(baseline.scrollH).toBeLessThanOrEqual(baseline.innerH + 1);
      await expectTowerInFrame(page);

      const canvas = page.locator('#tower-canvas');
      const box = await canvas.boundingBox();
      expect(box).not.toBeNull();
      if (!box) return;

      const settle = async (): Promise<void> => {
        await page.waitForTimeout(350);
      };

      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      for (let i = 0; i < 8; i += 1) {
        await page.mouse.wheel(0, -150);
      }
      await settle();
      expectLayoutStable(baseline, await readLayout(page));
      await expectTowerInFrame(page);

      for (let i = 0; i < 10; i += 1) {
        await page.mouse.wheel(0, 150);
      }
      await settle();
      expectLayoutStable(baseline, await readLayout(page));
      await expectTowerInFrame(page);

      // Focus without clicking: since Phase 2 a canvas click isolates the
      // floor under the cursor, which would (by design) leave overview mode.
      await canvas.focus();
      for (let i = 0; i < 6; i += 1) {
        await page.keyboard.press('Shift+Equal');
      }
      await settle();
      expectLayoutStable(baseline, await readLayout(page));
      await expectTowerInFrame(page);

      for (let i = 0; i < 6; i += 1) {
        await page.keyboard.press('Minus');
      }
      await settle();
      expectLayoutStable(baseline, await readLayout(page));
      await expectTowerInFrame(page);
    });
  }

  test('no-WebGL fallback shows poster and 50 floors', async ({ page }) => {
    await page.goto('/?nowebgl=1');
    await expect(page.locator('.poster-svg')).toBeVisible();
    await expect(page.locator('.floor-list li')).toHaveCount(50);
    await expect(page.locator('#tower-canvas.is-hidden')).toBeAttached();
  });

  test('reduced motion disables damping', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/?debug=1');
    await page.waitForFunction(() => typeof window.__towerStats === 'function');
    const damping = await page.evaluate(() => window.__towerStats?.().damping);
    expect(damping).toBe(false);
  });
});