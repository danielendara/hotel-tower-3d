import * as THREE from 'three';
import type { PerspectiveCamera } from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface KeyboardNavOptions {
  canvas: HTMLCanvasElement;
  camera: PerspectiveCamera;
  controls: OrbitControls;
  onInteract: () => void;
}

const ORBIT_STEP = 0.04;
const ZOOM_FACTOR = 1.08;

const offset = new THREE.Vector3();
const spherical = new THREE.Spherical();

export interface KeyboardNav {
  detach: () => void;
  /** Orbit by one keyboard step (also used by the on-screen orbit buttons). */
  orbitStep: (dir: 'left' | 'right' | 'up' | 'down') => void;
}

export function attachKeyboardNav(options: KeyboardNavOptions): KeyboardNav {
  const { canvas, camera, controls, onInteract } = options;

  function orbit(deltaTheta: number, deltaPhi: number): void {
    offset.copy(camera.position).sub(controls.target);
    spherical.setFromVector3(offset);
    spherical.theta += deltaTheta;
    spherical.phi = THREE.MathUtils.clamp(
      spherical.phi + deltaPhi,
      controls.minPolarAngle,
      controls.maxPolarAngle,
    );
    offset.setFromSpherical(spherical);
    camera.position.copy(controls.target).add(offset);
    camera.lookAt(controls.target);
  }

  function zoomIn(): void {
    offset.copy(camera.position).sub(controls.target);
    const dist = offset.length();
    const next = THREE.MathUtils.clamp(dist / ZOOM_FACTOR, controls.minDistance, controls.maxDistance);
    offset.setLength(next);
    camera.position.copy(controls.target).add(offset);
  }

  function zoomOut(): void {
    offset.copy(camera.position).sub(controls.target);
    const dist = offset.length();
    const next = THREE.MathUtils.clamp(dist * ZOOM_FACTOR, controls.minDistance, controls.maxDistance);
    offset.setLength(next);
    camera.position.copy(controls.target).add(offset);
  }

  function onKeyDown(ev: KeyboardEvent): void {
    if (document.activeElement !== canvas) return;

    let handled = false;
    switch (ev.key) {
      case 'ArrowLeft':
        orbit(ORBIT_STEP, 0);
        handled = true;
        break;
      case 'ArrowRight':
        orbit(-ORBIT_STEP, 0);
        handled = true;
        break;
      case 'ArrowUp':
        orbit(0, -ORBIT_STEP);
        handled = true;
        break;
      case 'ArrowDown':
        orbit(0, ORBIT_STEP);
        handled = true;
        break;
      case '+':
      case '=':
        zoomIn();
        handled = true;
        break;
      case '-':
      case '_':
        zoomOut();
        handled = true;
        break;
      default:
        break;
    }
    if (handled) {
      ev.preventDefault();
      controls.update();
      onInteract();
    }
  }

  canvas.addEventListener('keydown', onKeyDown);
  return {
    detach: () => canvas.removeEventListener('keydown', onKeyDown),
    orbitStep: (dir) => {
      if (dir === 'left') orbit(ORBIT_STEP, 0);
      else if (dir === 'right') orbit(-ORBIT_STEP, 0);
      else if (dir === 'up') orbit(0, -ORBIT_STEP);
      else orbit(0, ORBIT_STEP);
      controls.update();
      onInteract();
    },
  };
}