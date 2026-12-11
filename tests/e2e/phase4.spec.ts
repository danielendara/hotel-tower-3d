// phase4.spec.ts — Phase 4: mobile bottom sheet, accessibility, WebGL context
// loss recovery and public-readiness checks. Runs in the desktop (1440x900) and
// mobile (390x844) projects.
import { expect, test, type Page, type TestInfo } from '@playwright/test';

interface Box {
  l: number;
  t: number;
  r: number;
  b: number;
}

const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'";

const isMobile = (info: TestInfo): boolean => info.project.name === 'mobile';

const errorsByPage = new WeakMap<Page, string[]>();
const allowedErrors = new WeakMap<Page, RegExp>();

test.beforeEach(({ page }) => {
  const errors: string[] = [];
  errorsByPage.set(page, errors);
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(String(e)));
});

test.afterEach(({ page }) => {
  const allow = allowedErrors.get(page);
  const errors = (errorsByPage.get(page) ?? []).filter((e) => !(allow && allow.test(e)));
  expect(errors, 'console/page/CSP errors').toEqual([]);
});

async function open(page: Page, hash = '', query = ''): Promise<void> {
  await page.goto(`/?debug=1${query}${hash}`);
  await page.waitForFunction(() => window.__tower !== undefined);
  await page.waitForTimeout(1200);
}

async function settled(page: Page): Promise<void> {
  await page.waitForFunction(() => {
    const d = window.__tower?.getDisplayed();
    return d !== undefined && (d.slide === 0 || d.slide === 1);
  });
  // Tween (750 ms) + sheet transition (250 ms) + label placement.
  await page.waitForTimeout(1200);
}

const st = (page: Page) => page.evaluate(() => window.__tower!.getState());
const env = (page: Page) => page.evaluate(() => window.__tower!.getEnvironment());
const renders = (page: Page) => page.evaluate(() => window.__tower!.getRenderCount());
const live = (page: Page) => page.locator('#live-status').textContent();

async function boxes(page: Page, selector: string): Promise<Box[]> {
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

async function hudBox(page: Page): Promise<Box> {
  return page.evaluate(() => {
    const r = document.getElementById('hud')!.getBoundingClientRect();
    return { l: r.left, t: r.top, r: r.right, b: r.bottom };
  });
}

async function plateBox(page: Page): Promise<Box | null> {
  return page.evaluate(() => {
    const r = window.__towerCutawayScreenRect?.();
    const c = document.getElementById('view-root')!.getBoundingClientRect();
    return r ? { l: c.left + r.x, t: c.top + r.y, r: c.left + r.x + r.width, b: c.top + r.y + r.height } : null;
  });
}

/** Zero pairwise overlaps between chips, room labels, #hud and the cutaway plate. */
async function expectNoOverlaps(page: Page, why: string): Promise<void> {
  const hud = await hudBox(page);
  const plate = await plateBox(page);
  const chips = await boxes(page, '.band-chip');
  const labels = await boxes(page, '.room-label');
  const view = await page.evaluate(() => {
    const r = document.getElementById('view-root')!.getBoundingClientRect();
    return { l: r.left, t: r.top, r: r.right, b: r.bottom };
  });
  for (const [kind, list] of [
    ['chip', chips],
    ['label', labels],
  ] as const) {
    list.forEach((a, i) => {
      expect(hit(a, hud), `${why}: ${kind} under #hud`).toBe(false);
      if (plate) expect(hit(a, plate), `${why}: ${kind} on plate`).toBe(false);
      expect(a.l, `${why}: ${kind} inside view`).toBeGreaterThanOrEqual(view.l - 1);
      expect(a.r).toBeLessThanOrEqual(view.r + 1);
      expect(a.t).toBeGreaterThanOrEqual(view.t - 1);
      expect(a.b).toBeLessThanOrEqual(view.b + 1);
      for (const o of list.slice(i + 1)) expect(hit(a, o), `${why}: ${kind}/${kind}`).toBe(false);
    });
  }
  for (const c of chips) for (const l of labels) expect(hit(c, l), `${why}: chip/label`).toBe(false);
  if (plate) expect(hit(plate, hud), `${why}: plate under #hud`).toBe(false);
}

async function layout(page: Page) {
  return page.evaluate(() => {
    const c = document.getElementById('tower-canvas')!;
    return {
      canvasH: c.getBoundingClientRect().height,
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight,
    };
  });
}

/** Move keyboard focus to `#id` using only Tab / Shift+Tab. */
async function focusByKeyboard(page: Page, id: string): Promise<void> {
  const at = () => page.evaluate(() => document.activeElement?.id ?? '');
  if ((await at()) === id) return;
  for (const key of ['Tab', 'Shift+Tab']) {
    for (let i = 0; i < 90; i += 1) {
      await page.keyboard.press(key);
      if ((await at()) === id) return;
    }
  }
  throw new Error(`could not reach #${id} with the keyboard`);
}

/** The focused element matches :focus-visible and paints a visible ring. */
async function expectFocusRing(page: Page, id: string): Promise<void> {
  const ring = await page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const cs = getComputedStyle(el);
    return {
      id: el.id,
      focusVisible: el.matches(':focus-visible'),
      outline: `${cs.outlineStyle} ${cs.outlineWidth}`,
      outlineVisible: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2,
      shadow: cs.boxShadow,
    };
  });
  expect(ring.id).toBe(id);
  expect(ring.focusVisible, `#${id} :focus-visible`).toBe(true);
  expect(ring.outlineVisible || ring.shadow !== 'none', `#${id} ring (${ring.outline} / ${ring.shadow})`).toBe(true);
}

