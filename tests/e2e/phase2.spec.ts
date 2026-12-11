// phase2.spec.ts — Phase 2 Playwright suite (real input, headless Chromium).
// Covers: render + zero errors, wheel zoom + canvas stability, explode slider,
// 50-floor scrubber + slide-out cutaway, keyboard (Esc/arrows/+/-),
// hash restore, render-on-demand idle, viewport invariants.
import { expect, test, type Page } from '@playwright/test';

interface TowerState {
  state: { mode: string; explodeT: number; selectedFloor: number | null };
  renderCount: number;
  stats: { calls: number; triangles: number; pixelRatio: number };
}

async function tower(page: Page): Promise<TowerState> {
  return page.evaluate(() => {
    const t = window.__tower;
    if (!t) throw new Error('__tower debug hook missing (need ?debug=1)');
    return { state: t.getState(), renderCount: t.getRenderCount(), stats: t.getStats() };
  });
}

async function settle(page: Page, ms = 1400): Promise<void> {
  await page.waitForTimeout(ms);
}

/** On mobile the drawer starts collapsed: open it like a real user would. */
async function openDrawerIfNeeded(page: Page): Promise<void> {
  const toggle = page.locator('#drawer-toggle');
  if (await toggle.isVisible()) {
    const expanded = await toggle.getAttribute('aria-expanded');
    if (expanded !== 'true') await toggle.click();
  }
}

const pageErrors = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  // Listeners attach before navigation so boot-time errors and CSP
  // violations are captured too.
  const errors: string[] = [];
  pageErrors.set(page, errors);
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(String(err)));
  await page.goto('/?debug=1');
  await page.waitForFunction(() => window.__tower !== undefined);
  await settle(page, 1200);
});

test.afterEach(async ({ page }) => {
  expect(pageErrors.get(page) ?? [], 'console/page errors').toEqual([]);
});

test('smoke: canvas renders WebGL with zero errors', async ({ page }) => {
  const debug = await tower(page);
  expect(debug.stats.calls).toBeGreaterThan(0);
  expect(debug.stats.calls).toBeLessThan(40);
  expect(debug.stats.triangles).toBeGreaterThan(0);
  const pixels = await page.evaluate(() => window.__tower?.readCenterPixels() ?? -1);
  expect(pixels).toBeGreaterThan(0);
  const glClean = await page.evaluate(() => window.__tower?.glNoError() ?? false);
  expect(glClean).toBe(true);
});

test('viewport invariant: 100dvh, no page overflow, stable canvas height', async ({ page }) => {
  const metrics = await page.evaluate(() => ({
    scrollH: document.documentElement.scrollHeight,
    innerH: window.innerHeight,
    canvasH: document.getElementById('tower-canvas')?.getBoundingClientRect().height ?? 0,
  }));
  expect(metrics.scrollH).toBeLessThanOrEqual(metrics.innerH);
  expect(metrics.canvasH).toBeGreaterThan(100);
});

test('real wheel zoom keeps canvas height stable (Δ ≤ 1px)', async ({ page }) => {
  const before = await page.evaluate(
    () => document.getElementById('tower-canvas')?.getBoundingClientRect().height ?? 0,
  );
  const box = await page.locator('#tower-canvas').boundingBox();
  if (!box) throw new Error('no canvas box');
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -600);
  await settle(page);
  const after = await page.evaluate(
    () => document.getElementById('tower-canvas')?.getBoundingClientRect().height ?? 0,
  );
  expect(Math.abs(after - before)).toBeLessThanOrEqual(1);
  const overflow = await page.evaluate(() => ({
    scrollH: document.documentElement.scrollHeight,
    innerH: window.innerHeight,
  }));
  expect(overflow.scrollH).toBeLessThanOrEqual(overflow.innerH);
});

test('explode slider separates bands, shows labels, syncs hash', async ({ page }) => {
  await openDrawerIfNeeded(page);
  const before = await page.evaluate(
    () => document.getElementById('tower-canvas')?.getBoundingClientRect().height ?? 0,
  );
  await page.locator('#explode').fill('100');
  await settle(page);
  const debug = await tower(page);
  expect(debug.state.mode).toBe('exploded');
  expect(debug.state.explodeT).toBeCloseTo(1, 1);
  expect(page.url()).toContain('#mode=exploded');
  const visibleChips = await page.locator('.band-chip:not([hidden])').count();
  // Labels appear past 0.3: all 9 bands labelled (some may project behind camera).
  expect(visibleChips).toBeGreaterThanOrEqual(5);
  expect(debug.stats.calls).toBeLessThan(80);
  const after = await page.evaluate(
    () => document.getElementById('tower-canvas')?.getBoundingClientRect().height ?? 0,
  );
  expect(Math.abs(after - before)).toBeLessThanOrEqual(1);
});

