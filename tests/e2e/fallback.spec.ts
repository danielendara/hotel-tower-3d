// fallback.spec.ts — no-WebGL path lists all 50 floors as HTML.
import { expect, test } from '@playwright/test';

test('no-WebGL fallback shows the static 50-floor list', async ({ page }) => {
  await page.goto('/?forceFallback=1');
  await page.waitForFunction(() => (window as unknown as { __tower?: unknown }).__tower !== undefined);
  await expect(page.locator('#fallback')).toBeVisible();
  expect(await page.locator('#floor-list li').count()).toBe(50);
  await expect(page.locator('#floor-list')).toContainText('Level 23');
  await expect(page.locator('#scene')).toBeHidden();
});
