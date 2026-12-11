import * as THREE from 'three';
import { buildTower } from './scene/buildTower';
import { createCameraRig } from './scene/createCamera';
import { applyOrbitDistance, fitCameraToTower, type FitCameraResult } from './scene/fitCamera';
import { boxFullyInNdc, ndcExtentsForBox } from './scene/boundsInView';
import { createRenderer } from './scene/createRenderer';
import { mountFallback } from './ui/fallback';
import { attachKeyboardNav } from './ui/keyboard';
import { ARCHETYPE_INFO } from './data/archetype-info';
import { ALL_BANDS, TOWER_FLOORS } from './data/tower-manifest';
import { INITIAL_STATE, parseHash, serializeHash, viewReducer, type ViewAction, type ViewState } from './mode-state';
import { bandGroups, createExplodeRig, type ExplodeRig } from './scene/explode';
import { createCutawayShell, type CutawayShell } from './scene/cutaway';
import { archetypeTint } from './scene/materials';

export type ViewMode = 'overview';

const TRANSITION_MS = 750;
const LABEL_ANCHOR_X = 16;

export function detectWebGL2(): boolean {
  try {
    const test = document.createElement('canvas');
    const gl = test.getContext('webgl2');
    return gl !== null;
  } catch {
    return false;
  }
}

