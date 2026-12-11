import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { buildTower } from './buildTower';
import { boxFullyInNdc, ndcExtentsForBox } from './boundsInView';
import { fitCameraToTower } from './fitCamera';

function mockControls(): {
  target: THREE.Vector3;
  minDistance: number;
  maxDistance: number;
  minPolarAngle: number;
  maxPolarAngle: number;
  update: () => boolean;
} {
  return {
    target: new THREE.Vector3(),
    minDistance: 0,
    maxDistance: Infinity,
    minPolarAngle: 0,
    maxPolarAngle: Math.PI,
    update: () => false,
  };
}

describe('fitCameraToTower zoom limits', () => {
  const { bounds } = buildTower();

  const aspects = [
    { label: 'desktop', aspect: 1440 / 900 },
    { label: 'mobile', aspect: 390 / 844 },
  ] as const;

  for (const { label, aspect } of aspects) {
    it(`keeps full bounds in NDC at min and max distance (${label})`, () => {
      const camera = new THREE.PerspectiveCamera(42, aspect, 0.5, 3000);
      const controls = mockControls();
      const fit = fitCameraToTower(
        camera,
        controls as unknown as Parameters<typeof fitCameraToTower>[1],
        bounds,
        aspect,
      );

      expect(fit.minDistance).toBeGreaterThan(fit.fitDistance);
      expect(fit.minDistance).toBeLessThan(fit.defaultDistance);

      const offset = camera.position.clone().sub(controls.target);
      for (const dist of [fit.minDistance, fit.maxDistance] as const) {
        offset.setLength(dist);
        camera.position.copy(controls.target).add(offset);
        camera.lookAt(controls.target);
        camera.updateProjectionMatrix();
        const ext = ndcExtentsForBox(camera, bounds.box);
        expect(boxFullyInNdc(ext, 0.015)).toBe(true);
      }
    });
  }
});