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
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  applySize: (width: number, height: number) => void;
  getPixelRatio: () => number;
  refreshPixelRatio: () => boolean;
  render: (camera: THREE.Camera) => void;
  setLighting: (mode: Lighting) => void;
  getLighting: () => Lighting;
  getRenderCount: () => number;
  resetRenderCount: () => number;
}

export function createRenderer(canvas: HTMLCanvasElement): RendererContext {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(SKY_BOTTOM.getHex(), 1);

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(SKY_BOTTOM.getHex(), 180, 2800);

  const hemi = new THREE.HemisphereLight(SKY_TOP.getHex(), SKY_BOTTOM.getHex(), 0.55);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff5e8, 1.15);
  sun.position.set(40, 90, 35);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 220;
  sun.shadow.camera.left = -50;
  sun.shadow.camera.right = 50;
  sun.shadow.camera.top = 50;
  sun.shadow.camera.bottom = -50;
  scene.add(sun);

  const fill = new THREE.DirectionalLight(0xc8d8f0, 0.35);
  fill.position.set(-30, 40, -20);
  scene.add(fill);

  let lighting: Lighting = 'day';
  function setLighting(mode: Lighting): void {
    lighting = mode;
    const dusk = mode === 'dusk';
    const top = dusk ? DUSK_SKY_TOP : SKY_TOP;
    const bottom = dusk ? DUSK_SKY_BOTTOM : SKY_BOTTOM;
    hemi.color.copy(top);
    hemi.groundColor.copy(bottom);
    hemi.intensity = dusk ? 0.42 : 0.55;
    sun.color.set(dusk ? 0xff9a5c : 0xfff5e8);
    sun.intensity = dusk ? 0.8 : 1.15;
    fill.color.set(dusk ? 0x6f7fd0 : 0xc8d8f0);
    fill.intensity = dusk ? 0.3 : 0.35;
    renderer.setClearColor(bottom.getHex(), 1);
    if (scene.fog) scene.fog.color.copy(bottom);
  }

  let renderCount = 0;
  let lastPixelRatio = cappedDevicePixelRatio();

  function applySize(width: number, height: number): void {
    const pr = cappedDevicePixelRatio();
    lastPixelRatio = pr;
    renderer.setPixelRatio(pr);
    renderer.setSize(width, height, false);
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
    renderCount += 1;
    renderer.render(scene, camera);
  }

  return {
    renderer,
    scene,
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