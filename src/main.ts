import { buildTower } from './scene/buildTower';
import { createCameraRig } from './scene/createCamera';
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
  const { root: tower, heightM, boundsRadius } = buildTower();
  ctx.scene.add(tower);

  const rig = createCameraRig({ canvas, towerHeightM: heightM, boundsRadius });
  const { camera, controls } = rig;

  let animationFrame = 0;

  function sizeFromContainer(): { w: number; h: number } {
    const rect = container.getBoundingClientRect();
    return {
      w: Math.max(1, Math.floor(rect.width)),
      h: Math.max(1, Math.floor(rect.height)),
    };
  }

  function paint(): void {
    const { w, h } = sizeFromContainer();
    ctx.applySize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    ctx.render(camera);
  }

  function frame(): void {
    const needsMore = rig.update();
    paint();
    if (needsMore) {
      animationFrame = requestAnimationFrame(frame);
    } else {
      animationFrame = 0;
    }
  }

  function requestPaint(): void {
    if (animationFrame !== 0) return;
    animationFrame = requestAnimationFrame(frame);
  }

  controls.addEventListener('change', requestPaint);
  attachKeyboardNav({ canvas, camera, controls, onInteract: requestPaint });

  const resizeObserver = new ResizeObserver(() => {
    const dprChanged = ctx.refreshPixelRatio();
    if (dprChanged) {
      ctx.applySize(sizeFromContainer().w, sizeFromContainer().h);
    }
    requestPaint();
  });
  resizeObserver.observe(container);

  window.matchMedia('(resolution)').addEventListener?.('change', () => {
    if (ctx.refreshPixelRatio()) requestPaint();
  });

  if (shouldExposeDebug()) {
    window.__towerStats = () => ({
      calls: ctx.renderer.info.render.calls,
      triangles: ctx.renderer.info.render.triangles,
      renderCount: ctx.getRenderCount(),
      pixelRatio: ctx.getPixelRatio(),
      damping: rig.isDampingEnabled(),
    });
  }

  requestPaint();
}

boot();