async function openSheet(page: Page, info: TestInfo): Promise<void> {
  if (!isMobile(info)) return;
  const toggle = page.locator('#drawer-toggle');
  if ((await toggle.getAttribute('aria-expanded')) !== 'true') {
    await toggle.click();
    await page.waitForTimeout(450);
  }
}

// ---------------------------------------------------------------- bottom sheet

test('bottom sheet: collapsed by default, one toggle with aria-expanded + aria-controls', async ({ page }, info) => {
  await open(page);
  const toggle = page.locator('#drawer-toggle');
  const body = page.locator('#hud-body');
  if (!isMobile(info)) {
    // Desktop keeps the left rail: no sheet toggle, controls always available.
    await expect(toggle).toBeHidden();
    await expect(body).toBeVisible();
    return;
  }
  await expect(toggle).toBeVisible();
  expect(await toggle.getAttribute('aria-expanded')).toBe('false');
  const controls = await toggle.getAttribute('aria-controls');
  expect(controls).toBe('hud-body');
  expect(await page.locator(`#${controls}`).count()).toBe(1);
  expect((await st(page)).mode).toBe('overview');
  // Collapsed: body not rendered / focusable, only the bar remains.
  await expect(body).toBeHidden();
  const collapsed = await hudBox(page);
  expect(collapsed.b - collapsed.t).toBeLessThan(80);

  const base = await layout(page);
  await toggle.click();
  await page.waitForTimeout(450);
  expect(await toggle.getAttribute('aria-expanded')).toBe('true');
  await expect(body).toBeVisible();
  const expanded = await hudBox(page);
  expect(expanded.b - expanded.t).toBeGreaterThan(collapsed.b - collapsed.t + 100);
  expect(expanded.b - expanded.t).toBeLessThanOrEqual(844 * 0.46 + 1);
  const mid = await layout(page);
  expect(Math.abs(mid.canvasH - base.canvasH)).toBeLessThanOrEqual(1);
  expect(mid.scrollH).toBeLessThanOrEqual(mid.innerH + 1);

  await toggle.click();
  await page.waitForTimeout(450);
  expect(await toggle.getAttribute('aria-expanded')).toBe('false');
  await expect(body).toBeHidden();
  const back = await layout(page);
  expect(Math.abs(back.canvasH - base.canvasH)).toBeLessThanOrEqual(1);
  expect(back.scrollH).toBeLessThanOrEqual(back.innerH + 1);
});

test('bottom sheet: the sheet transition is smooth (and instant under reduced motion)', async ({ page }, info) => {
  test.skip(!isMobile(info), 'sheet is mobile-only');
  await open(page);
  const dur = () =>
    page.evaluate(() => getComputedStyle(document.getElementById('hud-body')!).transitionDuration);
  expect(await dur()).toContain('0.25s');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  expect(await dur()).toBe('0s');
  // Instant: the expanded rect is final on the very next frame.
  await page.locator('#drawer-toggle').click();
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const h = await hudBox(page);
  expect(h.b - h.t).toBeGreaterThan(150);
});

test('mobile touch targets: every button and range slider is >= 44x44 CSS px', async ({ page }, info) => {
  test.skip(!isMobile(info), 'mobile-only requirement');
  await open(page, '#mode=floor&floor=23');
  await settled(page);
  await openSheet(page, info);
  const small = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('#hud button, #hud input[type="range"]'))
      .filter((el) => el.getClientRects().length > 0)
      .map((el) => {
        const r = el.getBoundingClientRect();
        return { id: el.id || el.dataset.mode || el.dataset.orbit || el.textContent?.trim(), w: r.width, h: r.height };
      })
      .filter((r) => r.w < 44 - 0.01 || r.h < 44 - 0.01),
  );
  expect(small).toEqual([]);
  const count = await page.locator('#hud button:visible, #hud input[type="range"]:visible').count();
  expect(count).toBeGreaterThanOrEqual(15);
});

