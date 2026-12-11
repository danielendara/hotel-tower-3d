import { expect, test } from '@playwright/test';

test.describe('Phase 1 smoke', () => {
  test('loads tower canvas without console errors', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/?debug=1');

    const canvas = page.locator('#tower-canvas');
    await expect(canvas).toBeVisible();

    await page.waitForFunction(() => {
      const fn = window.__towerStats;
      return typeof fn === 'function' && fn().triangles > 0;
    });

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