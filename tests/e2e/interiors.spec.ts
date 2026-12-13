import { expect, test } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

test('details load once on selection and stay within budget across the hotel', async ({ page }, info) => {
  const errors: string[] = [];
  const detailRequests: string[] = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', request => {
    if (/\/furnishings-[^/]+\.js$/.test(request.url())) detailRequests.push(request.url());
  });

  await page.goto('/?debug=1');
  await page.waitForFunction(() => window.__tower?.getStats().calls);
  expect(detailRequests).toHaveLength(0);
  const mobile = info.project.name === 'mobile';
  if (mobile) await page.locator('#drawer-toggle').click();
  const slider = page.locator('#floor');
  await slider.fill('1');
  await page.waitForFunction(() => (window.__tower?.getStats().calls ?? 0) > 12);
  for (const level of [1, 2, 3, 4, 5, 6, 12, 23, 25, 26, 39, 42, 47, 50]) {
    await slider.fill(String(level));
    const features = page.locator('#floor-features');
    await expect(features).toContainText('3 stairs · 4 guest lifts · 2 service lifts');
    if (level === 12) await expect(features).toContainText('12 king · 4 twin · 4 connecting pairs');
    if (level === 26) await expect(features).toContainText('8 king · 8 double queen · 4 connecting pairs');
    if (level === 6 || level === 39) await expect(features).toContainText('Air handling plant');
    if (level === 42) await expect(features).toContainText('8 king · 4 double queen · 4 connecting pairs');
    if (level === 50) await expect(features).toContainText('Two fire pits');
    if (level === 1) await expect(features).toContainText('15 m garden pool');
    if (level === 5) await expect(features).toContainText('Yoga studio · Pool on L1');
    const { calls, triangles } = await page.evaluate(() => window.__tower!.getStats());
    expect(calls).toBeLessThan(mobile ? 60 : 80);
    expect(triangles).toBeLessThan(mobile ? 120000 : 250000);
    await expect(page.locator('.band-chip:not([hidden])').first()).toBeVisible();
  }
  expect(detailRequests).toHaveLength(1);
  expect(errors).toEqual([]);
});

test('steakhouse shortcut opens the full dining floor and the listing survives fallback', async ({ page }, info) => {
  await page.goto('/?debug=1');
  await page.waitForFunction(() => window.__tower?.getStats().calls);
  if (info.project.name === 'mobile') await page.locator('#drawer-toggle').click();
  await page.getByRole('button', { name: /Ember XXV/ }).press('Enter');
  await expect(page).toHaveURL(/#mode=floor&floor=25$/);
  await expect(page.locator('#floor-title')).toContainText('Ember XXV Steakhouse');
  await expect(page.locator('#floor-features')).toContainText('Hotel guests and city diners');
  await expect(page.locator('.room-label:not([hidden])')).toHaveCount(4);
  await page.goto('/?nowebgl=1');
  await expect(page.locator('.floor-list')).toContainText('Ember XXV Steakhouse');
  await expect(page.locator('.floor-list')).toContainText('Grand Lobby & Garden Pool');
  await expect(page.locator('.floor-list')).toContainText('Spa, Yoga & Fitness');
});

test('one keyboard orbit draws a single frame with room labels in place', async ({ page }) => {
  await page.goto('/?debug=1#mode=floor&floor=12');
  await page.waitForFunction(() => (window.__tower?.getStats().calls ?? 0) > 13);
  await expect(page.locator('#floor-features')).toContainText('Keyless entry');
  const canvas = page.locator('#tower-canvas');
  await canvas.focus();
  // Count only the synchronous response to the orbit, excluding resize callbacks.
  const frames = await canvas.evaluate(el => {
    const before = window.__tower!.getRenderCount();
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    return window.__tower!.getRenderCount() - before;
  });
  expect(frames).toBe(1);
  await expect(page.locator('.room-label:not([hidden])')).toHaveCount(4);
});
