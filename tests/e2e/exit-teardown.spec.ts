// exit-teardown.spec.ts — leaving floor isolation must tear the interior down on
// the 750 ms tween deadline, independent of requestAnimationFrame cadence.
import { expect, test } from '@playwright/test';

test('leaving a floor tears the interior down on the 750 ms deadline even when rAF is starved', async ({ page }) => {
  await page.addInitScript(() => {
    const w = window as unknown as { __stallRaf?: boolean };
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb: FrameRequestCallback): number => {
      if (w.__stallRaf) return window.setTimeout(() => cb(performance.now()), 2500);
      return raf(cb);
    };
  });
  await page.goto('/?debug=1#mode=floor&floor=12');
  await page.waitForFunction(() => window.__tower !== undefined);
  await page.waitForTimeout(1500);
  expect((await page.evaluate(() => window.__tower!.getEnvironment())).heroMeshCount).toBe(1);
  expect((await page.evaluate(() => window.__tower!.getDisplayed())).slide).toBe(1);

  await page.evaluate(() => {
    (window as unknown as { __stallRaf: boolean }).__stallRaf = true;
  });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1000);
  expect((await page.evaluate(() => window.__tower!.getEnvironment())).heroMeshCount).toBe(0);
  expect((await page.evaluate(() => window.__tower!.getDisplayed())).slide).toBe(0);
  expect(await page.locator('.room-label:not([hidden])').count()).toBe(0);
  await page.evaluate(() => {
    (window as unknown as { __stallRaf: boolean }).__stallRaf = false;
  });
});