test('sheet collapsed or expanded: chips, labels, plate and sheet never overlap', async ({ page }, info) => {
  test.setTimeout(150_000);
  for (const hash of ['#mode=exploded&explode=1', '#mode=floor&floor=47', '#mode=floor&floor=3']) {
    await open(page, hash);
    await settled(page);
    if (!isMobile(info)) {
      await expectNoOverlaps(page, `${hash} desktop`);
      continue;
    }
    const toggle = page.locator('#drawer-toggle');
    for (const wantExpanded of [true, false, true]) {
      if ((await toggle.getAttribute('aria-expanded')) !== String(wantExpanded)) {
        await toggle.click();
      }
      await settled(page);
      await expectNoOverlaps(page, `${hash} sheet ${wantExpanded ? 'expanded' : 'collapsed'}`);
      const h = await hudBox(page);
      expect(h.b - h.t > 100).toBe(wantExpanded);
      if (hash.includes('floor=')) {
        // The plate itself must stay inside the unobstructed view.
        const plate = await plateBox(page);
        expect(plate).not.toBeNull();
        expect(plate!.b, `plate above sheet (${wantExpanded})`).toBeLessThanOrEqual(h.t + 1);
      }
      const l = await layout(page);
      expect(l.scrollH).toBeLessThanOrEqual(l.innerH + 1);
    }
  }
});

test('overview with the sheet open frames the tower above the sheet; layout never shifts', async ({ page }, info) => {
  test.skip(!isMobile(info), 'sheet is mobile-only');
  await open(page);
  const base = await layout(page);
  await openSheet(page, info);
  await page.waitForTimeout(500);
  const sheet = await hudBox(page);
  const ndc = await page.evaluate(() => window.__towerNdcExtents!());
  const canvasBottom = await page.evaluate(() => document.getElementById('tower-canvas')!.getBoundingClientRect().bottom);
  // Lowest tower corner (NDC y = -1 is the canvas bottom) stays above the sheet top.
  const lowestPx = canvasBottom - ((ndc.minY + 1) / 2) * base.canvasH;
  expect(lowestPx).toBeLessThanOrEqual(sheet.t + 2);
  expect(Math.abs((await layout(page)).canvasH - base.canvasH)).toBeLessThanOrEqual(1);
  // Wheel + keys never change the canvas height either.
  const canvas = page.locator('#tower-canvas');
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + 100);
  for (let i = 0; i < 4; i += 1) await page.mouse.wheel(0, -120);
  await page.waitForTimeout(400);
  expect(Math.abs((await layout(page)).canvasH - base.canvasH)).toBeLessThanOrEqual(1);
});

// ---------------------------------------------------------------- keyboard + a11y

