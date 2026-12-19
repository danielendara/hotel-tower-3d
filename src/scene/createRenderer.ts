import * as THREE from 'three';
import { DUSK_SKY_BOTTOM, DUSK_SKY_TOP, SKY_BOTTOM, SKY_TOP } from './materials';
import type { Lighting } from '../scene-state';

const DESKTOP_DPR_CAP = 2;
const MOBILE_DPR_CAP = 1.5;
const MOBILE_MAX_WIDTH = 768;

export function isMobileViewport(): boolean {
  const coarse =
    typeof window !== 'undefined' &&
    window.matchMedia('(pointer: coarse)').matches;
  const narrow =
    typeof window !== 'undefined' && window.innerWidth < MOBILE_MAX_WIDTH;
  return coarse || narrow;
}

export function cappedDevicePixelRatio(): number {
  const dpr = typeof window !== 'undefined' ? window.devicePixelRatio : 1;
  const cap = isMobileViewport() ? MOBILE_DPR_CAP : DESKTOP_DPR_CAP;
  return Math.min(dpr, cap);
}

export interface RendererContext {
  /** The live renderer. Replaced by `rebuild()`, so always read it through the context. */
  readonly renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  applySize: (width: number, height: number) => void;
  getPixelRatio: () => number;
  refreshPixelRatio: () => boolean;
  render: (camera: THREE.Camera) => void;
  setLighting: (mode: Lighting) => void;
  getLighting: () => Lighting;
  getRenderCount: () => number;
  resetRenderCount: () => number;
  /** While paused, `render()` is a no-op (WebGL context lost). */
  setPaused: (paused: boolean) => void;
  isPaused: () => boolean;
  /**
   * Context loss, step 1: dispose every GPU resource the old renderer tracks
   * (scene geometry/materials, shadow maps, the renderer itself) while the
   * context is still lost, so the deletes are no-ops and no stale listener or
   * handle survives into the restored context. Safe to call more than once.
   */
  releaseGpu: () => void;
  /**
   * Context loss, step 2: create a fresh renderer on the same canvas, re-applying
   * every setting. Throws if the context is unusable. The scene (CPU-side
   * geometry, materials, lights) is kept; its GPU resources are re-uploaded
   * lazily by the new renderer.
   */
  rebuild: () => void;
}

