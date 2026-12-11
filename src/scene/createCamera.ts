import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface CameraRig {
  camera: THREE.PerspectiveCamera;
  controls: OrbitControls;
  update: () => boolean;
  setReducedMotion: (reduce: boolean) => void;
  isDampingEnabled: () => boolean;
  clampTarget: () => void;
}

export interface CameraRigOptions {
  canvas: HTMLCanvasElement;
  towerHeightM: number;
  boundsRadius: number;
}

const TARGET_CLAMP = 8;

export function createCameraRig(options: CameraRigOptions): CameraRig {
  const { canvas, towerHeightM, boundsRadius } = options;
  const camera = new THREE.PerspectiveCamera(48, 1, 0.5, 400);
  const eye = towerHeightM * 0.55;
  camera.position.set(boundsRadius * 1.1, eye, boundsRadius * 1.35);

  const controls = new OrbitControls(camera, canvas);
  controls.target.set(0, towerHeightM * 0.42, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.minDistance = boundsRadius * 0.65;
  controls.maxDistance = boundsRadius * 2.4;
  controls.minPolarAngle = 0.12;
  controls.maxPolarAngle = Math.PI / 2 - 0.06;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.maxAzimuthAngle = Infinity;
  controls.minAzimuthAngle = -Infinity;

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
    controls.target.y = THREE.MathUtils.clamp(
      controls.target.y,
      towerHeightM * 0.15,
      towerHeightM * 0.85,
    );
    controls.target.z = THREE.MathUtils.clamp(controls.target.z, -TARGET_CLAMP, TARGET_CLAMP);
  }

  controls.addEventListener('change', clampTarget);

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
  };
}