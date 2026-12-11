import { buildTower } from './scene/buildTower';
import { createCameraRig } from './scene/createCamera';
import { applyOrbitDistance, fitCameraToTower, type FitCameraResult } from './scene/fitCamera';
import { boxFullyInNdc, ndcExtentsForBox } from './scene/boundsInView';
import { createRenderer } from './scene/createRenderer';
import { mountFallback } from './ui/fallback';
import { attachKeyboardNav } from './ui/keyboard';

export type ViewMode = 'overview';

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

  let animationFrame = 0;
  let cameraFramed = false;
  let lastFramedAspect = 0;
  let dampFramesRemaining = 0;
  let suppressChangePaint = false;
  let lastFit: FitCameraResult | null = null;

  function sizeFromContainer(): { w: number; h: number } {
    const rect = container.getBoundingClientRect();
    return {
      w: Math.max(1, Math.floor(rect.width)),
      h: Math.max(1, Math.floor(rect.height)),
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
    ctx.render(camera);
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
  }

  kickoff();
}

boot();