// fallback.spec.ts — Phase 2 keeps the Phase 1 no-WebGL path: static poster
// plus the full 50-floor list generated from the manifest.
import { expect, test } from '@playwright/test';

test('no-WebGL fallback shows poster and 50 floors', async ({ page }) => {
  await page.goto('/?nowebgl=1');
  await expect(page.locator('.poster-svg')).toBeVisible();
  await expect(page.locator('.floor-list li')).toHaveCount(50);
  await expect(page.locator('.floor-list')).toContainText('Level 23');
  await expect(page.locator('#tower-canvas.is-hidden')).toBeAttached();
});