test('keyboard only: every 3D action works with a visible focus ring', async ({ page }, info) => {
  test.setTimeout(150_000);
  await open(page);
  const mobile = isMobile(info);

  // Canvas: arrow keys orbit, +/- zoom; focus ring on the canvas itself.
  await focusByKeyboard(page, 'tower-canvas');
  await expectFocusRing(page, 'tower-canvas');
  const ndc0 = await page.evaluate(() => window.__towerNdcExtents!());
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(300);
  const ndc1 = await page.evaluate(() => window.__towerNdcExtents!());
  expect(JSON.stringify(ndc1.corners)).not.toBe(JSON.stringify(ndc0.corners));
  const d0 = await page.evaluate(() => window.__towerZoomLimits!().current);
  await page.keyboard.press('Shift+Equal');
  await page.keyboard.press('Shift+Equal');
  await page.waitForTimeout(300);
  const d1 = await page.evaluate(() => window.__towerZoomLimits!().current);
  expect(d1).toBeLessThan(d0);
  await page.keyboard.press('Minus');
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__towerZoomLimits!().current)).toBeGreaterThan(d1);

  // Sheet toggle (mobile) operated by keyboard.
  if (mobile) {
    await focusByKeyboard(page, 'drawer-toggle');
    await expectFocusRing(page, 'drawer-toggle');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(450);
    expect(await page.locator('#drawer-toggle').getAttribute('aria-expanded')).toBe('true');
    await page.keyboard.press('Space');
    await page.waitForTimeout(450);
    expect(await page.locator('#drawer-toggle').getAttribute('aria-expanded')).toBe('false');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(450);
  }

  // Mode switches.
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-mode="exploded"]')!.id = 'mode-exploded');
  await page.evaluate(() => document.querySelector<HTMLElement>('[data-mode="overview"]')!.id = 'mode-overview');
  await focusByKeyboard(page, 'mode-exploded');
  await expectFocusRing(page, 'mode-exploded');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  expect((await st(page)).mode).toBe('exploded');
  expect(await live(page)).toMatch(/^Exploded view/);

  // Explode slider.
  await focusByKeyboard(page, 'explode');
  await expectFocusRing(page, 'explode');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(200);
  expect((await st(page)).explodeT).toBeCloseTo(0.99, 2);

  // Floor scrubber: arrow keys step floors, each step announced.
  await focusByKeyboard(page, 'floor');
  await expectFocusRing(page, 'floor');
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  let s = await st(page);
  expect(s.mode).toBe('floorIsolate');
  expect(s.selectedFloor).toBe(24);
  expect(await live(page)).toContain('Level 24 selected');
  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(300);
  expect((await st(page)).selectedFloor).toBe(23);
  expect(await live(page)).toContain('Level 23 selected');
  await settled(page); // let the camera tween finish before measuring zoom

  // Camera buttons.
  await focusByKeyboard(page, 'zoom-in');
  await expectFocusRing(page, 'zoom-in');
  const z0 = await page.evaluate(() => window.__towerZoomLimits!().current);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  const zIn = await page.evaluate(() => window.__towerZoomLimits!().current);
  expect(zIn).toBeLessThan(z0);
  await focusByKeyboard(page, 'zoom-out');
  await expectFocusRing(page, 'zoom-out');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  expect(await page.evaluate(() => window.__towerZoomLimits!().current)).toBeGreaterThan(zIn);

  await page.evaluate(() => document.querySelector<HTMLElement>('[data-orbit="left"]')!.id = 'orbit-left');
  await focusByKeyboard(page, 'orbit-left');
  await expectFocusRing(page, 'orbit-left');
  const before = await page.evaluate(() => JSON.stringify(window.__towerNdcExtents!().corners));
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  expect(await page.evaluate(() => JSON.stringify(window.__towerNdcExtents!().corners))).not.toBe(before);

  await focusByKeyboard(page, 'reset-view');
  await expectFocusRing(page, 'reset-view');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);

  // Day / dusk.
  await focusByKeyboard(page, 'lighting-toggle');
  await expectFocusRing(page, 'lighting-toggle');
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  expect((await env(page)).lighting).toBe('dusk');
  expect(await live(page)).toBe('Dusk lighting on.');
  await page.keyboard.press('Space');
  await page.waitForTimeout(300);
  expect((await env(page)).lighting).toBe('day');

  // Tour: start, next, prev, exit.
  await focusByKeyboard(page, 'tour-start');
  await expectFocusRing(page, 'tour-start');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  expect((await env(page)).tour).toMatchObject({ active: true, index: 0 });
  expect(await live(page)).toContain('Stop 1 of 6: Grand Lobby');
  await focusByKeyboard(page, 'tour-next');
  await expectFocusRing(page, 'tour-next');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  expect((await env(page)).tour.index).toBe(1);
  expect(await live(page)).toContain('Stop 2 of 6: Meeting & Ballroom');
  await focusByKeyboard(page, 'tour-prev');
  await expectFocusRing(page, 'tour-prev');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  expect((await env(page)).tour.index).toBe(0);
  await focusByKeyboard(page, 'tour-exit');
  await expectFocusRing(page, 'tour-exit');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(300);
  expect((await env(page)).tour.active).toBe(false);

  // Esc steps back one mode, then back to Overview via the mode button.
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  s = await st(page);
  expect(['exploded', 'overview']).toContain(s.mode);
  await focusByKeyboard(page, 'mode-overview');
  await expectFocusRing(page, 'mode-overview');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(400);
  expect((await st(page)).mode).toBe('overview');
  expect(await live(page)).toMatch(/^Overview/);
});

test('exactly one aria-live=polite region announces floor, mode, tour, lighting', async ({ page }, info) => {
  await open(page);
  await openSheet(page, info);
  const regions = await page.evaluate(() =>
    Array.from(document.querySelectorAll('[aria-live], [role="status"], [role="alert"], [role="log"]')).map((e) => ({
      id: e.id,
      live: e.getAttribute('aria-live'),
    })),
  );
  expect(regions).toEqual([{ id: 'live-status', live: 'polite' }]);

  await page.locator('[data-mode="exploded"]').click();
  await page.waitForTimeout(300);
  expect(await live(page)).toMatch(/^Exploded view/);
  await page.locator('#floor').fill('12');
  await page.waitForTimeout(300);
  expect(await live(page)).toBe('Level 12 selected: Standard Guest Rooms (GR), about 16 keys, theoretical.');
  await page.locator('#tour-start').click();
  await page.waitForTimeout(300);
  expect(await live(page)).toContain('Stop 1 of 6: Grand Lobby');
  await page.locator('#lighting-toggle').click();
  expect(await live(page)).toBe('Dusk lighting on.');
  await page.locator('#tour-exit').click();
  await page.waitForTimeout(200);
  await page.locator('[data-mode="overview"]').click();
  await page.waitForTimeout(300);
  expect(await live(page)).toMatch(/^Overview/);
});

