import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { TOWER_FLOORS } from '../data/tower-manifest';
import { buildTower } from './buildTower';
import { createCutawayShell, SLIDE_X } from './cutaway';
import { bandIndexForLevel, bandOffsetY, createExplodeRig } from './explode';
import { footprint } from './footprint';

describe('hotel geometry', () => {
  it('fits each shell to its exterior and clears the widest projection when isolated', () => {
    const { root, bounds } = buildTower();
    const cores = root.getObjectByName('floor-cores') as THREE.InstancedMesh;
    const shell = createCutawayShell();
    const matrix = new THREE.Matrix4();
    for (const floor of TOWER_FLOORS) {
      const { w, d } = footprint(floor);
      cores.getMatrixAt(floor.level - 1, matrix);
      const scale = new THREE.Vector3().setFromMatrixScale(matrix);
      expect([scale.x, scale.z]).toEqual([w, d]);
      shell.setFloor(floor.level, 0, !!floor.hero);
      shell.setSlide(1);
      const box = new THREE.Box3().setFromObject(shell.group);
      expect(box.min.x).toBeGreaterThan(bounds.box.max.x);
      expect(box.min.x).toBeCloseTo(SLIDE_X - w / 2 - 0.25);
      expect(box.max.z).toBeCloseTo(d / 2 + 0.25);
    }
  });

  it('moves every detail with its band, leaves the site fixed and restores selected floors', () => {
    const { root, heightM } = buildTower();
    const rig = createExplodeRig(root, heightM)!;
    const batches = root.children.filter((m): m is THREE.InstancedMesh => m instanceof THREE.InstancedMesh)
      .map(mesh => ({ mesh, base: mesh.instanceMatrix.array.slice() }));
    rig.layout(1, 50);
    for (const { mesh, base } of batches) {
      const levels = mesh.userData.levels as number[];
      const data = mesh.instanceMatrix.array;
      const aligned = levels.every((level, i) => {
        const offset = level ? bandOffsetY(bandIndexForLevel(level), 1) : 0;
        const start = i * 16;
        const hidden = data[start + 5] === 0;
        return hidden === (level === 50) &&
          Math.abs(data[start + 13]! - base[start + 13]! - offset) < 0.0001;
      });
      expect(aligned, mesh.name).toBe(true);
    }
    rig.layout(0.4, 4);
    rig.layout(0, null);
    for (const { mesh, base } of batches) {
      expect(mesh.instanceMatrix.array.every((v, i) => v === base[i]), mesh.name).toBe(true);
    }
  });
});
