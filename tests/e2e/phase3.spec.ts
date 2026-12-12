// phase3.spec.ts — Phase 3: hero interiors, guided tour, dusk lighting,
// elevator car, reduced motion, label/HUD overlap and budgets with an
// interior shown. Runs in both the desktop and mobile projects.
import { expect, test, type Page, type TestInfo } from '@playwright/test';

const STOPS = [
  { level: 1, name: 'Grand Lobby' },
  { level: 3, name: 'Meeting & Ballroom' },
  { level: 5, name: 'Amenities Deck' },
  { level: 12, name: 'Standard Guest Room' },
  { level: 25, name: 'Ember XXV Steakhouse' },
  { level: 47, name: 'Signature Suite' },
  { level: 50, name: 'Rooftop Lounge' },
] as const;

interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

const errorsByPage = new WeakMap<Page, string[]>();

test.beforeEach(({ page }) => {
  const errors: string[] = [];
  errorsByPage.set(page, errors);
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
});

test.afterEach(({ page }) => {
  expect(errorsByPage.get(page) ?? [], 'console/page/CSP errors').toEqual([]);
});

async function open(page: Page, hash = ''): Promise<void> {
  await page.goto(`/?debug=1${hash}`);
  await page.waitForFunction(() => window.__tower !== undefined);
  await page.waitForTimeout(1200);
}

async function openDrawer(page: Page): Promise<void> {
  const toggle = page.locator('#drawer-toggle');
  if ((await toggle.isVisible()) && (await toggle.getAttribute('aria-expanded')) !== 'true') await toggle.click();
}

/** Wait until the tween (explode + slide + camera + elevator) has finished and labels are placed. */
async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const d = window.__tower?.getDisplayed();
    return d !== undefined && (d.slide === 0 || d.slide === 1);
  });
  await page.waitForTimeout(1100);
}

const env = (page: Page) => page.evaluate(() => window.__tower!.getEnvironment());
const st = (page: Page) => page.evaluate(() => window.__tower!.getState());
const renders = (page: Page) => page.evaluate(() => window.__tower!.getRenderCount());

async function visibleBoxes(page: Page, selector: string): Promise<Box[]> {
  return page.locator(selector).evaluateAll((els) =>
    els
      .filter((e) => !(e as HTMLElement).hidden)
      .map((e) => {
        const r = e.getBoundingClientRect();
        return { l: r.left, t: r.top, r: r.right, b: r.bottom };
      }),
  );
}

const hit = (a: Box, b: Box): boolean => a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t;

async function expectCleanLabels(page: Page, expectedMin: number): Promise<void> {
  const labels = await visibleBoxes(page, '.room-label');
  expect(labels.length).toBeGreaterThanOrEqual(expectedMin);
  const chips = await visibleBoxes(page, '.band-chip');
  const hud = await page.evaluate(() => {
    const r = document.getElementById('hud')!.getBoundingClientRect();
    return { l: r.left, t: r.top, r: r.right, b: r.bottom };
  });
  const view = await page.evaluate(() => {
    const r = document.getElementById('view-root')!.getBoundingClientRect();
    return { l: r.left, t: r.top, r: r.right, b: r.bottom };
  });
  const plate = await page.evaluate(() => {
    const r = window.__towerCutawayScreenRect?.();
    const c = document.getElementById('view-root')!.getBoundingClientRect();
    return r ? { l: c.left + r.x, t: c.top + r.y, r: c.left + r.x + r.width, b: c.top + r.y + r.height } : null;
  });
  labels.forEach((a, i) => {
    expect(a.l, 'inside viewport').toBeGreaterThanOrEqual(view.l);
    expect(a.r).toBeLessThanOrEqual(view.r);
    expect(a.t).toBeGreaterThanOrEqual(view.t);
    expect(a.b).toBeLessThanOrEqual(view.b);
    expect(hit(a, hud), 'label under #hud').toBe(false);
    if (plate) expect(hit(a, plate), 'label on cutaway plate').toBe(false);
    for (const c of chips) expect(hit(a, c), 'label over band chip').toBe(false);
    for (const o of labels.slice(i + 1)) expect(hit(a, o), 'label/label overlap').toBe(false);
  });
  for (let i = 0; i < chips.length; i += 1)
    for (let j = i + 1; j < chips.length; j += 1) expect(hit(chips[i]!, chips[j]!)).toBe(false);
}