test('archetype is never colour-only: text codes beside every swatch and chip', async ({ page }, info) => {
  await open(page, '#mode=exploded&explode=1');
  await settled(page);
  const chips = await page.locator('.band-chip:not([hidden])').evaluateAll((els) =>
    els.map((e) => ({ badge: e.querySelector('.code-badge')?.textContent ?? '', text: e.textContent ?? '' })),
  );
  expect(chips.length).toBeGreaterThanOrEqual(5);
  for (const c of chips) {
    expect(c.badge, c.text).toMatch(/^[A-Z]{2}$/);
    expect(c.text.length).toBeGreaterThan(4);
  }
  await openSheet(page, info);
  const rows = await page.locator('#band-list li').evaluateAll((els) =>
    els.map((e) => ({
      swatch: e.querySelector('i')?.getAttribute('aria-hidden'),
      badge: e.querySelector('.code-badge')?.textContent ?? '',
      text: e.textContent ?? '',
    })),
  );
  expect(rows).toHaveLength(9);
  for (const r of rows) {
    expect(r.swatch).toBe('true');
    expect(r.badge).toMatch(/^[A-Z]{2}$/);
    expect(r.text).toMatch(/L\d+/);
  }
  expect(new Set(rows.map((r) => r.badge)).size).toBeGreaterThanOrEqual(7);
  await page.locator('#floor').fill('23');
  await page.waitForTimeout(300);
  await expect(page.locator('#floor-meta')).toContainText('Standard Guest Rooms (GR)');
});

test('HUD, chip and label text meets 4.5:1 contrast', async ({ page }, info) => {
  await open(page, '#mode=floor&floor=47');
  await settled(page);
  await openSheet(page, info);
  const low = await page.evaluate(() => {
    const parse = (c: string): [number, number, number, number] => {
      const m = c.match(/rgba?\(([^)]+)\)/);
      if (!m) return [0, 0, 0, 0];
      const p = m[1]!.split(/[ ,/]+/).filter(Boolean).map(Number);
      return [p[0] ?? 0, p[1] ?? 0, p[2] ?? 0, p[3] ?? 1];
    };
    const lum = ([r, g, b]: number[]): number => {
      const f = (v: number): number => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!);
    };
    const bgOf = (el: Element): [number, number, number] => {
      let cur: Element | null = el;
      while (cur) {
        const [r, g, b, a] = parse(getComputedStyle(cur).backgroundColor);
        if (a >= 0.85) return [r, g, b];
        cur = cur.parentElement;
      }
      return [255, 255, 255];
    };
    const out: Array<{ text: string; ratio: number }> = [];
    const seen = new Set<Element>();
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || seen.has(el) || !n.textContent?.trim()) continue;
      seen.add(el);
      if (!el.closest('#hud, .band-chip, .room-label')) continue;
      if (el.closest('#live-status') || el.getClientRects().length === 0) continue;
      if ((el.closest('button') as HTMLButtonElement | null)?.disabled) continue;
      const cs = getComputedStyle(el);
      const [fr, fg, fb, fa] = parse(cs.color);
      const bg = bgOf(el);
      // Blend any alpha text colour over its background.
      const fgc = [fr, fg, fb].map((v, i) => v * fa + bg[i]! * (1 - fa));
      const l1 = lum(fgc);
      const l2 = lum(bg);
      const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
      out.push({ text: (n.textContent ?? '').trim().slice(0, 30), ratio });
    }
    return { count: out.length, low: out.filter((o) => o.ratio < 4.5) };
  });
  expect(low.count).toBeGreaterThan(20);
  expect(low.low).toEqual([]);
});

test('reduced motion: instant sheet + camera, no auto tour, zero idle renders', async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  expect(await page.evaluate(() => window.__towerStats!().damping)).toBe(false);
  await openSheet(page, info);
  await page.locator('[data-mode="exploded"]').click();
  await page.locator('#floor').fill('47');
  // Instant: both the slide and the camera are at their end state right away.
  await page.waitForTimeout(150);
  const d = await page.evaluate(() => window.__tower!.getDisplayed());
  expect(d).toMatchObject({ explodeT: 1, slide: 1 });
  const cam1 = await page.evaluate(() => JSON.stringify(window.__towerNdcExtents!().corners));
  await page.waitForTimeout(1000);
  expect(await page.evaluate(() => JSON.stringify(window.__towerNdcExtents!().corners))).toBe(cam1);
  // Tour never advances on its own; elevator + window lights do not animate.
  await page.locator('#tour-start').click();
  await page.waitForTimeout(100);
  const e1 = await env(page);
  expect(e1.elevatorLevel).toBe(1);
  await page.locator('#lighting-toggle').click();
  const r0 = await renders(page);
  await page.waitForTimeout(2500);
  const e2 = await env(page);
  expect(e2.tour).toMatchObject({ active: true, index: 0 });
  expect(e2.elevatorLevel).toBe(1);
  expect(e2.windowLightsVisible).toBe(true);
  expect((await renders(page)) - r0).toBe(0);
});

