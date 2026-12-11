// elevator.ts — Phase 3 single elevator car riding the core column.
// Position is a pure function of (fractional level, explodeT): there is no
// internal clock, so it only moves when the caller advances the level during
// an existing transition and never forces idle renders.
import * as THREE from 'three';
import { FLOOR_COUNT } from '../data/tower-manifest';
import { COLUMN_WIDTH_M, floorCenterY } from './explode';

export interface ElevatorCar {
  mesh: THREE.Mesh;
  /** Place the car at a fractional level (1..50) for the given explode amount. */
  place: (level: number, explodeT: number) => void;
  dispose: () => void;
}

export function createElevatorCar(): ElevatorCar {
  const geometry = new THREE.BoxGeometry(COLUMN_WIDTH_M * 0.55, 2.8, COLUMN_WIDTH_M + 0.5);
  const material = new THREE.MeshStandardMaterial({
    color: 0xe0a64a,
    emissive: 0xffc46b,
    emissiveIntensity: 0.6,
    metalness: 0.3,
    roughness: 0.4,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'elevator-car';
  mesh.frustumCulled = false;

  function place(level: number, explodeT: number): void {
    const l = Math.min(FLOOR_COUNT, Math.max(1, level));
    const lo = Math.floor(l);
    const hi = Math.min(FLOOR_COUNT, lo + 1);
    const f = l - lo;
    const y = floorCenterY(lo, explodeT) * (1 - f) + floorCenterY(hi, explodeT) * f;
    mesh.position.set(0, y, 0);
  }

  return {
    mesh,
    place,
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}
