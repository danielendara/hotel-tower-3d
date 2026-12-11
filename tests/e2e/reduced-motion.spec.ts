// reduced-motion.spec.ts — transitions jump to end state, no auto animation.
import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

test('reduced motion: explode + isolate settle instantly and stay correct', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto('/?debug=1');
  await page.waitForFunction(() => window.__tower !== undefined);

  const toggle = page.locator('#drawer-toggle');
  if (await toggle.isVisible() && (await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click();
  }

  await page.locator('#explode').fill('100');
  // No 750ms tween: end state must already hold almost immediately.
  await page.waitForTimeout(300);
  const mode = await page.evaluate(() => window.__tower?.getState().mode);
  expect(mode).toBe('exploded');

  await page.locator('#floor').fill('12');
  await page.waitForTimeout(300);
  const state = await page.evaluate(() => window.__tower?.getState());
  expect(state?.mode).toBe('floorIsolate');
  expect(state?.selectedFloor).toBe(12);
  await expect(page.locator('#floor-info')).toBeVisible();

  // Idle afterwards: no continuous animation frames.
  const a = await page.evaluate(() => window.__tower?.getRenderCount() ?? 0);
  await page.waitForTimeout(1500);
  const b = await page.evaluate(() => window.__tower?.getRenderCount() ?? 0);
  expect(b - a).toBe(0);
  expect(errors).toEqual([]);
});