test('idle: zero renders at rest, DPR cap respected, budgets hold with the sheet open', async ({ page }, info) => {
  await open(page, '#mode=floor&floor=47&light=dusk');
  await settled(page);
  await openSheet(page, info);
  await page.waitForTimeout(600);
  const a = await renders(page);
  await page.waitForTimeout(2000);
  expect((await renders(page)) - a).toBe(0);
  const stats = await page.evaluate(() => window.__tower!.getStats());
  const mobile = isMobile(info);
  expect(stats.calls).toBeLessThan(mobile ? 60 : 80);
  expect(stats.triangles).toBeLessThan(mobile ? 120_000 : 250_000);
  expect(stats.pixelRatio).toBeLessThanOrEqual(mobile ? 1.5 : 2);
});

test('room labels get overlap-safe leader lines to their rooms', async ({ page }) => {
  await open(page, '#mode=floor&floor=47');
  await settled(page);
  const result = await page.evaluate(() => {
    const labels = Array.from(document.querySelectorAll<HTMLElement>('.room-label')).filter((e) => !e.hidden);
    const chips = Array.from(document.querySelectorAll<HTMLElement>('.band-chip')).filter((e) => !e.hidden);
    const view = document.getElementById('view-root')!.getBoundingClientRect();
    const boxes = [...labels, ...chips].map((e) => e.getBoundingClientRect());
    const lines = Array.from(document.querySelectorAll<SVGLineElement>('#label-leaders .leader-line')).filter(
      (l) => l.getAttribute('display') !== 'none',
    );
    let crossings = 0;
    for (const line of lines) {
      const x1 = Number(line.getAttribute('x1')) + view.left;
      const y1 = Number(line.getAttribute('y1')) + view.top;
      const x2 = Number(line.getAttribute('x2')) + view.left;
      const y2 = Number(line.getAttribute('y2')) + view.top;
      for (let i = 1; i < 40; i += 1) {
        const x = x1 + ((x2 - x1) * i) / 40;
        const y = y1 + ((y2 - y1) * i) / 40;
        for (const b of boxes) if (x > b.left + 1 && x < b.right - 1 && y > b.top + 1 && y < b.bottom - 1) crossings += 1;
      }
    }
    return { labels: labels.length, lines: lines.length, crossings };
  });
  expect(result.labels).toBeGreaterThanOrEqual(3);
  expect(result.lines).toBeGreaterThanOrEqual(1);
  expect(result.crossings).toBe(0);
});

// ---------------------------------------------------------------- context loss

async function loseContext(page: Page): Promise<void> {
  await page.evaluate(() => {
    const gl = (document.getElementById('tower-canvas') as HTMLCanvasElement).getContext('webgl2')!;
    // getExtension() returns null once the context is lost: keep the handle for restoreContext().
    const ext = gl.getExtension('WEBGL_lose_context')!;
    (window as unknown as { __loseExt: WEBGL_lose_context }).__loseExt = ext;
    ext.loseContext();
  });
}

async function restoreContext(page: Page): Promise<void> {
  await page.evaluate(() => {
    (window as unknown as { __loseExt: WEBGL_lose_context }).__loseExt.restoreContext();
  });
}

const glPhase = (page: Page) => page.locator('#view-root').getAttribute('data-gl');