function shouldExposeDebug(): boolean {
  if (import.meta.env.DEV) return true;
  return new URLSearchParams(window.location.search).has('debug');
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function reducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function req<T extends HTMLElement>(id: string): T | null {
  const el = document.getElementById(id);
  return el instanceof HTMLElement ? (el as T) : null;
}

function boot(): void {
  const canvas = document.getElementById('tower-canvas');
  const fallbackRoot = document.getElementById('fallback-root');
  const viewRoot = document.getElementById('view-root');

  if (!(canvas instanceof HTMLCanvasElement) || !fallbackRoot || !viewRoot) {
    return;
  }

  const container = viewRoot;

  const webglForcedOff = new URLSearchParams(window.location.search).has('nowebgl');
  const hasWebGL = !webglForcedOff && detectWebGL2();

  if (!hasWebGL) {
    canvas.classList.add('is-hidden');
    mountFallback(fallbackRoot);
    return;
  }

  const ctx = createRenderer(canvas);
  const { root: tower, heightM, bounds } = buildTower();
  ctx.scene.add(tower);

  const rig = createCameraRig({ canvas, towerHeightM: heightM });
  const { camera, controls } = rig;

  // ---- Phase 2: explode rig + cutaway shell (additive; tower untouched) ----
  const explodeRig: ExplodeRig | null = createExplodeRig(tower, heightM);
  const shell: CutawayShell = createCutawayShell();
  ctx.scene.add(shell.group);

  let state: ViewState = { ...INITIAL_STATE, ...parseHash(window.location.hash) };
  let displayedExplode = state.explodeT;
  let displayedSlide = state.selectedFloor === null ? 0 : 1;
  let tweenFrom = displayedExplode;
  let tweenTo = state.explodeT;
  let slideFrom = displayedSlide;
  let slideTo = displayedSlide;
  let tweenStart = 0;
  let tweenActive = false;
  let tweenRaf = 0;

  // ---- Phase 2: HUD wiring (progressive enhancement over the Phase 1 page) ----
  const hud = req<HTMLElement>('hud');
  const drawerToggle = req<HTMLButtonElement>('drawer-toggle');
  const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mode]'));
  const explodeSlider = req<HTMLInputElement>('explode');
  const explodeValue = req<HTMLElement>('explode-value');
  const floorScrubber = req<HTMLInputElement>('floor');
  const floorValue = req<HTMLElement>('floor-value');
  const floorInfo = req<HTMLElement>('floor-info');
  const floorTitle = req<HTMLElement>('floor-title');
  const floorMeta = req<HTMLElement>('floor-meta');
  const floorFeatures = req<HTMLElement>('floor-features');
  const bandList = req<HTMLElement>('band-list');
  const bandLabels = req<HTMLElement>('band-labels');
  const zoomInBtn = req<HTMLButtonElement>('zoom-in');
  const zoomOutBtn = req<HTMLButtonElement>('zoom-out');
  const resetViewBtn = req<HTMLButtonElement>('reset-view');
  const hudPresent = hud !== null && explodeSlider !== null && floorScrubber !== null;

  const bandChips = new Map<string, HTMLSpanElement>();
  if (bandLabels && bandList) {
    const groups = bandGroups((level) => {
      const spec = TOWER_FLOORS[level - 1];
      const tint = spec ? archetypeTint(spec.archetype) : new THREE.Color('#ffffff');
      return `#${tint.getHexString()}`;
    });
    for (const band of groups) {
      const chip = document.createElement('span');
      chip.className = 'band-chip';
      chip.textContent = band.label;
      chip.style.borderColor = band.tintCss;
      chip.hidden = true;
      bandLabels.appendChild(chip);
      bandChips.set(band.id, chip);

      const li = document.createElement('li');
      const dot = document.createElement('i');
      dot.style.background = band.tintCss;
      li.append(dot, document.createTextNode(band.label));
      bandList.appendChild(li);
    }
  }

  function setDrawer(open: boolean): void {
    if (!hud || !drawerToggle) return;
    hud.classList.toggle('collapsed', !open);
    drawerToggle.setAttribute('aria-expanded', String(open));
  }

  function syncHud(): void {
    if (!hudPresent) return;
    for (const btn of modeButtons) {
      const active = btn.dataset.mode === 'overview' ? state.mode === 'overview' : state.mode !== 'overview';
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
    if (explodeSlider && explodeValue) {
      explodeSlider.value = String(Math.round(state.explodeT * 100));
      explodeValue.textContent = `${Math.round(state.explodeT * 100)}%`;
    }
    const lvl = state.selectedFloor ?? 23;
    if (floorScrubber && floorValue) {
      floorScrubber.value = String(lvl);
      floorValue.textContent = `L${lvl}`;
    }
    const spec = TOWER_FLOORS[lvl - 1];
    if (floorInfo && floorTitle && floorMeta && floorFeatures) {
      if (state.mode === 'floorIsolate' && spec) {
        const info = ARCHETYPE_INFO[spec.archetype];
        floorInfo.hidden = false;
        floorTitle.textContent = spec.label;
        floorMeta.textContent =
          `${info.name} · ${spec.band} band · ${spec.heightM.toFixed(1)} m storey · ` +
          `${info.rooms === 0 ? 'no guest keys' : `~${info.rooms} keys`} (theoretical)`;
        floorFeatures.textContent = '';
        for (const f of info.features) {
          const li = document.createElement('li');
          li.textContent = f;
          floorFeatures.appendChild(li);
        }
      } else {
        floorInfo.hidden = true;
      }
    }
    if (window.innerWidth < 768) setDrawer(state.mode !== 'overview');
  }

  function replaceHash(): void {
    const hash = serializeHash(state);
    if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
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
      cancelAnimationFrame(tweenRaf);
      paint();
      return;
    }
    tweenStart = performance.now();
    if (!tweenActive) {
      tweenActive = true;
      tweenRaf = requestAnimationFrame(tweenFrame);
    }
  }

  function tweenFrame(now: number): void {
    if (!tweenActive) return;
    const raw = Math.min(1, (now - tweenStart) / TRANSITION_MS);
    const eased = easeInOutCubic(raw);
    displayedExplode = tweenFrom + (tweenTo - tweenFrom) * eased;
    displayedSlide = slideFrom + (slideTo - slideFrom) * eased;
    if (raw >= 1) {
      displayedExplode = tweenTo;
      displayedSlide = slideTo;
      tweenActive = false;
    }
    paint();
    if (tweenActive) tweenRaf = requestAnimationFrame(tweenFrame);
  }

  function dispatch(action: ViewAction): void {
    const next = viewReducer(state, action);
    if (next === state) return;
    state = next;
    if (explodeRig && state.selectedFloor !== null) {
      shell.setFloor(state.selectedFloor, explodeRig.floorCenterY(state.selectedFloor, state.explodeT));
    } else {
      shell.hide();
    }
    startTween();
    replaceHash();
    syncHud();
  }

  window.addEventListener('hashchange', () => {
    const next = parseHash(window.location.hash);
    if (next.mode !== state.mode || next.explodeT !== state.explodeT || next.selectedFloor !== state.selectedFloor) {
      dispatch({ type: 'HASH_RESTORE', hash: window.location.hash });
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.mode !== 'overview') {
      dispatch({ type: 'ESC' });
    }
  });

  if (hudPresent && drawerToggle && hud) {
    if (window.innerWidth < 768) setDrawer(false);
    else setDrawer(true);
    drawerToggle.addEventListener('click', () => {
      setDrawer(hud.classList.contains('collapsed'));
      paint();
    });
    for (const btn of modeButtons) {
      btn.addEventListener('click', () => {
        if (btn.dataset.mode === 'overview') dispatch({ type: 'COLLAPSE' });
        else dispatch({ type: 'ENTER_EXPLODED' });
      });
    }
    explodeSlider?.addEventListener('input', () => {
      if (explodeSlider) dispatch({ type: 'EXPLODE_SET', value: Number(explodeSlider.value) / 100 });
    });
    floorScrubber?.addEventListener('input', () => {
      if (floorScrubber) dispatch({ type: 'SELECT_FLOOR', level: Number(floorScrubber.value) });
    });
  }

  function zoomBy(factor: number): void {
    if (!lastFit) return;
    const offset = camera.position.clone().sub(controls.target);
    offset.setLength(
      THREE.MathUtils.clamp(offset.length() * factor, lastFit.minDistance, lastFit.maxDistance),
    );
    camera.position.copy(controls.target).add(offset);
    camera.lookAt(controls.target);
    paint();
  }

  zoomInBtn?.addEventListener('click', () => zoomBy(1 / 1.25));
  zoomOutBtn?.addEventListener('click', () => zoomBy(1.25));
  resetViewBtn?.addEventListener('click', () => {
    ensureCameraFrame();
    paint();
  });

  // Click (not drag) on a floor plate isolates it.
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downX = 0;
  let downY = 0;
  canvas.addEventListener('pointerdown', (e) => {
    downX = e.clientX;
    downY = e.clientY;
  });
  canvas.addEventListener('click', (e) => {
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(pointer, camera);
    const targets: THREE.Object3D[] = [];
    for (const name of ['floor-cores', 'floor-slab-edges']) {
      const o = tower.getObjectByName(name);
      if (o) targets.push(o);
    }
    if (targets.length === 0) return;
    const hits = raycaster.intersectObjects(targets, false);
    const first = hits[0];
    const id = first?.instanceId;
    if (first && id !== undefined) {
      dispatch({ type: 'SELECT_FLOOR', level: id + 1 });
    }
  });

  function positionLabels(): void {
    if (!bandLabels || bandChips.size === 0) return;
    const rect = container.getBoundingClientRect();
    const show = displayedExplode > 0.3;
    const v = new THREE.Vector3();
    for (const bandId of ALL_BANDS) {
      const chip = bandChips.get(bandId);
      if (!chip) continue;
      if (!show || !explodeRig) {
        chip.hidden = true;
        continue;
      }
      v.set(LABEL_ANCHOR_X, explodeRig.bandCenterY(bandId, displayedExplode), 0).project(camera);
      if (v.z > 1) {
        chip.hidden = true;
        continue;
      }
      chip.hidden = false;
      const x = (v.x * 0.5 + 0.5) * rect.width;
      const y = (-v.y * 0.5 + 0.5) * rect.height;
      chip.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(10px, -50%)`;
    }
  }

  // ---- Phase 1 boot (render on demand; preserved) ----

  let animationFrame = 0;
  let cameraFramed = false;
  let lastFramedAspect = 0;
  let dampFramesRemaining = 0;
  let suppressChangePaint = false;
  let lastFit: FitCameraResult | null = null;

  function sizeFromContainer(): { w: number; h: number } {
    return {
      w: Math.max(1, Math.floor(container.clientWidth)),
      h: Math.max(1, Math.floor(container.clientHeight)),
    };
  }

  function applyCameraFit(aspect: number): FitCameraResult {
    suppressChangePaint = true;
    lastFit = fitCameraToTower(camera, controls, bounds, aspect);
    suppressChangePaint = false;
    cameraFramed = true;
    lastFramedAspect = aspect;
    return lastFit;
  }

  function ensureCameraFrame(): void {
    const { w, h } = sizeFromContainer();
    if (h < 80) return;
    applyCameraFit(w / h);
  }

  function paint(): void {
    const { w, h } = sizeFromContainer();
    if (h < 80) return;
    ctx.applySize(w, h);
    const aspect = w / h;
    const aspectBucket =
      aspect < 0.85 ? 'portrait' : aspect > 1.25 ? 'landscape' : 'square';
    const lastBucket = cameraFramed
      ? (lastFramedAspect < 0.85
          ? 'portrait'
          : lastFramedAspect > 1.25
            ? 'landscape'
            : 'square')
      : '';
    if (!cameraFramed || aspectBucket !== lastBucket) {
      applyCameraFit(aspect);
    }
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    rig.clampTarget();
    if (explodeRig && explodeRig.needsLayout(displayedExplode, state.selectedFloor)) {
      explodeRig.layout(displayedExplode, state.selectedFloor);
    }
    if (shell.floor >= 1 && explodeRig) {
      shell.recenter(explodeRig.floorCenterY(shell.floor, displayedExplode));
      shell.setSlide(displayedSlide);
    }
    ctx.render(camera);
    positionLabels();
  }

  function scheduleDamp(frames: number): void {
    if (!controls.enableDamping) return;
    dampFramesRemaining = Math.max(dampFramesRemaining, frames);
    if (animationFrame === 0) {
      animationFrame = requestAnimationFrame(dampFrame);
    }
  }

  function dampFrame(): void {
    rig.update();
    paint();
    dampFramesRemaining -= 1;
    if (dampFramesRemaining > 0) {
      animationFrame = requestAnimationFrame(dampFrame);
    } else {
      animationFrame = 0;
    }
  }

  function kickoff(): void {
    const { h } = sizeFromContainer();
    if (h < 80) {
      requestAnimationFrame(kickoff);
      return;
    }
    ensureCameraFrame();
    paint();
  }

  controls.addEventListener('change', () => {
    if (suppressChangePaint) return;
    paint();
  });
  controls.addEventListener('end', () => {
    scheduleDamp(72);
  });
  attachKeyboardNav({
    canvas,
    camera,
    controls,
    onInteract: () => {
      paint();
      scheduleDamp(48);
    },
  });

  let resizeDebounce: ReturnType<typeof setTimeout> | undefined;
  const onViewportResize = (): void => {
    if (resizeDebounce) clearTimeout(resizeDebounce);
    resizeDebounce = setTimeout(() => {
      resizeDebounce = undefined;
      const dprChanged = ctx.refreshPixelRatio();
      if (dprChanged) {
        const { w, h } = sizeFromContainer();
        if (h >= 80) ctx.applySize(w, h);
      }
      paint();
    }, 120);
  };
  const resizeObserver = new ResizeObserver(() => {
    onViewportResize();
  });
  resizeObserver.observe(container);

  if (shouldExposeDebug()) {
    window.__towerStats = () => ({
      calls: ctx.renderer.info.render.calls,
      triangles: ctx.renderer.info.render.triangles,
      renderCount: ctx.getRenderCount(),
      pixelRatio: ctx.getPixelRatio(),
      damping: rig.isDampingEnabled(),
    });
    window.__towerZoomLimits = () => {
      if (!lastFit) {
        const { w, h } = sizeFromContainer();
        lastFit = applyCameraFit(w / h);
      }
      return {
        ...lastFit,
        current: camera.position.distanceTo(controls.target),
      };
    };
    window.__towerApplyZoomLimit = (which: 'min' | 'max') => {
      if (!lastFit) {
        const { w, h } = sizeFromContainer();
        lastFit = applyCameraFit(w / h);
      }
      suppressChangePaint = true;
      const dist = applyOrbitDistance(camera, controls, which, lastFit);
      suppressChangePaint = false;
      paint();
      const ndc = ndcExtentsForBox(camera, bounds.box);
      return {
        which,
        distance: dist,
        minDistance: lastFit.minDistance,
        maxDistance: lastFit.maxDistance,
        ndc,
        fullyInView: boxFullyInNdc(ndc, 0.01),
        cameraY: camera.position.y,
      };
    };
    window.__towerNdcExtents = () => ndcExtentsForBox(camera, bounds.box);
    window.__tower = {
      getState: () => ({ ...state }),
      getRenderCount: () => ctx.getRenderCount(),
      getStats: () => ({
        calls: ctx.renderer.info.render.calls,
        triangles: ctx.renderer.info.render.triangles,
        pixelRatio: ctx.getPixelRatio(),
      }),
      getDisplayed: () => ({ explodeT: displayedExplode, slide: displayedSlide }),
      readCenterPixels: () => {
        paint();
        const gl = canvas.getContext('webgl2');
        if (!gl) return -1;
        const px = new Uint8Array(4 * 64);
        const w = gl.drawingBufferWidth;
        const h = gl.drawingBufferHeight;
        gl.readPixels(Math.floor(w / 2) - 4, Math.floor(h / 2) - 4, 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, px);
        let sum = 0;
        for (const v of px) sum += v;
        return sum;
      },
      glNoError: () => {
        paint();
        const gl = canvas.getContext('webgl2');
        if (!gl) return false;
        return gl.getError() === gl.NO_ERROR;
      },
      selectFloor: (level: number) => dispatch({ type: 'SELECT_FLOOR', level }),
      setExplode: (t: number) => dispatch({ type: 'EXPLODE_SET', value: t }),
      esc: () => dispatch({ type: 'ESC' }),
    };
  }

  if (explodeRig && state.selectedFloor !== null) {
    shell.setFloor(state.selectedFloor, explodeRig.floorCenterY(state.selectedFloor, state.explodeT));
  }
  syncHud();
  replaceHash();
  kickoff();
}

boot();
