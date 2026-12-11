import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface CameraRig {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  update: () => boolean;
  setReducedMotion: (reduce: boolean) => void;
  isDampingEnabled: () => boolean;
  clampTarget: () => void;
  /** Allow panning up to an exploded stack top (Phase 2). Defaults to the closed tower. */
  setHeightExtent: (top: number) => void;
}

export interface CameraRigOptions {
  canvas: HTMLCanvasElement;
  towerHeightM: number;
}

const TARGET_CLAMP = 10;

export function createCameraRig(options: CameraRigOptions): CameraRig {
  const { canvas, towerHeightM } = options;
  const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 2000);
  camera.position.set(40, towerHeightM * 0.45, 70);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, towerHeightM * 0.48, 0);
  let heightTop = towerHeightM * 0.88;
  const heightBottom = towerHeightM * 0.12;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = true;
  controls.screenSpacePanning = true;

  const reducedMotionMq = window.matchMedia('(prefers-reduced-motion: reduce)');

  function applyReducedMotion(): void {
    const reduce = reducedMotionMq.matches;
    controls.enableDamping = !reduce;
    if (reduce) {
      controls.update();
    }
  }

  applyReducedMotion();
  reducedMotionMq.addEventListener('change', applyReducedMotion);

  function clampTarget(): void {
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -TARGET_CLAMP, TARGET_CLAMP);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, heightBottom, heightTop);
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -TARGET_CLAMP, TARGET_CLAMP);
  }

  function update(): boolean {
    clampTarget();
    return controls.update();
  }

  return {
    camera,
    controls,
    update,
    setReducedMotion: (reduce: boolean) => {
      controls.enableDamping = !reduce;
    },
    isDampingEnabled: () => controls.enableDamping,
    clampTarget,
    setHeightExtent: (top: number) => {
      heightTop = top;
    },
  };
}