test('context loss: paused + announced, restore re-renders with state preserved', async ({ page }, info) => {
  test.setTimeout(120_000);
  // The intentional loss makes Chrome log WebGL lost-context diagnostics; nothing else is allowed.
  allowedErrors.set(page, /CONTEXT_LOST|context lost/i);
  await open(page, '#mode=floor&floor=47&light=dusk');
  await settled(page);
  await openSheet(page, info);
  await page.locator('#tour-start').click();
  await page.waitForTimeout(1500);
  await page.locator('#tour-next').click();
  await page.locator('#tour-next').click();
  await page.locator('#tour-next').click();
  await page.locator('#tour-next').click();
  await settled(page);
  const stateBefore = await st(page);
  const envBefore = await env(page);
  expect(envBefore.tour).toMatchObject({ active: true, index: 4 });
  expect(envBefore.heroLevel).toBe(47);

  await loseContext(page);
  await expect(page.locator('#view-root')).toHaveAttribute('data-gl', 'lost');
  await expect(page.locator('#gl-status')).toBeVisible();
  await expect(page.locator('#gl-status')).toContainText('3D view paused');
  expect(await live(page)).toContain('3D view paused');

  // Paused: nothing renders, whatever the user does.
  const frozen = await renders(page);
  await page.locator('#tower-canvas').focus();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Shift+Equal');
  await page.waitForTimeout(800);
  expect(await renders(page)).toBe(frozen);

  // restoreContext only fires 'webglcontextrestored' if the lost event was default-prevented.
  await restoreContext(page);
  await expect(page.locator('#view-root')).toHaveAttribute('data-gl', 'running');
  await expect(page.locator('#gl-status')).toBeHidden();
  expect(await live(page)).toContain('3D view restored');
  await page.waitForTimeout(800);
  expect(await renders(page)).toBeGreaterThan(frozen);

  // State preserved and the scene really draws again.
  expect(await st(page)).toEqual(stateBefore);
  const envAfter = await env(page);
  expect(envAfter.lighting).toBe('dusk');
  expect(envAfter.tour).toMatchObject({ active: true, index: 4 });
  expect(envAfter.heroLevel).toBe(47);
  expect(envAfter.windowLightsVisible).toBe(true);
  expect(await page.evaluate(() => window.__tower!.readCenterPixels())).toBeGreaterThan(0);
  expect(await page.evaluate(() => window.__tower!.glNoError())).toBe(true);
  expect(await page.locator('.room-label:not([hidden])').count()).toBeGreaterThanOrEqual(3);
  await expectNoOverlaps(page, 'after restore');
  const stats = await page.evaluate(() => window.__tower!.getStats());
  expect(stats.calls).toBeLessThan(isMobile(info) ? 60 : 80);

  // Idle again afterwards, and the app still responds.
  const idle = await renders(page);
  await page.waitForTimeout(1500);
  expect(await renders(page)).toBe(idle);
  await page.locator('#tour-prev').click();
  await page.waitForTimeout(800);
  expect((await env(page)).tour.index).toBe(3);

  // A second cycle behaves identically (no stale handlers / leaked state).
  await loseContext(page);
  await expect(page.locator('#view-root')).toHaveAttribute('data-gl', 'lost');
  await restoreContext(page);
  await expect(page.locator('#view-root')).toHaveAttribute('data-gl', 'running');
  expect(await page.evaluate(() => window.__tower!.readCenterPixels())).toBeGreaterThan(0);
  expect((await env(page)).tour.index).toBe(3);
});

test('context loss without restore falls back to the static view after the timeout', async ({ page }, info) => {
  allowedErrors.set(page, /CONTEXT_LOST|context lost/i);
  // Test hook: ?glTimeout=<ms> is honoured only together with ?debug (see main.ts).
  await open(page, '#mode=exploded&explode=1', '&glTimeout=700');
  await settled(page);
  await openSheet(page, info);
  await loseContext(page);
  await expect(page.locator('#view-root')).toHaveAttribute('data-gl', 'lost');
  // Not yet: still waiting inside the timeout.
  await expect(page.locator('.poster-svg')).toBeHidden();
  await expect(page.locator('#view-root')).toHaveAttribute('data-gl', 'fallback', { timeout: 5000 });
  await expect(page.locator('.poster-svg')).toBeVisible();
  await expect(page.locator('.floor-list li')).toHaveCount(50);
  await expect(page.locator('#tower-canvas.is-hidden')).toBeAttached();
  await expect(page.locator('#hud')).toBeHidden();
  await expect(page.locator('.fallback-notice')).toContainText('could not be recovered');
  expect(await live(page)).toContain('could not be recovered');
  const frozen = await renders(page);
  // A late restore does not resurrect the broken view.
  await restoreContext(page);
  await page.waitForTimeout(800);
  expect(await glPhase(page)).toBe('fallback');
  expect(await renders(page)).toBe(frozen);
  const l = await layout(page);
  expect(l.scrollH).toBeLessThanOrEqual(l.innerH + 1);
});

test('the restore timeout cannot be shortened without ?debug (production keeps 5 s)', async ({ page }) => {
  allowedErrors.set(page, /CONTEXT_LOST|context lost/i);
  await page.goto('/?glTimeout=100&debug=1');
  await page.waitForFunction(() => window.__tower !== undefined);
  await page.goto('/?glTimeout=100'); // no debug hook exposed
  await page.waitForSelector('#tower-canvas');
  await page.waitForTimeout(1500);
  await loseContext(page);
  await expect(page.locator('#view-root')).toHaveAttribute('data-gl', 'lost');
  await page.waitForTimeout(1500); // well past 100 ms, well inside 5 s
  expect(await glPhase(page)).toBe('lost');
  await restoreContext(page);
  await expect(page.locator('#view-root')).toHaveAttribute('data-gl', 'running');
});

// ---------------------------------------------------------------- static fallback entries

