import * as THREE from 'three';
import { buildTower } from './scene/buildTower';
import { createCameraRig } from './scene/createCamera';
import { applyOrbitDistance, fitCameraToTower, type FitCameraResult } from './scene/fitCamera';
import { boxCorners, boxFullyInNdc, ndcExtentsForBox } from './scene/boundsInView';
import { createRenderer } from './scene/createRenderer';
import { enterStaticFallback } from './ui/fallback';
import { attachKeyboardNav } from './ui/keyboard';
import { floorInfoFor } from './data/archetype-info';
import { ALL_BANDS, TOWER_FLOORS } from './data/tower-manifest';
import { INITIAL_STATE, viewReducer, type ViewAction, type ViewState } from './mode-state';
import { parseSceneHash, serializeSceneHash, toggleLighting, type Lighting } from './scene-state';
import {
  canNext,
  canPrev,
  clampStop,
  currentStop,
  TOUR_INITIAL,
  tourReducer,
  tourStatusText,
  type TourAction,
  type TourState,
} from './tour';
import { HERO_STOP_COUNT } from './data/hero-interiors';
import { createHeroInterior } from './scene/heroInterior';
import { createElevatorCar } from './scene/elevator';
import { placeLabels, type LabelRequest, type Rect } from './scene/labelLayout';
import { planLeader } from './scene/leader';
import {
  attachContextLoss,
  resolveRestoreTimeout,
  type ContextLossEffect,
  type GlPhase,
} from './scene/contextLoss';
import {
  CONTEXT_FALLBACK_MESSAGE,
  CONTEXT_LOST_MESSAGE,
  CONTEXT_RESTORED_MESSAGE,
  lightingAnnouncement,
  viewAnnouncement,
} from './ui/announce';
import { isSheetLayout, sheetBodyHeight, sheetTargetRect, type SheetMetrics } from './ui/sheet';
import { bandGroups, bandOffsetY, createExplodeRig, prettyBandName, type ExplodeRig } from './scene/explode';
import { footprint, PODIUM } from './scene/footprint';
import { createCutawayShell, SLIDE_X, type CutawayShell } from './scene/cutaway';
import { archetypeTint } from './scene/materials';

export type ViewMode = 'overview';

const TRANSITION_MS = 750;
const LABEL_ANCHOR_X = PODIUM.w / 2 + 2;
/** Minimum camera elevation (sin of ~45°) when a floor is isolated. */
const ISOLATE_MIN_ELEVATION = 0.71;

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

function bandCode(firstLevel: number): string {
  const spec = TOWER_FLOORS[firstLevel - 1];
  return spec ? floorInfoFor(spec).code : '';
}