function isMobile(info: TestInfo): boolean {
  return info.project.name === 'mobile';
}

test('every hero interior builds for its floor, with clean room labels', async ({ page }) => {
  test.setTimeout(150_000);
  for (const stop of STOPS) {
    await open(page, `#mode=floor&floor=${stop.level}`);
    await settled(page);
    const e = await env(page);
    expect(e.heroLevel, stop.name).toBe(stop.level);
    expect(e.heroMeshCount).toBe(1);
    await expectCleanLabels(page, 3);
  }
});

test('non-hero floors build no interior and show no room labels; leaving disposes it', async ({ page }) => {
  await open(page, '#mode=floor&floor=47');
  await settled(page);
  expect((await env(page)).heroMeshCount).toBe(1);
  await page.evaluate(() => window.__tower!.selectFloor(23));
  await settled(page);
  expect((await env(page)).heroMeshCount).toBe(0);
  expect(await page.locator('.room-label:not([hidden])').count()).toBe(0);
  await page.evaluate(() => window.__tower!.selectFloor(12));
  await settled(page);
  expect((await env(page)).heroMeshCount).toBe(1);
  await page.keyboard.press('Escape');
  await settled(page);
  expect((await env(page)).heroMeshCount).toBe(0);
  expect(await page.locator('.room-label:not([hidden])').count()).toBe(0);
});

test('guided tour visits all 7 stops with hash sync, then exits cleanly', async ({ page }) => {
  test.setTimeout(120_000);
  await open(page);
  await openDrawer(page);
  await expect(page.getByRole('button', { name: 'Start hero tour' })).toBeEnabled();
  await expect(page.getByRole('button', { name: 'Next tour stop' })).toBeDisabled();
  await page.getByRole('button', { name: 'Start hero tour' }).click();
  for (let i = 0; i < STOPS.length; i += 1) {
    if (i > 0) await page.getByRole('button', { name: 'Next tour stop' }).click();
    await page.waitForTimeout(950); // 750 ms eased transition
    const s = await st(page);
    expect(s.mode).toBe('floorIsolate');
    expect(s.selectedFloor).toBe(STOPS[i]!.level);
    expect(await page.evaluate(() => window.location.hash)).toBe(`#mode=floor&floor=${STOPS[i]!.level}&tour=${i + 1}`);
    await expect(page.locator('#tour-status')).toContainText(`Stop ${i + 1} of 7: ${STOPS[i]!.name}`);
    expect((await env(page)).heroLevel).toBe(STOPS[i]!.level);
  }
  await expect(page.getByRole('button', { name: 'Next tour stop' })).toBeDisabled();
  await page.getByRole('button', { name: 'Previous tour stop' }).click();
  await page.waitForTimeout(950);
  expect((await st(page)).selectedFloor).toBe(47);
  await page.getByRole('button', { name: 'Exit hero tour' }).click();
  expect(await page.evaluate(() => window.location.hash)).toBe('#mode=floor&floor=47');
  expect((await env(page)).tour.active).toBe(false);
  await expect(page.getByRole('button', { name: 'Start hero tour' })).toBeEnabled();
});