/** Shared assertions: the HUD is gone (not tabbable), the static view is clean and focused. */
async function expectCleanFallback(page: Page): Promise<void> {
  await expect(page.locator('.fallback-root')).toBeVisible();
  await expect(page.locator('.poster-svg')).toBeVisible();
  await expect(page.locator('.floor-list li')).toHaveCount(50);
  await expect(page.locator('#floor-list-heading')).toHaveText('All 50 floors');
  await expect(page.locator('#hud')).toBeHidden();
  await expect(page.locator('#tower-canvas.is-hidden')).toBeAttached();
  await expect(page.locator('#view-root')).toHaveAttribute('data-gl', 'fallback');
  // Nothing in the HUD can take focus or be reached by touch.
  const tabbableInHud = await page.evaluate(
    () =>
      Array.from(document.querySelectorAll<HTMLElement>('#hud button, #hud input')).filter(
        (e) => e.getClientRects().length > 0,
      ).length,
  );
  expect(tabbableInHud, 'tabbable #hud controls').toBe(0);
  // No stray fixed UI (HUD, chips, plate) overlaps the static view.
  const fb = await boxes(page, '.fallback-root');
  const stray = await boxes(page, '#hud, .band-chip, #floor-info, #gl-status');
  const visibleStray = await page.evaluate(() =>
    Array.from(document.querySelectorAll<HTMLElement>('#hud, .band-chip, #floor-info, #gl-status')).filter(
      (e) => e.getClientRects().length > 0,
    ).length,
  );
  expect(visibleStray, 'visible 3D chrome in the fallback').toBe(0);
  for (const b of stray) for (const f of fb) expect(hit(b, f)).toBe(false);
  // Focus moved into the static view, onto a programmatic (not tab-order) target.
  const focus = await page.evaluate(() => {
    const a = document.activeElement as HTMLElement | null;
    return {
      inRoot: !!a && !!a.closest('.fallback-root'),
      id: a?.id ?? '',
      cls: a?.className ?? '',
      tabindex: a?.getAttribute('tabindex') ?? null,
    };
  });
  expect(focus.inRoot, `focus should be inside .fallback-root (got ${focus.id || focus.cls})`).toBe(true);
  expect(focus.tabindex).toBe('-1');
  const layoutNow = await layout(page);
  expect(layoutNow.scrollH).toBeLessThanOrEqual(layoutNow.innerH + 1);
}

test('?nowebgl: clean static fallback, HUD hidden and not tabbable, focus on the floor list', async ({ page }) => {
  await page.goto('/?nowebgl=1');
  await page.waitForSelector('.fallback-root:not([hidden]) .poster-svg');
  await expectCleanFallback(page);
  await expect(page.locator('#floor-list-heading')).toBeFocused();
  expect(await page.locator('.fallback-root').count()).toBe(1);
});

test('createRenderer failing only on #tower-canvas still lands in the static fallback, 0 pageerrors', async ({ page }) => {
  // three.js logs the failure through console.error; that is expected here.
  allowedErrors.set(page, /Error creating WebGL context|WebGLRenderer/i);
  const pageErrors: string[] = [];
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  // The offscreen probe canvas keeps its context; only #tower-canvas gets null.
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...args: unknown[]) {
      if (this.id === 'tower-canvas') return null;
      return (orig as (...a: unknown[]) => unknown).apply(this, args);
    } as typeof HTMLCanvasElement.prototype.getContext;
  });
  await page.goto('/');
  await page.waitForSelector('.fallback-root:not([hidden]) .poster-svg');
  await expectCleanFallback(page);
  await expect(page.locator('#floor-list-heading')).toBeFocused();
  expect(pageErrors, 'uncaught page errors').toEqual([]);
});

// ---------------------------------------------------------------- public readiness

test('public readiness: same-origin requests only, zero cookies, strict CSP, no inline code', async ({ page, context }, info) => {
  const requests: string[] = [];
  page.on('request', (r) => requests.push(r.url()));
  await open(page);
  const origin = new URL(page.url()).origin;
  await openSheet(page, info);
  await page.locator('[data-mode="exploded"]').click();
  await page.locator('#floor').fill('5');
  await page.locator('#lighting-toggle').click();
  await page.locator('#tour-start').click();
  await page.waitForTimeout(1500);

  expect(requests.length).toBeGreaterThan(2);
  for (const url of requests) {
    const u = new URL(url);
    expect(['data:', 'blob:'].includes(u.protocol) || u.origin === origin, `third-party request: ${url}`).toBe(true);
  }
  expect(await context.cookies()).toEqual([]);
  expect(await page.evaluate(() => document.cookie)).toBe('');

  const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
  expect(csp).toBe(CSP);
  expect(await page.locator('script:not([src])').count()).toBe(0);
  expect(await page.locator('style').count()).toBe(0);

  const html = await (await page.request.get('/')).text();
  expect(html).not.toMatch(/\sstyle\s*=/i);
  expect(html).not.toMatch(/<script(?![^>]*\bsrc=)[^>]*>/i);
  expect(html).not.toMatch(/\son[a-z]+\s*=/i);
});
