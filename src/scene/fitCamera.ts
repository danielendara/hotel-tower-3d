import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface TowerBounds {
  box: THREE.Box3;
  heightM: number;
  maxFootprint: number;
}

export interface FitCameraResult {
  fitDistance: number;
  defaultDistance: number;
  minDistance: number;
  maxDistance: number;
}

/** Frame the full tower in view for the given viewport aspect ratio. */
export function fitCameraToTower(
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  bounds: TowerBounds,
  aspect: number,
  margin = aspect < 0.85 ? 1.33 : 1.22,
): FitCameraResult {
  const { box, heightM, maxFootprint } = bounds;
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());

  const fovV = (camera.fov * Math.PI) / 180;
  const halfH = size.y * 0.5;
  const halfW = Math.max(size.x, size.z) * 0.5;
  const halfFovH = Math.atan(Math.tan(fovV * 0.5) * aspect);

  const distForHeight = halfH / Math.tan(fovV * 0.5);
  const distForWidth = halfW / Math.tan(halfFovH);
  const fitDistance = Math.max(distForHeight, distForWidth, maxFootprint * 0.65);
  controls.target.copy(center);
  const azimuth = 0.53;
  const polar = 1.23;
  const direction = new THREE.Vector3().setFromSphericalCoords(1, polar, azimuth);
  camera.position.copy(center).add(direction);
  camera.lookAt(center);

  // Solve the perspective limits once for all eight corners. A wide podium
  // can put the nearest corner outside a fit based on the front elevation.
  const inverse = camera.quaternion.clone().invert();
  const point = new THREE.Vector3();
  let required = fitDistance;
  const tanV = Math.tan(fovV / 2);
  for (const x of [box.min.x, box.max.x]) {
    for (const y of [box.min.y, box.max.y]) {
      for (const z of [box.min.z, box.max.z]) {
        point.set(x, y, z).sub(center).applyQuaternion(inverse);
        const depth = Math.max(Math.abs(point.x) / aspect, Math.abs(point.y)) / tanV;
        required = Math.max(required, point.z + depth);
      }
    }
  }
  const minDistance = required * 1.04;
  const distance = Math.max(margin * fitDistance, minDistance / .94);
  const maxDistance = distance * 2.15;
  camera.position.copy(center).addScaledVector(direction, distance);
  camera.near = Math.max(0.5, distance / 500);
  camera.far = Math.max(2000, maxDistance + heightM * 4 + maxFootprint * 4);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();

  controls.minDistance = minDistance;
  controls.maxDistance = maxDistance;
  controls.minPolarAngle = 0.18;
  controls.maxPolarAngle = Math.PI / 2 - 0.08;
  controls.update();

  return {
    fitDistance,
    defaultDistance: distance,
    minDistance,
    maxDistance,
  };
}

/** Set orbit radius to min, default, or max after a fit. */
export function applyOrbitDistance(
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  which: 'min' | 'default' | 'max',
  fit: FitCameraResult,
): number {
  const d =
    which === 'min'
      ? fit.minDistance
      : which === 'max'
        ? fit.maxDistance
        : fit.defaultDistance;
  const offset = camera.position.clone().sub(controls.target);
  if (offset.lengthSq() < 1e-8) {
    offset.set(1, 0.5, 1);
  }
  offset.setLength(d);
  camera.position.copy(controls.target).add(offset);
  camera.lookAt(controls.target);
  camera.updateProjectionMatrix();
  controls.update();
  return camera.position.distanceTo(controls.target);
}