test('tour hash restores a stop; malformed hashes are safe', async ({ page }) => {
  await open(page, '#tour=4');
  await settled(page);
  expect((await st(page)).selectedFloor).toBe(12);
  expect((await env(page)).tour).toEqual({ active: true, index: 3, stops: 7 });
  for (const bad of ['#tour=abc&light=night', '#tour=99', '#%%%&&==', '#mode=floor&floor=x&tour=-3']) {
    await page.evaluate((h) => {
      window.location.hash = h;
    }, bad);
    await page.waitForTimeout(300);
    expect((await env(page)).tour.active).toBe(false);
    expect((await env(page)).lighting).toBe('day');
  }
  await page.evaluate(() => {
    window.location.hash = '#tour=2&light=dusk';
  });
  await page.waitForTimeout(400);
  expect(await env(page)).toMatchObject({ lighting: 'dusk', tour: { active: true, index: 1 } });
});

test('Esc exits the tour and steps back one mode', async ({ page }) => {
  await open(page);
  await openDrawer(page);
  await page.getByRole('button', { name: 'Start hero tour' }).click();
  await settled(page);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(300);
  expect((await env(page)).tour.active).toBe(false);
  expect((await st(page)).mode).toBe('exploded');
  expect(await page.evaluate(() => window.location.hash)).toBe('#mode=exploded&explode=1');
  await settled(page);
  expect((await env(page)).heroMeshCount).toBe(0);
});

test('manual floor scrub ends the tour', async ({ page }) => {
  await open(page, '#tour=1');
  await openDrawer(page);
  await page.locator('#floor').fill('30');
  await page.waitForTimeout(300);
  expect((await env(page)).tour.active).toBe(false);
  expect(await page.evaluate(() => window.location.hash)).toBe('#mode=floor&floor=30');
});

test('tour controls are accessible, labelled and inside the viewport', async ({ page }) => {
  await open(page);
  await openDrawer(page);
  await page.getByRole('button', { name: 'Start hero tour' }).click();
  await settled(page);
  for (const name of ['Start hero tour', 'Previous tour stop', 'Next tour stop', 'Exit hero tour']) {
    const btn = page.getByRole('button', { name });
    await expect(btn).toBeVisible();
    const box = await btn.boundingBox();
    const vp = page.viewportSize()!;
    expect(box!.x).toBeGreaterThanOrEqual(0);
    expect(box!.x + box!.width).toBeLessThanOrEqual(vp.width);
    expect(box!.y).toBeGreaterThanOrEqual(0);
    expect(box!.y + box!.height).toBeLessThanOrEqual(vp.height);
  }
  await expectCleanLabels(page, 3);
});

test('dusk toggle: hash state, window lights, elevator car, idle stays at 0 renders', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await openDrawer(page);
  let e = await env(page);
  expect(e).toMatchObject({ lighting: 'day', windowLightsVisible: false, elevatorPresent: true });
  expect(e.windowLightCount).toBeGreaterThan(500);
  await page.getByRole('button', { name: 'Switch to dusk lighting' }).click();
  await page.waitForTimeout(400);
  e = await env(page);
  expect(e).toMatchObject({ lighting: 'dusk', windowLightsVisible: true, elevatorPresent: true });
  expect(await page.evaluate(() => window.location.hash)).toBe('#mode=overview&light=dusk');
  await expect(page.locator('#lighting-toggle')).toHaveAttribute('aria-pressed', 'true');
  await page.waitForTimeout(500);
  const a = await renders(page);
  await page.waitForTimeout(3200);
  expect((await renders(page)) - a, 'idle renders (dusk)').toBe(0);
  await page.getByRole('button', { name: 'Switch to day lighting' }).click();
  await page.waitForTimeout(300);
  expect((await env(page)).windowLightsVisible).toBe(false);
  expect(await page.evaluate(() => window.location.hash)).toBe('#mode=overview');
  await open(page, '#mode=exploded&explode=1&light=dusk');
  expect((await env(page)).windowLightsVisible).toBe(true);
});

test('elevator car rides to the selected floor and stays idle afterwards', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page, '#mode=exploded&explode=1');
  const y0 = (await env(page)).elevatorY;
  await page.evaluate(() => window.__tower!.selectFloor(47));
  await settled(page);
  const e = await env(page);
  expect(e.elevatorLevel).toBe(47);
  expect(e.elevatorY).toBeGreaterThan(y0 + 50);
  const a = await renders(page);
  await page.waitForTimeout(3200);
  expect((await renders(page)) - a, 'idle renders with elevator parked').toBe(0);
});