function codeBadge(code: string): HTMLElement {
  const badge = document.createElement('b');
  badge.className = 'code-badge';
  badge.textContent = code;
  return badge;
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
    enterStaticFallback(fallbackRoot, { viewRoot: container });
    return;
  }

  let ctx: ReturnType<typeof createRenderer>;
  try {
    ctx = createRenderer(canvas);
  } catch (err) {
    // The offscreen probe passed but this canvas cannot get a context.
    console.warn(err);
    enterStaticFallback(fallbackRoot, { viewRoot: container });
    return;
  }
  const { root: tower, heightM, bounds, setDusk } = buildTower();
  ctx.scene.add(tower);

  const rig = createCameraRig({ canvas, towerHeightM: heightM });
  const { camera, controls } = rig;

  // ---- Phase 2: explode rig + cutaway shell (additive; tower untouched) ----
  const explodeRig: ExplodeRig | null = createExplodeRig(tower, heightM);
  // Only translation changes during orbit and slide. Rebuild the local corners
  // on a new selection or when the lazy furnishing batch first arrives.
  let plateFloor = -1;
  let plateCorners: THREE.Vector3[] = [];
  const shell: CutawayShell = createCutawayShell(() => {
    plateFloor = -1;
    // An active slide already has a frame queued for the new detail.
    if (!tweenActive) paint();
  });
  ctx.scene.add(shell.group);

  // ---- Phase 3: hero interiors, elevator car, dusk lighting, hero tour ----
  const hero = createHeroInterior();
  shell.group.add(hero.group);
  const elevator = createElevatorCar();
  ctx.scene.add(elevator.mesh);
  const windowLights = tower.getObjectByName('window-lights');

  const bootScene = parseSceneHash(window.location.hash);
  let state: ViewState = { ...INITIAL_STATE, ...bootScene.view };
  let lighting: Lighting = bootScene.lighting;
  let tour: TourState =
    bootScene.tourStop === null ? TOUR_INITIAL : { active: true, index: clampStop(bootScene.tourStop) };
  // Elevator rides to the selected floor with the existing transition tween.
  let carLevel = state.selectedFloor ?? 1;
  let carFrom = carLevel;
  let carTo = carLevel;
  let displayedExplode = state.explodeT;
  let displayedSlide = state.selectedFloor === null ? 0 : 1;
  let tweenFrom = displayedExplode;
  let tweenTo = state.explodeT;
  let slideFrom = displayedSlide;
  let slideTo = displayedSlide;
  let tweenStart = 0;
  let tweenActive = false;
  let tweenTimer = 0; // wall-clock deadline: completion/teardown must not wait on frame cadence
  let tweenRaf = 0;
  // Camera framing tween (target + orbit distance), eased with the explode tween.
  const camFromTarget = new THREE.Vector3();
  let camFromDist = 0;
  const camFromDir = new THREE.Vector3(0.5, 0.35, 1).normalize();
  const tweenDir = new THREE.Vector3();
  const camToDir = new THREE.Vector3(0.5, 0.35, 1).normalize();
  const camToTarget = new THREE.Vector3();
  let camToDist = 0;
  let camTweenActive = false;

  // ---- Phase 2: HUD wiring (progressive enhancement over the Phase 1 page) ----
  const hud = req<HTMLElement>('hud');
  const drawerToggle = req<HTMLButtonElement>('drawer-toggle');
  const hudBody = req<HTMLElement>('hud-body');
  const liveStatus = req<HTMLElement>('live-status');
  const glStatus = req<HTMLElement>('gl-status');
  const orbitButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-orbit]'));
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
  const tourStatus = req<HTMLElement>('tour-status');
  const tourStartBtn = req<HTMLButtonElement>('tour-start');
  const tourPrevBtn = req<HTMLButtonElement>('tour-prev');
  const tourNextBtn = req<HTMLButtonElement>('tour-next');
  const tourExitBtn = req<HTMLButtonElement>('tour-exit');
  const lightingBtn = req<HTMLButtonElement>('lighting-toggle');
  const hudPresent = hud !== null && explodeSlider !== null && floorScrubber !== null;

  const bandChips = new Map<string, HTMLSpanElement>();
  if (bandLabels && bandList) {
    const groups = bandGroups((level) => {
      const spec = TOWER_FLOORS[level - 1];
      const tint = spec ? archetypeTint(spec.archetype) : new THREE.Color('#ffffff');
      return `#${tint.getHexString()}`;
    });
    for (const band of groups) {
      const code = bandCode(band.levels[0] ?? 1);
      const chip = document.createElement('span');
      chip.className = 'band-chip';
      chip.append(codeBadge(code), document.createTextNode(band.label));
      chip.style.borderColor = band.tintCss;
      chip.hidden = true;
      bandLabels.appendChild(chip);
      bandChips.set(band.id, chip);

      const li = document.createElement('li');
      const dot = document.createElement('i');
      dot.style.background = band.tintCss;
      dot.setAttribute('aria-hidden', 'true');
      li.append(dot, codeBadge(code), document.createTextNode(band.label));
      bandList.appendChild(li);
    }
  }

  function sheetMetrics(): SheetMetrics | null {
    if (!hud || !hudBody) return null;
    return {
      expanded: !hud.classList.contains('collapsed'),
      chromeH: hud.offsetHeight - hudBody.offsetHeight,
      contentH: hudBody.scrollHeight,
      viewportH: window.innerHeight,
    };
  }

  /** The sheet animates its height, so size its body to the target explicitly. */
  function applySheetHeight(): void {
    if (!hudBody) return;
    const m = sheetMetrics();
    if (!m || !isSheetLayout(window.innerWidth)) {
      hudBody?.style.removeProperty('max-height');
      return;
    }
    hudBody.style.maxHeight = `${sheetBodyHeight(m)}px`;
  }

  function sheetIsExpanded(): boolean {
    return isSheetLayout(window.innerWidth) && hud !== null && !hud.classList.contains('collapsed');
  }

  function setDrawer(open: boolean): void {
    if (!hud || !drawerToggle) return;
    hud.classList.toggle('collapsed', !open);
    drawerToggle.setAttribute('aria-expanded', String(open));
    applySheetHeight();
  }

  /** HUD rect in viewport px. On the mobile sheet this is the final (post-transition) rect. */
  function hudRect(): { left: number; top: number; right: number; bottom: number; width: number; height: number } | null {
    if (!hud || hud.hidden) return null;
    const m = isSheetLayout(window.innerWidth) ? sheetMetrics() : null;
    if (m) {
      const r = sheetTargetRect(m, window.innerWidth);
      return { left: r.l, top: r.t, right: r.r, bottom: r.b, width: r.r - r.l, height: r.b - r.t };
    }
    return hud.getBoundingClientRect();
  }

  function announce(message: string | null): void {
    if (!liveStatus || !message) return;
    liveStatus.textContent = message;
  }

  let lastDrawerMode: ViewState['mode'] | null = null;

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
      const current = state.mode === 'floorIsolate' && spec ? spec : null;
      if (current) {
        const info = floorInfoFor(current);
        floorTitle.textContent = current.label;
        floorMeta.textContent = current.hero === 'steakhouse' ? info.description :
          `${info.name} (${info.code}) · ${prettyBandName(current.band)} band · ${current.heightM.toFixed(1)} m storey · ` +
          `${info.rooms === 0 ? 'no guest keys' : `~${info.rooms} keys`} (theoretical)`;
        const { w, d } = footprint(current);
        floorMeta.textContent += ` · ${Math.round(w * d / .3048 ** 2).toLocaleString('en-US')} ft² gross`;
        floorFeatures.textContent = '';
        for (const f of [...info.features, '3 stairs · 4 guest lifts · 2 service lifts']) {
          const li = document.createElement('li');
          li.textContent = f;
          floorFeatures.appendChild(li);
        }
      } else {
        floorTitle.textContent = 'No floor isolated';
        floorMeta.textContent = 'Scrub the floor slider or click a floor plate to inspect its cutaway.';
        floorFeatures.textContent = '';
      }
    }
    if (tourStatus) tourStatus.textContent = tourStatusText(tour);
    if (tourStartBtn) tourStartBtn.disabled = tour.active;
    if (tourPrevBtn) tourPrevBtn.disabled = !canPrev(tour);
    if (tourNextBtn) tourNextBtn.disabled = !canNext(tour);
    if (tourExitBtn) tourExitBtn.disabled = !tour.active;
    if (lightingBtn) {
      const dusk = lighting === 'dusk';
      lightingBtn.setAttribute('aria-pressed', String(dusk));
      lightingBtn.setAttribute('aria-label', dusk ? 'Switch to day lighting' : 'Switch to dusk lighting');
      lightingBtn.textContent = dusk ? 'Dusk lighting: on' : 'Dusk lighting: off';
    }
    // Drawer follows mode changes only, so toggling lighting/tour never collapses it under the user.
    if (window.innerWidth < 768 && state.mode !== lastDrawerMode) setDrawer(state.mode !== 'overview');
    lastDrawerMode = state.mode;
    applySheetHeight(); // floor-info text changes the content height
  }

  function replaceHash(): void {
    const hash = serializeSceneHash({ view: state, lighting, tourStop: tour.active ? tour.index : null });
    if (window.location.hash !== hash) window.history.replaceState(null, '', hash);
  }

  function startTween(): void {
    clearTimeout(tweenTimer);
    tweenFrom = displayedExplode;
    tweenTo = state.explodeT;
    slideFrom = displayedSlide;
    slideTo = state.selectedFloor === null ? 0 : 1;
    if (reducedMotion() || (tweenFrom === tweenTo && slideFrom === slideTo && !camTweenActive)) {
      displayedExplode = tweenTo;
      displayedSlide = slideTo;
      carLevel = carTo;
      tweenActive = false;
      cancelAnimationFrame(tweenRaf);
      clearTimeout(tweenTimer);
      snapCamera();
      return;
    }
    tweenStart = performance.now();
    if (!tweenActive) {
      tweenActive = true;
      tweenRaf = requestAnimationFrame(tweenFrame);
    }
    tweenTimer = window.setTimeout(() => {
      if (tweenActive) tweenFrame(tweenStart + TRANSITION_MS);
    }, TRANSITION_MS);
  }

  function tweenFrame(now: number): void {
    if (!tweenActive) return;
    const raw = THREE.MathUtils.clamp((now - tweenStart) / TRANSITION_MS, 0, 1);
    const eased = easeInOutCubic(raw);
    displayedExplode = tweenFrom + (tweenTo - tweenFrom) * eased;
    displayedSlide = slideFrom + (slideTo - slideFrom) * eased;
    carLevel = carFrom + (carTo - carFrom) * eased;
    if (camTweenActive) {
      controls.target.lerpVectors(camFromTarget, camToTarget, eased);
      const dist = camFromDist + (camToDist - camFromDist) * eased;
      const dir = tweenDir.copy(camFromDir).lerp(camToDir, eased);
      if (dir.lengthSq() < 1e-8) dir.copy(camToDir);
      dir.normalize();
      camera.position.copy(controls.target).addScaledVector(dir, dist);
      camera.lookAt(controls.target);
    }
    if (raw >= 1) {
      displayedExplode = tweenTo;
      displayedSlide = slideTo;
      carLevel = carTo;
      tweenActive = false;
      camTweenActive = false;
    }
    paint();
    if (tweenActive) tweenRaf = requestAnimationFrame(tweenFrame);
  }

  /** Canvas rect minus the HUD overlap: the unobstructed area content must fit. */
  function safeViewport(): { x: number; y: number; w: number; h: number } {
    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    const full = { x: 0, y: 0, w, h };
    const r = hudRect();
    if (!r) return full;
    const c = container.getBoundingClientRect();
    const ow = Math.min(c.right, r.right) - Math.max(c.left, r.left);
    const oh = Math.min(c.bottom, r.bottom) - Math.max(c.top, r.top);
    if (ow <= 0 || oh <= 0) return full;
    if (ow >= c.width * 0.9) {
      // Horizontal strip (mobile bottom drawer): keep the larger side.
      const topH = Math.max(c.top, r.top) - c.top;
      const bottomH = c.bottom - Math.min(c.bottom, r.bottom);
      if (topH >= bottomH) return { x: 0, y: 0, w, h: Math.max(1, topH) };
      return { x: 0, y: h - Math.max(1, bottomH), w, h: Math.max(1, bottomH) };
    }
    if (oh >= c.height * 0.9) {
      // Vertical strip (desktop left rail): keep the larger side.
      const leftW = Math.max(c.left, r.left) - c.left;
      const rightW = c.right - Math.min(c.right, r.right);
      if (leftW >= rightW) return { x: 0, y: 0, w: Math.max(1, leftW), h };
      return { x: w - Math.max(1, rightW), y: 0, w: Math.max(1, rightW), h };
    }
    return full;
  }

  /**
   * Frame the current state's extent (exploded stack or selected cutaway)
   * inside the unobstructed viewport, preserving the user's orbit direction.
   */
  function planCameraFrame(s: ViewState, explodeT: number): { target: THREE.Vector3; distance: number; dir: THREE.Vector3 } {
    const { w, h } = sizeFromContainer();
    const aspect = w / h;
    let box: THREE.Box3;
    let floorHalfDiagonal = 0;
    if (s.mode === 'floorIsolate' && s.selectedFloor !== null && explodeRig) {
      const cy = explodeRig.floorCenterY(s.selectedFloor, explodeT);
      const spec = TOWER_FLOORS[s.selectedFloor - 1]!;
      const { w: width, d: depth } = footprint(spec);
      floorHalfDiagonal = Math.hypot(width, depth) / 2;
      const half = spec.heightM / 2 + 4;
      box = new THREE.Box3(
        new THREE.Vector3(SLIDE_X - width / 2 - 18, cy - half, -depth / 2 - 2),
        new THREE.Vector3(SLIDE_X + width / 2 + 3, cy + half, depth / 2 + 2),
      );
    } else if (s.mode !== 'overview') {
      const topOff = bandOffsetY(ALL_BANDS.length - 1, explodeT);
      box = bounds.box.clone();
      box.max.y = heightM + topOff + 8;
      box.min.y = Math.min(box.min.y, -2);
      box.min.x -= 3;
      box.max.x += 3;
      box.min.z -= 3;
      box.max.z += 3;
    } else {
      box = bounds.box.clone();
    }
    const safe = s.mode === 'overview' && !sheetIsExpanded() ? { x: 0, y: 0, w, h } : safeViewport();
    const safeAspect = safe.w / safe.h;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const fovV = (camera.fov * Math.PI) / 180;
    const halfH = size.y * 0.5;
    const halfW = Math.max(size.x, size.z) * 0.5;
    const halfFovH = Math.atan(Math.tan(fovV * 0.5) * safeAspect);
    // A top-down cutaway also needs room for the foreshortened floor depth.
    const vertical = Math.max(halfH, floorHalfDiagonal * ISOLATE_MIN_ELEVATION + (floorHalfDiagonal ? 3 : 0));
    const fitD = Math.max(vertical / Math.tan(fovV * 0.5), halfW / Math.tan(halfFovH), 20);
    const dir = camera.position.clone().sub(controls.target);
    if (dir.lengthSq() < 1e-8) dir.set(0.5, 0.35, 1);
    dir.normalize();
    // An isolated floor is read from above: lift a low orbit so the interior (not the
    // plate underside) faces the camera, keeping the user's azimuth.
    if (s.mode === 'floorIsolate' && dir.y < ISOLATE_MIN_ELEVATION) {
      const flat = Math.hypot(dir.x, dir.z);
      const k = flat < 1e-6 ? 0 : Math.sqrt(1 - ISOLATE_MIN_ELEVATION ** 2) / flat;
      dir.set(flat < 1e-6 ? 0.5 : dir.x * k, ISOLATE_MIN_ELEVATION, flat < 1e-6 ? 0.8 : dir.z * k).normalize();
    }
    const savedT = controls.target.clone();
    const savedP = camera.position.clone();
    let distance = s.mode === 'overview' && !sheetIsExpanded() && lastFit
      ? lastFit.defaultDistance : 1.22 * fitD;
    let target = center.clone();
    const wantX = safe.x + safe.w / 2;
    const wantY = safe.y + safe.h / 2;
    for (let i = 0; i < 60; i += 1) {
      camera.position.copy(target).addScaledVector(dir, distance);
      camera.lookAt(target);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      const p = center.clone().project(camera);
      const wpp = (2 * distance * Math.tan(fovV * 0.5)) / h;
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(camera.matrix, 1);
      // Incremental correction: move the target so the box center lands on
      // the safe-viewport center. Converges as the residual vanishes.
      target = target
        .clone()
        .addScaledVector(right, -(wantX - (p.x * 0.5 + 0.5) * w) * wpp)
        .addScaledVector(up, (wantY - (-p.y * 0.5 + 0.5) * h) * wpp);
      camera.position.copy(target).addScaledVector(dir, distance);
      camera.lookAt(target);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      if (boxFullyInNdc(ndcExtentsForBox(camera, box), 0.02)) break;
      distance = Math.min(distance * 1.07, fitD * 10);
    }
    camera.near = Math.max(0.5, distance / 500);
    camera.far = Math.max(2000, distance + heightM * 4 + 60);
    controls.target.copy(savedT);
    camera.position.copy(savedP);
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
    return { target, distance, dir };
  }

  // Pan/zoom limits follow the exploded stack, not the closed tower.
  // Boot restores hash state without dispatch, so this must run at boot too.
  function updateHeightExtent(): void {
    rig.setHeightExtent(
      state.mode === 'overview'
        ? heightM * 0.88
        : heightM + bandOffsetY(ALL_BANDS.length - 1, state.explodeT) + 8,
    );
  }

  /**
   * Zoom limits follow the framing: Overview keeps the closed-tower fit limits; the
   * exploded stack and isolated floors are framed from farther/closer away, so
   * their limits scale with that framing distance (otherwise +/- and the zoom
   * buttons would snap the camera back to the Overview range).
   */
  function applyZoomLimits(frameDistance: number): void {
    if (state.mode === 'overview') {
      if (lastFit) {
        controls.minDistance = lastFit.minDistance;
        controls.maxDistance = lastFit.maxDistance;
      }
      return;
    }
    controls.minDistance = frameDistance * 0.3;
    controls.maxDistance = frameDistance * 1.9;
  }

  /** Jump the camera to the current state's framing (load, resize, reduced motion). */  function snapCamera(): void {
    const to = planCameraFrame(state, displayedExplode);
    const dir = to.dir;
    controls.target.copy(to.target);
    camera.position.copy(to.target).addScaledVector(dir, to.distance);
    camera.lookAt(controls.target);
    camToTarget.copy(to.target);
    camToDir.copy(dir);
    camToDist = to.distance;
    camTweenActive = false;
    applyZoomLimits(to.distance);
    paint();
  }

  /** `message`: undefined = derive from the view change, null = stay silent. */
  function dispatch(action: ViewAction, message?: string | null): void {
    const next = viewReducer(state, action);
    if (next === state) return;
    announce(message === undefined ? viewAnnouncement(state, next) : message);
    state = next;
    // Manual navigation away from the current tour stop ends the tour.
    const stop = currentStop(tour);
    if (stop && (state.mode !== 'floorIsolate' || state.selectedFloor !== stop.level)) tour = TOUR_INITIAL;
    if (explodeRig && state.selectedFloor !== null) {
      hero.show(state.selectedFloor);
      shell.setFloor(state.selectedFloor, explodeRig.floorCenterY(state.selectedFloor, state.explodeT));
    } else if (reducedMotion()) {
      shell.hide();
      hero.hide();
    }
    carFrom = carLevel;
    carTo = state.selectedFloor ?? carTo;
    // Settle the HUD (sheet open/closed + height) first: framing uses its final rect.
    syncHud();
    // Pan/zoom limits follow the exploded stack, not the closed tower.
    updateHeightExtent();
    if (reducedMotion()) {
      displayedExplode = state.explodeT;
      displayedSlide = state.selectedFloor === null ? 0 : 1;
      carLevel = carTo;
      tweenActive = false;
      cancelAnimationFrame(tweenRaf);
      clearTimeout(tweenTimer);
      snapCamera();
    } else {
      camFromTarget.copy(controls.target);
      camFromDist = camera.position.distanceTo(controls.target);
      camFromDir.copy(camera.position).sub(controls.target);
      if (camFromDir.lengthSq() < 1e-8) camFromDir.set(0.5, 0.35, 1);
      camFromDir.normalize();
      const to = planCameraFrame(state, state.explodeT);
      camToDir.copy(to.dir);
      camToTarget.copy(to.target);
      camToDist = to.distance;
      applyZoomLimits(to.distance);
      camTweenActive = true;
      startTween();
    }
    replaceHash();
  }

  window.addEventListener('hashchange', () => {
    const next = parseSceneHash(window.location.hash);
    const current = serializeSceneHash({ view: state, lighting, tourStop: tour.active ? tour.index : null });
    if (serializeSceneHash(next) === current) return;
    if (next.lighting !== lighting) applyLighting(next.lighting);
    tour = next.tourStop === null ? TOUR_INITIAL : { active: true, index: clampStop(next.tourStop) };
    dispatch({ type: 'RESTORE', state: next.view });
  });

  function applyLighting(mode: Lighting): void {
    lighting = mode;
    ctx.setLighting(mode);
    setDusk(mode === 'dusk');
    shell.setDusk(mode === 'dusk');
    hero.setDusk(mode === 'dusk');
  }

  function tourStep(action: TourAction): void {
    const next = tourReducer(tour, action);
    if (next === tour) return;
    tour = next;
    const stop = currentStop(tour);
    if (stop) {
      dispatch(
        { type: 'RESTORE', state: { mode: 'floorIsolate', explodeT: 1, selectedFloor: stop.level } },
        tourStatusText(tour),
      );
    } else {
      announce(tourStatusText(tour));
      replaceHash();
      syncHud();
    }
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    // Esc leaves the tour first, and still steps back one mode like Phase 2.
    if (tour.active) tourStep({ type: 'EXIT' });
    if (state.mode !== 'overview') dispatch({ type: 'ESC' });
  });

  const dining = TOWER_FLOORS.find(f => f.hero === 'steakhouse');
  if (dining) req<HTMLButtonElement>('visit-dining')?.addEventListener('click', () => {
    dispatch({ type: 'SELECT_FLOOR', level: dining.level });
  });
  tourStartBtn?.addEventListener('click', () => tourStep({ type: 'START' }));
  tourPrevBtn?.addEventListener('click', () => tourStep({ type: 'PREV' }));
  tourNextBtn?.addEventListener('click', () => tourStep({ type: 'NEXT' }));
  tourExitBtn?.addEventListener('click', () => tourStep({ type: 'EXIT' }));
  lightingBtn?.addEventListener('click', () => {
    applyLighting(toggleLighting(lighting));
    announce(lightingAnnouncement(lighting));
    replaceHash();
    syncHud();
    paint();
  });

  if (hudPresent && drawerToggle && hud) {
    if (window.innerWidth < 768) setDrawer(false);
    else setDrawer(true);
    drawerToggle.addEventListener('click', () => {
      setDrawer(hud.classList.contains('collapsed'));
      reframeForSheet();
    });
    // Crossing the breakpoint switches between left rail and bottom sheet.
    window.matchMedia('(max-width: 767px)').addEventListener('change', (e) => {
      setDrawer(!e.matches);
      reframeForSheet();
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
    const offset = camera.position.clone().sub(controls.target);
    offset.setLength(
      THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance),
    );
    camera.position.copy(controls.target).add(offset);
    camera.lookAt(controls.target);
    paint();
  }

  /** Overview frames the whole tower; with the sheet open it frames inside the unobstructed area. */
  function reframeForSheet(): void {
    if (state.mode !== 'overview') snapCamera();
    else if (sheetIsExpanded()) snapCamera();
    else {
      ensureCameraFrame();
      paint();
    }
  }

  zoomInBtn?.addEventListener('click', () => zoomBy(1 / 1.25));
  zoomOutBtn?.addEventListener('click', () => zoomBy(1.25));
  resetViewBtn?.addEventListener('click', () => {
    if (state.mode === 'overview') {
      ensureCameraFrame();
      paint();
    } else {
      snapCamera();
    }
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

  const dimensions = new WeakMap<HTMLElement, { w: number; h: number }>();
  function labelSize(el: HTMLElement) {
    let size = dimensions.get(el);
    if (!size) {
      el.hidden = false;
      size = { w: el.offsetWidth, h: el.offsetHeight };
      dimensions.set(el, size);
    }
    return size;
  }

  function positionLabels(): void {
    if (!bandLabels) return;
    const rect = container.getBoundingClientRect();
    const show = displayedExplode > 0.3;
    const v = new THREE.Vector3();
    const safe = safeViewport();
    const safeRight = safe.x + safe.w;
    const safeBottom = safe.y + safe.h;
    const GAP = 4;
    // Screen bbox of the slid-out cutaway plate (floorIsolate only): the 8
    // world-box corners projected to container px. Chips must not touch it.
    let plate: { l: number; r: number; t: number; b: number } | null = null;
    if (state.mode === 'floorIsolate' && shell.floor >= 1) {
      if (plateFloor !== shell.floor) {
        const bounds = new THREE.Box3().setFromObject(shell.group);
        plateCorners = boxCorners(bounds).map(corner => corner.sub(shell.group.position));
        plateFloor = shell.floor;
      }
      plate = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity };
      for (const c of plateCorners) {
        v.copy(c).add(shell.group.position).project(camera);
        const px = (v.x * 0.5 + 0.5) * rect.width;
        const py = (-v.y * 0.5 + 0.5) * rect.height;
        plate.l = Math.min(plate.l, px);
        plate.r = Math.max(plate.r, px);
        plate.t = Math.min(plate.t, py);
        plate.b = Math.max(plate.b, py);
      }
    }
    interface PlacedChip {
      chip: HTMLElement;
      ax: number;
      tx: number;
      ty: number;
      cw: number;
      ch: number;
    }
    const placed: PlacedChip[] = [];
    const chipRects: Rect[] = [];
    for (const bandId of ALL_BANDS) {
      const chip = bandChips.get(bandId);
      if (!chip) continue;
      if (!show || !explodeRig) {
        chip.hidden = true;
        continue;
      }
      v.set(LABEL_ANCHOR_X, explodeRig.bandCenterY(bandId, displayedExplode), 0).project(camera);
      const ax = (v.x * 0.5 + 0.5) * rect.width;
      const ay = (-v.y * 0.5 + 0.5) * rect.height;
      // A chip whose anchor is outside the unobstructed viewport belongs to
      // an off-screen band: hide it instead of edge-clamping it onto others.
      if (v.z > 1 || ax < safe.x || ax > safeRight || ay < safe.y || ay > safeBottom) {
        chip.hidden = true;
        continue;
      }
      const { w: cw, h: ch } = labelSize(chip);
      let tx = ax + 10;
      if (tx + cw > safeRight - 2) {
        tx = state.mode === 'exploded' ? safeRight - 2 - cw : ax - 10 - cw;
      }
      if (tx < safe.x + 2) tx = ax + 10;
      tx = Math.min(tx, safeRight - 2 - cw);
      tx = Math.max(tx, safe.x + 2);
      placed.push({ chip, ax, tx, ty: ay - ch / 2, cw, ch });
    }
    // Vertical collision pass: every visible chip keeps its own row, so no two
    // chips can intersect whatever their x positions are.
    placed.sort((a, b) => a.ty - b.ty);
    for (let i = 1; i < placed.length; i += 1) {
      const prev = placed[i - 1];
      const cur = placed[i];
      if (!prev || !cur) continue;
      if (cur.ty < prev.ty + prev.ch + GAP) cur.ty = prev.ty + prev.ch + GAP;
    }
    const last = placed[placed.length - 1];
    if (last && last.ty + last.ch > safeBottom - 2) {
      const shift = last.ty + last.ch - (safeBottom - 2);
      for (const p of placed) p.ty -= shift;
    }
    for (const p of placed) {
      if (p.ty < safe.y + 2 || p.ty + p.ch > safeBottom - 2) {
        p.chip.hidden = true; // no room left in the safe area
        continue;
      }
      if (plate && p.ty < plate.b + GAP && p.ty + p.ch > plate.t - GAP) {
        // Row crosses the plate's screen box: guarantee horizontal clearance.
        const clash = p.tx < plate.r + GAP && p.tx + p.cw > plate.l - GAP;
        if (clash) {
          const leftX = plate.l - GAP - p.cw;
          const rightX = plate.r + GAP;
          const leftOk = leftX >= safe.x + 2;
          const rightOk = rightX + p.cw <= safeRight - 2;
          if (leftOk && (!rightOk || Math.abs(leftX - p.tx) <= Math.abs(rightX - p.tx))) p.tx = leftX;
          else if (rightOk) p.tx = rightX;
          else {
            p.chip.hidden = true;
            continue;
          }
        }
      }
      if (p.chip.hidden) p.chip.hidden = false;
      p.chip.style.transform = `translate(${p.tx.toFixed(1)}px, ${p.ty.toFixed(1)}px)`;
      chipRects.push({ l: p.tx, t: p.ty, r: p.tx + p.cw, b: p.ty + p.ch });
    }
    // On narrow screens the active band may have no room beside the cutaway.
    // Keep its name in the closest clear row above or below the floor.
    if (show && plate && state.selectedFloor !== null) {
      const selected = TOWER_FLOORS[state.selectedFloor - 1]!;
      const chip = bandChips.get(selected.band);
      if (chip?.hidden) {
        const { w, h } = labelSize(chip);
        const [spot] = placeLabels(
          [{ id: selected.band, w, h, ax: plate.l, ay: plate.t }],
          { l: safe.x, t: safe.y, r: safeRight, b: safeBottom }, [plate, ...chipRects], GAP,
        );
        if (spot) {
          chip.hidden = false;
          chip.style.transform = `translate(${spot.x}px, ${spot.y}px)`;
          chipRects.push({ l: spot.x, t: spot.y, r: spot.x + w, b: spot.y + h });
        } else chip.hidden = true;
      }
    }
    positionRoomLabels(rect, safe, plate, chipRects);
  }

  // Thin leader lines tie each room label to its room anchor (drawn only when overlap-safe).
  const SVG_NS = 'http://www.w3.org/2000/svg';
  let leaderSvg: SVGSVGElement | null = null;
  const leaderLines: SVGLineElement[] = [];
  const leaderDots: SVGCircleElement[] = [];
  function leaderSlot(i: number): { line: SVGLineElement; dot: SVGCircleElement } | null {
    if (!bandLabels) return null;
    if (!leaderSvg) {
      leaderSvg = document.createElementNS(SVG_NS, 'svg');
      leaderSvg.setAttribute('id', 'label-leaders');
      leaderSvg.setAttribute('aria-hidden', 'true');
      bandLabels.prepend(leaderSvg);
    }
    let line = leaderLines[i];
    let dot = leaderDots[i];
    if (!line || !dot) {
      line = document.createElementNS(SVG_NS, 'line');
      line.setAttribute('class', 'leader-line');
      dot = document.createElementNS(SVG_NS, 'circle');
      dot.setAttribute('class', 'leader-dot');
      dot.setAttribute('r', '3');
      leaderSvg.append(line, dot);
      leaderLines[i] = line;
      leaderDots[i] = dot;
    }
    return { line, dot };
  }
  function hideLeaders(from: number): void {
    for (let i = from; i < leaderLines.length; i += 1) {
      leaderLines[i]?.setAttribute('display', 'none');
      leaderDots[i]?.setAttribute('display', 'none');
    }
  }

  const roomLabelEls: HTMLSpanElement[] = [];
  function roomLabelEl(i: number): HTMLSpanElement | null {
    if (!bandLabels) return null;
    let el = roomLabelEls[i];
    if (!el) {
      el = document.createElement('span');
      el.className = 'room-label';
      el.hidden = true;
      bandLabels.appendChild(el);
      roomLabelEls[i] = el;
    }
    return el;
  }

  /**
   * Hero room labels: shown once the cutaway has finished sliding out, placed
   * in the HUD-safe viewport clear of the plate's screen box, the band chips
   * and each other (see labelLayout.placeLabels). No room, no label.
   */
  function positionRoomLabels(
    rect: DOMRect,
    safe: { x: number; y: number; w: number; h: number },
    plate: { l: number; r: number; t: number; b: number } | null,
    chipRects: Rect[],
  ): void {
    const anchors =
      plate && state.mode === 'floorIsolate' && state.selectedFloor === hero.level && displayedSlide >= 0.999
        ? hero.labelAnchors()
        : [];
    for (let i = anchors.length; i < roomLabelEls.length; i += 1) {
      const el = roomLabelEls[i];
      if (el) el.hidden = true;
    }
    hideLeaders(0);
    if (!plate || anchors.length === 0) return;
    const v = new THREE.Vector3();
    const requests: LabelRequest[] = [];
    anchors.forEach((a, i) => {
      const el = roomLabelEl(i);
      if (!el) return;
      if (el.dataset.room !== a.id || el.textContent !== a.text) {
        el.textContent = a.text;
        el.dataset.room = a.id;
        dimensions.delete(el);
      }
      v.copy(a.world).project(camera);
      requests.push({
        id: String(i),
        ...labelSize(el),
        ax: (v.x * 0.5 + 0.5) * rect.width,
        ay: (-v.y * 0.5 + 0.5) * rect.height,
      });
    });
    const placements = placeLabels(
      requests,
      { l: safe.x, t: safe.y, r: safe.x + safe.w, b: safe.y + safe.h },
      [plate, ...chipRects],
      4,
    );
    const byId = new Map(placements.map((p) => [p.id, p]));
    const boxes = new Map<string, Rect>();
    requests.forEach((r) => {
      const el = roomLabelEls[Number(r.id)];
      if (!el) return;
      const p = byId.get(r.id);
      if (!p) {
        el.hidden = true;
        return;
      }
      if (el.hidden) el.hidden = false;
      el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
      boxes.set(r.id, { l: p.x, t: p.y, r: p.x + r.w, b: p.y + r.h });
    });
    // Leaders: anchor must be in the unobstructed area; never cross another label or chip.
    requests.forEach((r) => {
      const own = boxes.get(r.id);
      const slot = own ? leaderSlot(Number(r.id)) : null;
      if (!own || !slot) return;
      const inSafe = r.ax >= safe.x && r.ax <= safe.x + safe.w && r.ay >= safe.y && r.ay <= safe.y + safe.h;
      const others = [...chipRects, ...[...boxes].filter(([id]) => id !== r.id).map(([, b]) => b)];
      const leader = inSafe ? planLeader(own, r.ax, r.ay, others) : null;
      if (!leader) return;
      slot.line.setAttribute('x1', leader.x1.toFixed(1));
      slot.line.setAttribute('y1', leader.y1.toFixed(1));
      slot.line.setAttribute('x2', leader.x2.toFixed(1));
      slot.line.setAttribute('y2', leader.y2.toFixed(1));
      slot.dot.setAttribute('cx', leader.x2.toFixed(1));
      slot.dot.setAttribute('cy', leader.y2.toFixed(1));
      slot.line.removeAttribute('display');
      slot.dot.removeAttribute('display');
    });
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
    camToTarget.copy(controls.target);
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
    if (ctx.isPaused()) return; // WebGL context lost: nothing may touch the GL context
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
    if (!camTweenActive) rig.clampTarget(camToTarget);
    if (explodeRig && explodeRig.needsLayout(displayedExplode, state.selectedFloor)) {
      explodeRig.layout(displayedExplode, state.selectedFloor);
    }
    if (shell.floor >= 1 && explodeRig) {
      shell.recenter(explodeRig.floorCenterY(shell.floor, displayedExplode));
      shell.setSlide(displayedSlide);
      // Leaving isolation slides the shell back before hiding it.
      if (state.selectedFloor === null && displayedSlide <= 0.001) {
        shell.hide();
        hero.hide();
      }
    }
    elevator.place(carLevel, displayedExplode);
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
    // OrbitControls emits change synchronously when the camera moves.
    if (!rig.update()) dampFramesRemaining = 0;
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
    if (state.mode === 'overview') paint();
    else snapCamera();
  }

  controls.addEventListener('change', () => {
    if (suppressChangePaint) return;
    paint();
  });
  controls.addEventListener('end', () => {
    scheduleDamp(72);
  });
  const keyboardNav = attachKeyboardNav({
    canvas,
    camera,
    controls,
    // controls.update() already fires the change handler synchronously.
    onInteract: () => scheduleDamp(48),
  });

  for (const btn of orbitButtons) {
    btn.addEventListener('click', () => {
      const dir = btn.dataset.orbit;
      if (dir === 'left' || dir === 'right' || dir === 'up' || dir === 'down') keyboardNav.orbitStep(dir);
    });
  }

  // ---- Phase 4: WebGL context-loss recovery (pause -> rebuild, or static fallback) ----
  function cancelFrames(): void {
    cancelAnimationFrame(tweenRaf);
    clearTimeout(tweenTimer);
    cancelAnimationFrame(animationFrame);
    animationFrame = 0;
    tweenActive = false;
    camTweenActive = false;
    dampFramesRemaining = 0;
  }

  /** Jump every animated value to its end state (used when frames stop or resume). */
  function settleDisplayed(): void {
    displayedExplode = state.explodeT;
    displayedSlide = state.selectedFloor === null ? 0 : 1;
    carLevel = carTo;
  }

  function setGlStatus(phase: GlPhase, effects: readonly ContextLossEffect[]): void {
    container.dataset.gl = phase;
    if (effects.includes('ANNOUNCE_LOST')) {
      announce(CONTEXT_LOST_MESSAGE);
      if (glStatus) {
        glStatus.textContent = CONTEXT_LOST_MESSAGE;
        glStatus.hidden = false;
      }
    } else if (effects.includes('ANNOUNCE_RESTORED')) {
      announce(CONTEXT_RESTORED_MESSAGE);
      if (glStatus) glStatus.hidden = true;
    } else if (effects.includes('ANNOUNCE_FALLBACK')) {
      announce(CONTEXT_FALLBACK_MESSAGE);
      if (glStatus) glStatus.hidden = true;
    }
  }

  container.dataset.gl = 'running';
  attachContextLoss(
    canvas,
    {
      pause: () => {
        ctx.setPaused(true);
        cancelFrames();
        settleDisplayed();
        ctx.releaseGpu();
        if (bandLabels) bandLabels.hidden = true; // stale labels over a blank canvas would mislead
      },
      rebuild: () => {
        ctx.rebuild();
        applyLighting(lighting);
        ctx.setPaused(false);
        settleDisplayed();
        if (bandLabels) bandLabels.hidden = false;
        snapCamera(); // redraws from state: mode, floor, tour stop, lighting
      },
      resume: () => undefined, // rebuild() already redrew; status is set via onPhase
      showFallback: () => {
        ctx.setPaused(true);
        cancelFrames();
        enterStaticFallback(fallbackRoot, { notice: CONTEXT_FALLBACK_MESSAGE });
      },
      onPhase: setGlStatus,
    },
    { timeoutMs: resolveRestoreTimeout(new URLSearchParams(window.location.search).get('glTimeout'), shouldExposeDebug()) },
  );

  let resizeDebounce: ReturnType<typeof setTimeout> | undefined;
  const onViewportResize = (): void => {
    if (resizeDebounce) clearTimeout(resizeDebounce);
    resizeDebounce = setTimeout(() => {
      resizeDebounce = undefined;
      for (const el of bandChips.values()) dimensions.delete(el);
      for (const el of roomLabelEls) dimensions.delete(el);
      const dprChanged = ctx.refreshPixelRatio();
      if (dprChanged) {
        const { w, h } = sizeFromContainer();
        if (h >= 80) ctx.applySize(w, h);
      }
      applySheetHeight();
      if (state.mode === 'overview' && !sheetIsExpanded()) paint();
      else snapCamera();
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
    window.__towerCutawayNdc = () => {
      if (shell.floor < 1) return null;
      ctx.scene.updateMatrixWorld(true);
      return ndcExtentsForBox(camera, new THREE.Box3().setFromObject(shell.group));
    };
    window.__towerCutawayScreenRect = () => {
      if (shell.floor < 1) return null;
      ctx.scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(shell.group);
      const rect = container.getBoundingClientRect();
      const projected = boxCorners(box).map((corner) => corner.clone().project(camera));
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const p of projected) {
        minX = Math.min(minX, (p.x * 0.5 + 0.5) * rect.width);
        maxX = Math.max(maxX, (p.x * 0.5 + 0.5) * rect.width);
        minY = Math.min(minY, (-p.y * 0.5 + 0.5) * rect.height);
        maxY = Math.max(maxY, (-p.y * 0.5 + 0.5) * rect.height);
      }
      return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    };
    window.__tower = {
      getState: () => ({ ...state }),
      getRenderCount: () => ctx.getRenderCount(),
      getStats: () => ({
        calls: ctx.renderer.info.render.calls,
        triangles: ctx.renderer.info.render.triangles,
        pixelRatio: ctx.getPixelRatio(),
      }),
      getEnvironment: () => ({
        lighting,
        windowLightsVisible: windowLights?.visible === true,
        windowLightCount: windowLights instanceof THREE.InstancedMesh ? windowLights.count : 0,
        elevatorPresent: elevator.mesh.parent === ctx.scene && elevator.mesh.visible,
        elevatorLevel: carLevel,
        elevatorY: elevator.mesh.position.y,
        heroLevel: hero.level,
        heroMeshCount: hero.group.children.length,
        tour: { active: tour.active, index: tour.index, stops: HERO_STOP_COUNT },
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

  applyLighting(lighting);
  if (explodeRig && state.selectedFloor !== null) {
    hero.show(state.selectedFloor);
    shell.setFloor(state.selectedFloor, explodeRig.floorCenterY(state.selectedFloor, state.explodeT));
  }
  elevator.place(carLevel, displayedExplode);
  syncHud();
  replaceHash();
  updateHeightExtent();
  kickoff();
}

boot();
