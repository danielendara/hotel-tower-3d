import { expect, test } from '@playwright/test';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
] as const;

async function waitForTower(page: import('@playwright/test').Page): Promise<void> {
  await page.goto('/?debug=1');
  await page.waitForFunction(() => {
    const fn = window.__towerStats;
    return typeof fn === 'function' && fn().triangles > 0;
  });
  await page.waitForTimeout(800);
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