test('budgets hold with a hero interior shown (closed, exploded, dusk)', async ({ page }, info) => {
  test.setTimeout(150_000);
  const mobile = isMobile(info);
  const maxCalls = mobile ? 60 : 80;
  const maxTris = mobile ? 120_000 : 250_000;
  for (const hash of ['#mode=floor&floor=1&tour=1', '#mode=floor&floor=47&light=dusk', '#mode=floor&floor=50&tour=7&light=dusk']) {
    await open(page, hash);
    await settled(page);
    await page.evaluate(() => window.__tower!.readCenterPixels());
    const s = await page.evaluate(() => window.__tower!.getStats());
    expect(s.calls, hash).toBeLessThan(maxCalls);
    expect(s.triangles, hash).toBeLessThan(maxTris);
    expect(s.pixelRatio).toBeLessThanOrEqual(mobile ? 1.5 : 2);
  }
  await open(page, '#mode=overview&light=dusk');
  const closed = await page.evaluate(() => window.__tower!.getStats());
  expect(closed.calls).toBeLessThan(mobile ? 30 : 40);
  expect(closed.triangles).toBeLessThan(maxTris);
  console.log(`BUDGET ${info.project.name} closed(dusk) calls=${closed.calls} tris=${closed.triangles}`);
});

test('layout invariants hold with interior + dusk + tour', async ({ page }) => {
  await open(page, '#tour=5&light=dusk');
  await settled(page);
  const m = await page.evaluate(() => ({
    scrollH: document.documentElement.scrollHeight,
    innerH: window.innerHeight,
    canvasH: document.getElementById('tower-canvas')!.getBoundingClientRect().height,
  }));
  expect(m.scrollH).toBeLessThanOrEqual(m.innerH);
  await page.mouse.move(400, 400);
  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(500);
  await page.keyboard.press('+');
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => document.getElementById('tower-canvas')!.getBoundingClientRect().height);
  expect(Math.abs(after - m.canvasH)).toBe(0);
});

test.describe('reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('tour steps and lighting switch instantly; nothing animates', async ({ page }) => {
    test.setTimeout(90_000);
    await open(page);
    await openDrawer(page);
    await page.getByRole('button', { name: 'Start hero tour' }).click();
    await page.waitForTimeout(150);
    let d = await page.evaluate(() => window.__tower!.getDisplayed());
    expect(d).toEqual({ explodeT: 1, slide: 1 });
    expect((await env(page)).elevatorLevel).toBe(1);
    await page.getByRole('button', { name: 'Next tour stop' }).click();
    await page.getByRole('button', { name: 'Next tour stop' }).click();
    await page.getByRole('button', { name: 'Next tour stop' }).click();
    await page.getByRole('button', { name: 'Next tour stop' }).click();
    await page.waitForTimeout(150);
    d = await page.evaluate(() => window.__tower!.getDisplayed());
    expect(d.slide).toBe(1);
    const e = await env(page);
    expect(e.elevatorLevel).toBe(25); // snapped, not mid-ride
    expect(e.heroLevel).toBe(25);
    await page.getByRole('button', { name: 'Switch to dusk lighting' }).click();
    await page.waitForTimeout(150);
    expect((await env(page)).windowLightsVisible).toBe(true);
    // Idle: no auto tour advance, no elevator/window animation, zero renders.
    const a = await renders(page);
    const before = await env(page);
    await page.waitForTimeout(3200);
    const after = await env(page);
    expect((await renders(page)) - a).toBe(0);
    expect(after.tour).toEqual(before.tour);
    expect(after.elevatorY).toBe(before.elevatorY);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(150);
    expect((await env(page)).tour.active).toBe(false);
    expect((await env(page)).heroMeshCount).toBe(0); // hidden immediately, no slide-back
  });
});
