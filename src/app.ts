// app.ts — Phase 2 wiring: mode reducer + hash sync, eased transitions,
// render-on-demand loop, HUD, band labels, keyboard, picking, debug hooks.
import { ARCHETYPE_INFO, BANDS, floorByLevel } from './tower-manifest';
import { INITIAL_STATE, parseHash, serializeHash, viewReducer, type ViewState } from './mode-state';
import { TowerScene } from './tower-scene';

const TRANSITION_MS = 750;

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function forcedFallback(): boolean {
  return /[?&](forceFallback|noWebGL)=1/.test(window.location.search);
}

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`missing #${id}`);
  return el;
}

export function initApp(): void {
  const viewport = $('viewport');
  const canvas = document.getElementById('scene') as HTMLCanvasElement | null;
  const fallback = $('fallback');
  const floorList = $('floor-list');

  if (!canvas || forcedFallback()) {
    showFallback(fallback, floorList, canvas);
    return;
  }

  let tower: TowerScene;
  try {
    tower = new TowerScene(canvas);
  } catch (err) {
    (window as unknown as { __towerError: unknown }).__towerError =
      err instanceof Error ? `${err.name}: ${err.message}\n${err.stack ?? ''}` : String(err);
    showFallback(fallback, floorList, canvas);
    return;
  }

  // WebGL context loss: pause rendering and surface the static view.
  // (Full context-restore arrives in Phase 4; the no-WebGL fallback is Phase 1.)
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    stopLoop();
    showFallback(fallback, floorList, canvas);
  });

  const hud = $('hud');
  const drawerToggle = $('drawer-toggle') as HTMLButtonElement;
  const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mode]'));
  const explodeSlider = $('explode') as HTMLInputElement;
  const explodeValue = $('explode-value');
  const floorScrubber = $('floor') as HTMLInputElement;
  const floorValue = $('floor-value');
  const floorInfo = $('floor-info');
  const floorTitle = $('floor-title');
  const floorMeta = $('floor-meta');
  const floorFeatures = $('floor-features');
  const bandList = $('band-list');
  const bandLabels = $('band-labels');
  const zoomIn = $('zoom-in') as HTMLButtonElement;
  const zoomOut = $('zoom-out') as HTMLButtonElement;
  const resetView = $('reset-view') as HTMLButtonElement;

  // Mobile: drawer collapsed by default in Overview so the tower fills the screen.
  if (window.innerWidth < 768) hud.classList.add('collapsed');
  drawerToggle.setAttribute('aria-expanded', String(!hud.classList.contains('collapsed')));
  drawerToggle.addEventListener('click', () => {
    setDrawer(hud.classList.contains('collapsed'));
    kick();
  });

  let state: ViewState = sanitize(parseHash(window.location.hash));
  let displayedExplode = state.explodeT;
  let displayedSlide = state.selectedFloor === null ? 0 : 1;
  let tweenFrom = displayedExplode;
  let tweenTo = state.explodeT;
  let tweenStart = 0;
  let tweenActive = false;
  let slideFrom = displayedSlide;
  let slideTo = displayedSlide;
  let dirty = true;
  let lastStats = { calls: 0, triangles: 0, renderer: '' };

  const bandChips = new Map<string, HTMLSpanElement>();
  for (const band of BANDS) {
    const chip = document.createElement('span');
    chip.className = 'band-chip';
    chip.textContent = band.label;
    chip.style.borderColor = band.tint;
    chip.hidden = true;
    bandLabels.appendChild(chip);
    bandChips.set(band.id, chip);

    const li = document.createElement('li');
    const dot = document.createElement('i');
    dot.style.background = band.tint;
    li.append(dot, document.createTextNode(band.label));
    bandList.appendChild(li);
  }

  function sanitize(s: ViewState): ViewState {
    if (s.mode === 'floorIsolate' && (s.selectedFloor === null || s.selectedFloor < 1)) {
      return { ...s, selectedFloor: 23 };
    }
    return s;
  }

  function dispatch(action: Parameters<typeof viewReducer>[1]): void {
    const next = sanitize(viewReducer(state, action));
    if (next === state) return;
    const explodeChanged = next.explodeT !== state.explodeT;
    const selChanged = next.selectedFloor !== state.selectedFloor;
    state = next;
    if (explodeChanged || selChanged) startTween();
    replaceHash();
    syncHud();
    kick();
  }

  function startTween(): void {
    tweenFrom = displayedExplode;
    tweenTo = state.explodeT;
    slideFrom = displayedSlide;
    slideTo = state.selectedFloor === null ? 0 : 1;
    if (reducedMotion() || (tweenFrom === tweenTo && slideFrom === slideTo)) {
      displayedExplode = tweenTo;
      displayedSlide = slideTo;
      tweenActive = false;
      dirty = true;
      return;
    }
    tweenStart = performance.now();
    tweenActive = true;
  }

  function replaceHash(): void {
    const hash = serializeHash(state);
    if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
  }

  window.addEventListener('hashchange', () => {
    const next = sanitize(parseHash(window.location.hash));
    if (next.mode !== state.mode || next.explodeT !== state.explodeT || next.selectedFloor !== state.selectedFloor) {
      state = next;
      startTween();
      syncHud();
      kick();
    }
  });

  function setDrawer(open: boolean): void {
    hud.classList.toggle('collapsed', !open);
    drawerToggle.setAttribute('aria-expanded', String(open));
  }

  function syncHud(): void {
    // Mobile drawer stays collapsed by default in Overview so the 3D tower
    // fills the screen; it opens automatically once there is mode/floor UI
    // state worth showing, and collapses again on return to Overview.
    if (window.innerWidth < 768) setDrawer(state.mode !== 'overview');

    for (const btn of modeButtons) {
      const active =
        btn.dataset.mode === 'overview' ? state.mode === 'overview' : state.mode !== 'overview';
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    explodeSlider.value = String(Math.round(state.explodeT * 100));
    explodeValue.textContent = `${Math.round(state.explodeT * 100)}%`;
    const lvl = state.selectedFloor ?? 23;
    floorScrubber.value = String(lvl);
    floorValue.textContent = `L${lvl}`;
    const spec = floorByLevel(lvl);
    if (state.mode === 'floorIsolate' && spec) {
      const info = ARCHETYPE_INFO[spec.archetype];
      floorInfo.hidden = false;
      floorTitle.textContent = spec.label;
      floorMeta.textContent = `${info.name} · ${spec.band} band · ${spec.heightM.toFixed(1)} m storey · ${spec.rooms === 0 ? 'no guest keys' : `~${spec.rooms} keys`} (theoretical)`;
      floorFeatures.textContent = '';
      for (const f of spec.features) {
        const li = document.createElement('li');
        li.textContent = f;
        floorFeatures.appendChild(li);
      }
    } else {
      floorInfo.hidden = true;
    }
  }

  // -- controls --------------------------------------------------------------

  for (const btn of modeButtons) {
    btn.addEventListener('click', () => {
      if (btn.dataset.mode === 'overview') dispatch({ type: 'COLLAPSE' });
      else dispatch({ type: 'ENTER_EXPLODED' });
    });
  }

  explodeSlider.addEventListener('input', () => {
    dispatch({ type: 'EXPLODE_SET', value: Number(explodeSlider.value) / 100 });
  });

  floorScrubber.addEventListener('input', () => {
    dispatch({ type: 'SELECT_FLOOR', level: Number(floorScrubber.value) });
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      dispatch({ type: 'ESC' });
    }
  });

  canvas.tabIndex = 0;
  canvas.addEventListener('click', (e) => {
    const level = tower.pickFloor(e.clientX, e.clientY);
    if (level !== null) dispatch({ type: 'SELECT_FLOOR', level });
  });
  canvas.addEventListener('keydown', (e) => {
    const step = 6;
    if (e.key === '+' || e.key === '=') {
      e.preventDefault();
      tower.dolly(1 / 1.15);
      kick();
    } else if (e.key === '-' || e.key === '_') {
      e.preventDefault();
      tower.dolly(1.15);
      kick();
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      rotateAzimuth(-step);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      rotateAzimuth(step);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      tiltPolar(-step);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      tiltPolar(step);
    }
  });

  function rotateAzimuth(deg: number): void {
    const offset = tower.camera.position.clone().sub(tower.controls.target);
    const angle = (deg * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const x = offset.x * cos - offset.z * sin;
    const z = offset.x * sin + offset.z * cos;
    offset.x = x;
    offset.z = z;
    tower.camera.position.copy(tower.controls.target).add(offset);
    tower.camera.lookAt(tower.controls.target);
    dirty = true;
    kick();
  }

  function tiltPolar(deg: number): void {
    const offset = tower.camera.position.clone().sub(tower.controls.target);
    // Small polar tilt via Y shift clamped by OrbitControls on next update.
    offset.y += ((deg * Math.PI) / 180) * offset.length() * 0.2;
    tower.camera.position.copy(tower.controls.target).add(offset);
    tower.camera.lookAt(tower.controls.target);
    dirty = true;
    kick();
  }

  zoomIn.addEventListener('click', () => {
    tower.dolly(1 / 1.25);
    kick();
  });
  zoomOut.addEventListener('click', () => {
    tower.dolly(1.25);
    kick();
  });
  resetView.addEventListener('click', () => {
    tower.frameTower(true);
    dirty = true;
    kick();
  });

  tower.controls.addEventListener('change', () => {
    dirty = true;
    kick();
  });
  tower.controls.addEventListener('start', () => kick());

  // -- sizing ------------------------------------------------------------------

  let rafId = 0;
  let running = false;

  function fit(): void {
    const rect = viewport.getBoundingClientRect();
    tower.applyDprCap();
    tower.resize(rect.width, rect.height);
    dirty = true;
    kick();
  }
  new ResizeObserver(() => fit()).observe(viewport);
  window.addEventListener('resize', () => fit());
  fit();

  // -- render-on-demand loop -----------------------------------------------------

  function kick(): void {
    if (running) return;
    running = true;
    rafId = requestAnimationFrame(frame);
  }

  function stopLoop(): void {
    running = false;
    cancelAnimationFrame(rafId);
  }

  function frame(now: number): void {
    if (tweenActive) {
      const elapsed = now - tweenStart;
      const raw = Math.min(1, elapsed / TRANSITION_MS);
      const eased = easeInOutCubic(raw);
      displayedExplode = tweenFrom + (tweenTo - tweenFrom) * eased;
      displayedSlide = slideFrom + (slideTo - slideFrom) * eased;
      if (raw >= 1) {
        displayedExplode = tweenTo;
        displayedSlide = slideTo;
        tweenActive = false;
      }
      dirty = true;
    }

    const moved = tower.controls.update();
    if (tower.needsLayout(displayedExplode, state.selectedFloor)) {
      tower.layout(displayedExplode, state.selectedFloor);
      dirty = true;
    }
    if (state.selectedFloor !== null) {
      tower.setSlide(displayedSlide, displayedExplode);
      if (tweenActive) dirty = true;
    }

    if (dirty || moved || tweenActive) {
      lastStats = tower.render();
      positionLabels();
      dirty = false;
    }

    if (tweenActive || moved) {
      rafId = requestAnimationFrame(frame);
    } else {
      running = false;
    }
  }

  function positionLabels(): void {
    const rect = viewport.getBoundingClientRect();
    const show = displayedExplode > 0.3;
    for (const band of BANDS) {
      const chip = bandChips.get(band.id);
      if (!chip) continue;
      if (!show) {
        chip.hidden = true;
        continue;
      }
      const anchor = tower.bandAnchor(band.id, displayedExplode);
      const p = tower.projectToScreen(anchor, rect.width, rect.height);
      if (p.behind) {
        chip.hidden = true;
        continue;
      }
      chip.hidden = false;
      chip.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px) translate(10px, -50%)`;
    }
  }

  syncHud();
  replaceHash();
  startTween();
  kick();

  // Debug hooks for Playwright proof (render counts, draw calls, state).
  (window as unknown as { __tower: unknown }).__tower = {
    getState: () => ({ ...state }),
    get renderCount() {
      return tower.renderCount;
    },
    get stats() {
      return { ...lastStats };
    },
    get displayed() {
      return { explodeT: displayedExplode, slide: displayedSlide };
    },
    selectFloor: (level: number) => dispatch({ type: 'SELECT_FLOOR', level }),
    setExplode: (t: number) => dispatch({ type: 'EXPLODE_SET', value: t }),
    esc: () => dispatch({ type: 'ESC' }),
    /** Render synchronously, then read back centre pixels (same task, no preserveDrawingBuffer needed). */
    readCenterPixels: (): number => {      tower.layout(displayedExplode, state.selectedFloor);
      tower.render();
      const gl = canvas.getContext('webgl2');
      if (!gl) return -1;
      const w = gl.drawingBufferWidth;
      const h = gl.drawingBufferHeight;
      const px = new Uint8Array(4 * 64);
      gl.readPixels(Math.floor(w / 2) - 4, Math.floor(h / 2) - 4, 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let sum = 0;
      for (const v of px) sum += v;
      dirty = true;
      kick();
      return sum;
    },
    /** Synchronous render followed by gl.getError: true when the GL error flag is clean. */
    glNoError: (): boolean => {
      tower.layout(displayedExplode, state.selectedFloor);
      tower.render();
      const gl = canvas.getContext('webgl2');
      dirty = true;
      kick();
      return gl ? gl.getError() === gl.NO_ERROR : false;
    },
  };
}

function showFallback(
  fallback: HTMLElement,
  floorList: HTMLElement,
  canvas: HTMLCanvasElement | null,
): void {
  if (canvas) canvas.hidden = true;
  fallback.hidden = false;
  if (floorList.childElementCount === 0) {
    for (let level = 1; level <= 50; level += 1) {
      const spec = floorByLevel(level);
      const li = document.createElement('li');
      li.textContent = spec ? spec.label : `Level ${level}`;
      floorList.appendChild(li);
    }
  }
  (window as unknown as { __tower: unknown }).__tower = {
    getState: () => ({ ...INITIAL_STATE }),
    renderCount: 0,
    stats: { calls: 0, triangles: 0, renderer: 'none (fallback)' },
    fallback: true,
  };
}