export function createRenderer(canvas: HTMLCanvasElement): RendererContext {
  function makeRenderer(): THREE.WebGLRenderer {
    const r = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    r.outputColorSpace = THREE.SRGBColorSpace;
    return r;
  }
  let renderer = makeRenderer();

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY_BOTTOM.getHex(), 180, 2800);

  // Keep the sky in the WebGL frame, including after a context rebuild.
  // Draw behind opaque geometry so covered pixels can fail the depth test.
  const backdrop = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { dusk: { value: false } },
    depthWrite: false,
    vertexShader: `
      varying vec2 screen;
      void main() {
        screen = vec2(uv.x, 1. - uv.y);
        gl_Position = vec4(position.xy, 1., 1.);
      }`,
    fragmentShader: `
      varying vec2 screen;
      uniform bool dusk;
      void main() {
        float y = screen.y;
        // Interpolate the backdrop directly in display sRGB.
        vec3 sky;
        if (dusk) {
          sky = mix(vec3(24,41,67), vec3(88,99,134), min(y / 0.45, 1.));
          sky = mix(sky, vec3(223,165,135), clamp((y - 0.45) / 0.32, 0., 1.));
          sky = mix(sky, vec3(97,89,105), max((y - 0.77) / 0.23, 0.));
        } else {
          sky = mix(vec3(182,204,214), vec3(237,241,238), min(y / 0.62, 1.));
          sky = mix(sky, vec3(198,205,207), max((y - 0.62) / 0.38, 0.));
          float radius = length((screen - vec2(0.42, 0.55)) * vec2(1.8, 1.89));
          sky = mix(vec3(255,250,240), sky, min(radius, 1.));
        }
        gl_FragColor = vec4(sky / 255., 1.);
      }`,
  }));
  backdrop.frustumCulled = false;
  backdrop.renderOrder = 1;
  scene.add(backdrop);

  const hemi = new THREE.HemisphereLight(SKY_TOP.getHex(), SKY_BOTTOM.getHex(), 0.55);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff5e8, 1.15);
  sun.position.set(-30, 55, 45);
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0xc8d8f0, 0.35);
  fill.position.set(25, 30, -40);
  scene.add(fill);

  let lighting: Lighting = 'day';
  function setLighting(mode: Lighting): void {
    lighting = mode;
    const dusk = mode === 'dusk';
    const top = dusk ? DUSK_SKY_TOP : SKY_TOP;
    const bottom = dusk ? DUSK_SKY_BOTTOM : SKY_BOTTOM;
    hemi.color.copy(top);
    hemi.groundColor.copy(bottom);
    hemi.intensity = dusk ? 1.15 : 1.55;
    sun.color.set(dusk ? 0xff9a5c : 0xfff5e8);
    sun.intensity = dusk ? 1.65 : 2.55;
    fill.color.set(dusk ? 0x6f7fd0 : 0xc8d8f0);
    fill.intensity = dusk ? 0.65 : 0.85;
    backdrop.material.uniforms.dusk!.value = dusk;
    if (scene.fog) scene.fog.color.copy(bottom);
  }

  setLighting('day');
  let renderCount = 0;
  let paused = false;
  let lastPixelRatio = cappedDevicePixelRatio();
  let lastSize: { w: number; h: number } | null = null;

  function applySize(width: number, height: number): void {
    const pr = cappedDevicePixelRatio();
    if (lastSize?.w === width && lastSize.h === height && lastPixelRatio === pr) return;
    if (renderer.getPixelRatio() !== pr) renderer.setPixelRatio(pr);
    lastPixelRatio = pr;
    renderer.setSize(width, height, false);
    lastSize = { w: width, h: height };
  }

  function getPixelRatio(): number {
    return lastPixelRatio;
  }

  function refreshPixelRatio(): boolean {
    const next = cappedDevicePixelRatio();
    if (Math.abs(next - lastPixelRatio) > 0.001) {
      lastPixelRatio = next;
      renderer.setPixelRatio(next);
      return true;
    }
    return false;
  }

  function render(camera: THREE.Camera): void {
    if (paused) return;
    renderCount += 1;
    renderer.render(scene, camera);
  }

  let released = false;
  function releaseGpu(): void {
    if (released) return;
    released = true;
    scene.traverse((o) => {
      const obj = o as THREE.Mesh;
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : obj.material ? [obj.material] : [];
      for (const m of mats) m.dispose();
      if (o instanceof THREE.InstancedMesh) o.dispose();
      if (
        o instanceof THREE.DirectionalLight ||
        o instanceof THREE.SpotLight ||
        o instanceof THREE.PointLight
      ) {
        o.shadow.dispose();
      }
    });
    // Also removes the old renderer's canvas listeners.
    renderer.dispose();
  }

  function rebuild(): void {
    releaseGpu();
    released = false;
    renderer = makeRenderer();
    if (renderer.getContext().isContextLost()) throw new Error('WebGL context is still lost');
    setLighting(lighting); // clear colour + fog live on the renderer/scene, re-apply
    if (lastSize) {
      const { w, h } = lastSize;
      lastSize = null;
      applySize(w, h);
    }
  }

  return {
    get renderer() {
      return renderer;
    },
    scene,
    setPaused: (p: boolean) => {
      paused = p;
    },
    isPaused: () => paused,
    releaseGpu,
    rebuild,
    applySize,
    getPixelRatio,
    refreshPixelRatio,
    render,
    setLighting,
    getLighting: () => lighting,
    getRenderCount: () => renderCount,
    resetRenderCount: () => {
      const n = renderCount;
      renderCount = 0;
      return n;
    },
  };
}