test('scrubber isolates floor 23 with slide-out cutaway + info panel', async ({ page }) => {
  await openDrawerIfNeeded(page);
  await page.locator('#explode').fill('100');
  await settle(page);
  await page.locator('#floor').fill('23');
  await settle(page);
  const debug = await tower(page);
  expect(debug.state.mode).toBe('floorIsolate');
  expect(debug.state.selectedFloor).toBe(23);
  expect(page.url()).toContain('#mode=floor');
  expect(page.url()).toContain('floor=23');
  await expect(page.locator('#floor-info')).toBeVisible();
  await expect(page.locator('#floor-title')).toContainText('Level 23');
  await expect(page.locator('#floor-meta')).toContainText('Standard Guest Rooms');
  await expect(page.locator('#floor-info')).toContainText('16 keys');
  expect(debug.stats.calls).toBeLessThan(80);
  const after = await page.evaluate(
    () => document.getElementById('tower-canvas')?.getBoundingClientRect().height ?? 0,
  );
  expect(after).toBeGreaterThan(100);
});

test('keyboard: scrubber arrows step floors, Esc steps back one mode', async ({ page }) => {
  await openDrawerIfNeeded(page);
  await page.locator('#explode').fill('100');
  await settle(page);
  await page.locator('#floor').fill('23');
  await settle(page);
  await page.locator('#floor').focus();
  await page.keyboard.press('ArrowRight');
  await settle(page, 1200);
  let debug = await tower(page);
  expect(debug.state.selectedFloor).toBe(24);

  await page.keyboard.press('Escape');
  await settle(page);
  debug = await tower(page);
  expect(debug.state.mode).toBe('exploded');
  expect(debug.state.selectedFloor).toBeNull();

  await page.keyboard.press('Escape');
  await settle(page);
  debug = await tower(page);
  expect(debug.state.mode).toBe('overview');
});

test('keyboard: plus/minus zoom on focused canvas keeps height stable', async ({ page }) => {
  await openDrawerIfNeeded(page);
  const before = await page.evaluate(
    () => document.getElementById('tower-canvas')?.getBoundingClientRect().height ?? 0,
  );
  const rendersBefore = (await tower(page)).renderCount;
  await page.locator('#tower-canvas').focus();
  await page.keyboard.press('+');
  await settle(page);
  await page.keyboard.press('-');
  await settle(page);
  const rendersAfter = (await tower(page)).renderCount;
  expect(rendersAfter).toBeGreaterThan(rendersBefore);
  const after = await page.evaluate(
    () => document.getElementById('tower-canvas')?.getBoundingClientRect().height ?? 0,
  );
  expect(Math.abs(after - before)).toBeLessThanOrEqual(1);
});

test('hash restore: exploded and floor URLs load directly', async ({ page }) => {
  await page.goto('/?debug=1#mode=exploded&explode=1');
  await settle(page);
  let debug = await tower(page);
  expect(debug.state.mode).toBe('exploded');
  expect(debug.state.explodeT).toBeCloseTo(1, 1);

  await page.goto('/?debug=1#mode=floor&floor=23');
  await settle(page);
  debug = await tower(page);
  expect(debug.state.mode).toBe('floorIsolate');
  expect(debug.state.selectedFloor).toBe(23);
  await openDrawerIfNeeded(page);
  await expect(page.locator('#floor-info')).toBeVisible();
});

test('hash restore: invalid params clamp cleanly', async ({ page }) => {
  await page.goto('/?debug=1#mode=floor&floor=999');
  await settle(page);
  const debug = await tower(page);
  expect(debug.state.mode).toBe('floorIsolate');
  expect(debug.state.selectedFloor).toBe(50);
});

test('render-on-demand: zero renders over 3s idle in each mode', async ({ page }) => {
  test.setTimeout(120_000);
  await openDrawerIfNeeded(page);
  // Overview idle.
  await settle(page, 1500);
  const idle = async (): Promise<number> => {
    const a = (await tower(page)).renderCount;
    await page.waitForTimeout(3200);
    const b = (await tower(page)).renderCount;
    return b - a;
  };
  expect(await idle()).toBe(0);

  // Exploded idle.
  await page.locator('#explode').fill('100');
  await settle(page);
  expect(await idle()).toBe(0);

  // Floor-isolate idle.
  await page.locator('#floor').fill('47');
  await settle(page);
  expect(await idle()).toBe(0);
});
