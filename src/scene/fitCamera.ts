import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { boxFullyInNdc, ndcExtentsForBox } from './boundsInView';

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
  const distance = margin * fitDistance;

  camera.near = Math.max(0.5, distance / 500);
  camera.far = Math.max(2000, distance + heightM * 4 + maxFootprint * 4);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();

  controls.target.copy(center);

  const azimuth = 0.53;
  const polar = 1.23;
  const sinP = Math.sin(polar);
  camera.position.set(
    center.x + distance * sinP * Math.sin(azimuth),
    center.y + distance * Math.cos(polar),
    center.z + distance * sinP * Math.cos(azimuth),
  );
  camera.lookAt(controls.target);
  camera.updateProjectionMatrix();

  const viewDir = camera.position.clone().sub(controls.target).normalize();
  const savedPos = camera.position.clone();
  const savedQuat = camera.quaternion.clone();

  const fitsAt = (dist: number, pad = 0.006): boolean => {
    camera.position.copy(controls.target).add(viewDir.clone().multiplyScalar(dist));
    camera.lookAt(controls.target);
    camera.updateProjectionMatrix();
    return boxFullyInNdc(ndcExtentsForBox(camera, box), pad);
  };

  let minDistance = distance / margin;
  while (!fitsAt(minDistance) && minDistance < distance) {
    minDistance += fitDistance * 0.01;
  }
  minDistance *= 1.04;
  if (minDistance >= distance) {
    minDistance = distance * 0.94;
  }

  let maxDistance = distance * 2.15;
  const maxCap = distance * 2.4;
  while (!fitsAt(maxDistance, 0.01) && maxDistance > distance) {
    maxDistance -= fitDistance * 0.04;
  }
  maxDistance = Math.min(maxDistance, maxCap);

  camera.position.copy(savedPos);
  camera.quaternion.copy(savedQuat);
  camera.lookAt(controls.target);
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