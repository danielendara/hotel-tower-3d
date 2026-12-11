import * as THREE from 'three';
import { buildTower } from './scene/buildTower';
import { createCameraRig } from './scene/createCamera';
import { applyOrbitDistance, fitCameraToTower, type FitCameraResult } from './scene/fitCamera';
import { boxCorners, boxFullyInNdc, ndcExtentsForBox } from './scene/boundsInView';
import { createRenderer } from './scene/createRenderer';
import { mountFallback } from './ui/fallback';
import { attachKeyboardNav } from './ui/keyboard';
import { ARCHETYPE_INFO } from './data/archetype-info';
import { ALL_BANDS, TOWER_FLOORS } from './data/tower-manifest';
import { INITIAL_STATE, parseHash, serializeHash, viewReducer, type ViewAction, type ViewState } from './mode-state';
import { bandGroups, bandOffsetY, createExplodeRig, prettyBandName, type ExplodeRig } from './scene/explode';
import { createCutawayShell, SLIDE_X, type CutawayShell } from './scene/cutaway';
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
  // Camera framing tween (target + orbit distance), eased with the explode tween.
  const camFromTarget = new THREE.Vector3();
  let camFromDist = 0;
  const camToTarget = new THREE.Vector3();
  let camToDist = 0;
  let camTweenActive = false;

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
      const current = state.mode === 'floorIsolate' && spec ? spec : null;
      if (current) {
        const info = ARCHETYPE_INFO[current.archetype];
        floorTitle.textContent = current.label;
        floorMeta.textContent =
          `${info.name} · ${prettyBandName(current.band)} band · ${current.heightM.toFixed(1)} m storey · ` +
          `${info.rooms === 0 ? 'no guest keys' : `~${info.rooms} keys`} (theoretical)`;
        floorFeatures.textContent = '';
        for (const f of info.features) {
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
    if (reducedMotion() || (tweenFrom === tweenTo && slideFrom === slideTo && !camTweenActive)) {
      displayedExplode = tweenTo;
      displayedSlide = slideTo;
      tweenActive = false;
      cancelAnimationFrame(tweenRaf);
      snapCamera();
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
    if (camTweenActive) {
      controls.target.lerpVectors(camFromTarget, camToTarget, eased);
      const dist = camFromDist + (camToDist - camFromDist) * eased;
      const dir = camera.position.clone().sub(controls.target);
      if (dir.lengthSq() < 1e-8) dir.set(0.5, 0.35, 1);
      dir.normalize();
      camera.position.copy(controls.target).addScaledVector(dir, dist);
      camera.lookAt(controls.target);
    }
    if (raw >= 1) {
      displayedExplode = tweenTo;
      displayedSlide = slideTo;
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
    if (!hud) return full;
    const c = container.getBoundingClientRect();
    const r = hud.getBoundingClientRect();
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
  function planCameraFrame(s: ViewState, explodeT: number): { target: THREE.Vector3; distance: number } {
    const { w, h } = sizeFromContainer();
    const aspect = w / h;
    let box: THREE.Box3;
    if (s.mode === 'floorIsolate' && s.selectedFloor !== null && explodeRig) {
      const cy = explodeRig.floorCenterY(s.selectedFloor, explodeT);
      const spec = TOWER_FLOORS[s.selectedFloor - 1];
      const half = (spec ? spec.heightM : 3.6) / 2 + 10;
      box = new THREE.Box3(
        new THREE.Vector3(-16, cy - half, -20),
        new THREE.Vector3(SLIDE_X + 20, cy + half, 20),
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
    const safe = safeViewport();
    const safeAspect = safe.w / safe.h;
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const fovV = (camera.fov * Math.PI) / 180;
    const halfH = size.y * 0.5;
    const halfW = Math.max(size.x, size.z) * 0.5;
    const halfFovH = Math.atan(Math.tan(fovV * 0.5) * safeAspect);
    const fitD = Math.max(halfH / Math.tan(fovV * 0.5), halfW / Math.tan(halfFovH), 20);
    const dir = camera.position.clone().sub(controls.target);
    if (dir.lengthSq() < 1e-8) dir.set(0.5, 0.35, 1);
    dir.normalize();
    const savedT = controls.target.clone();
    const savedP = camera.position.clone();
    let distance = 1.22 * fitD;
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
    return { target, distance };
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

  /** Jump the camera to the current state's framing (load, resize, reduced motion). */  function snapCamera(): void {
    const to = planCameraFrame(state, displayedExplode);
    const dir = camera.position.clone().sub(controls.target);
    if (dir.lengthSq() < 1e-8) dir.set(0.5, 0.35, 1);
    dir.normalize();
    controls.target.copy(to.target);
    camera.position.copy(to.target).addScaledVector(dir, to.distance);
    camera.lookAt(controls.target);
    camToTarget.copy(to.target);
    camToDist = to.distance;
    camTweenActive = false;
    paint();
  }

  function dispatch(action: ViewAction): void {
    const next = viewReducer(state, action);
    if (next === state) return;
    state = next;
    if (explodeRig && state.selectedFloor !== null) {
      shell.setFloor(state.selectedFloor, explodeRig.floorCenterY(state.selectedFloor, state.explodeT));
    } else if (reducedMotion()) {
      shell.hide();
    }
    // Pan/zoom limits follow the exploded stack, not the closed tower.
    updateHeightExtent();
    if (reducedMotion()) {
      displayedExplode = state.explodeT;
      displayedSlide = state.selectedFloor === null ? 0 : 1;
      tweenActive = false;
      cancelAnimationFrame(tweenRaf);
      snapCamera();
    } else {
      camFromTarget.copy(controls.target);
      camFromDist = camera.position.distanceTo(controls.target);
      const to = planCameraFrame(state, state.explodeT);
      camToTarget.copy(to.target);
      camToDist = to.distance;
      camTweenActive = true;
      startTween();
    }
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
      if (state.mode === 'overview') paint();
      else snapCamera();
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

  function positionLabels(): void {
    if (!bandLabels || bandChips.size === 0) return;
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
    if (show && state.mode === 'floorIsolate' && shell.floor >= 1) {
      ctx.scene.updateMatrixWorld(true);
      plate = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity };
      for (const c of boxCorners(new THREE.Box3().setFromObject(shell.group))) {
        v.copy(c).project(camera);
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
      chip.hidden = false;
      const cw = chip.offsetWidth || 150;
      const ch = chip.offsetHeight || 22;
      let tx = ax + 10;
      if (tx + cw > safeRight - 2) tx = ax - 10 - cw;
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
      p.chip.style.transform = `translate(${p.tx.toFixed(1)}px, ${p.ty.toFixed(1)}px)`;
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
      // Leaving isolation slides the shell back before hiding it.
      if (state.selectedFloor === null && displayedSlide <= 0.001) shell.hide();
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
      if (state.mode === 'overview') paint();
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
  updateHeightExtent();
  kickoff();
  if (state.mode !== 'overview') snapCamera();
}

boot();
