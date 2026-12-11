import * as THREE from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export interface TowerBounds {
  box: THREE.Box3;
  heightM: number;
  maxFootprint: number;
}

/** Frame the full tower in view for the given viewport aspect ratio. */
export function fitCameraToTower(
  camera: THREE.PerspectiveCamera,
  controls: OrbitControls,
  bounds: TowerBounds,
  aspect: number,
  margin = 1.22,
): void {
  const { box, heightM, maxFootprint } = bounds;
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());

  const fovV = (camera.fov * Math.PI) / 180;
  const halfH = size.y * 0.5;
  const halfW = Math.max(size.x, size.z) * 0.5;
  const halfFovH = Math.atan(Math.tan(fovV * 0.5) * aspect);

  const distForHeight = halfH / Math.tan(fovV * 0.5);
  const distForWidth = halfW / Math.tan(halfFovH);
  const distance = margin * Math.max(distForHeight, distForWidth, maxFootprint * 0.65);

  camera.near = Math.max(0.5, distance / 500);
  camera.far = Math.max(2000, distance + heightM * 4 + maxFootprint * 4);
  camera.aspect = aspect;
  camera.updateProjectionMatrix();

  controls.target.copy(center);

  const azimuth = 0.62;
  const polar = 1.05;
  const sinP = Math.sin(polar);
  camera.position.set(
    center.x + distance * sinP * Math.sin(azimuth),
    center.y + distance * Math.cos(polar),
    center.z + distance * sinP * Math.cos(azimuth),
  );

  controls.minDistance = distance * 0.42;
  controls.maxDistance = distance * 2.35;
  controls.minPolarAngle = 0.18;
  controls.maxPolarAngle = Math.PI / 2 - 0.08;
  controls.update();
}