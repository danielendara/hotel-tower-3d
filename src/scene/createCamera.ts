import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface CameraRig {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  update: () => boolean;
  setReducedMotion: (reduce: boolean) => void;
  isDampingEnabled: () => boolean;
  clampTarget: (frame?: THREE.Vector3) => void;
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
  const camera = new THREE.PerspectiveCamera(30, 1, 0.5, 2000);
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

  // The fitted target can be offset by the HUD or a slid-out floor.
  function clampTarget(frame?: THREE.Vector3): void {
    const x = frame?.x ?? 0;
    const z = frame?.z ?? 0;
    const y = frame?.y ?? towerHeightM / 2;
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, x - TARGET_CLAMP, x + TARGET_CLAMP);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, Math.min(y, heightBottom), Math.max(y, heightTop));
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, z - TARGET_CLAMP, z + TARGET_CLAMP);
  }

  function update(): boolean {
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