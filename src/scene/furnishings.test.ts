import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { TOWER_FLOORS } from '../data/tower-manifest';
import { footprint } from './footprint';
import { createFurnishings } from './furnishings';
import { PLATE_TOP_Y } from './heroInterior';
import { createCutawayShell } from './cutaway';

describe('furnished cutaways', () => {
  it('fits the plate and ceiling on all 50 levels with one shared set of batches', () => {
    const fittings = createFurnishings();
    const batches = [...fittings.group.children];
    for (const floor of TOWER_FLOORS) {
      fittings.show(floor);
      const bounds = new THREE.Box3().setFromObject(fittings.group);
      const { w, d } = footprint(floor);
      const limit = new THREE.Box3(
        new THREE.Vector3(-w / 2 - 0.25, -0.001, -d / 2 - 0.25),
        new THREE.Vector3(w / 2 + 0.25, floor.heightM - PLATE_TOP_Y, d / 2 + 0.25),
      );
      expect(limit.containsBox(bounds), floor.label + JSON.stringify(bounds)).toBe(true);
      expect(fittings.group.children.every((m, i) => m === batches[i])).toBe(true);
      const triangles = batches.reduce((n, mesh) => mesh instanceof THREE.InstancedMesh
        ? n + mesh.count * (mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3
        : n, 0);
      expect(triangles).toBeGreaterThan(0);
      expect(triangles).toBeLessThan(120000 - 60000);
    }
  });

  it('applies a delayed first load to the latest floor and clears the tall lobby on scrub', async () => {
    let ready!: () => void;
    const loaded = new Promise<void>(resolve => { ready = resolve; });
    const shell = createCutawayShell(ready);
    expect(shell.group.getObjectByName('furnishings')).toBeUndefined();
    shell.setFloor(1, 0);
    shell.setFloor(50, 0);
    await loaded;
    const group = shell.group.getObjectByName('furnishings')!;
    const size = () => new THREE.Box3().setFromObject(group).getSize(new THREE.Vector3());
    expect(size().x).toBeLessThan(33);
    shell.setFloor(1, 0);
    expect(size().y).toBeGreaterThan(6);
    shell.setFloor(23, 0);
    expect(size().y).toBeLessThan(3);
    shell.hide();
    expect(shell.group.visible).toBe(false);
  });
});

it('replaces every display, surface and upload range when changing floors', () => {
  const fittings = createFurnishings();
  const pool = (name: string) => fittings.group.getObjectByName(name) as THREE.InstancedMesh;
  for (const floor of TOWER_FLOORS) {
    fittings.show(floor);
    expect(pool('floor').count).toBe(1);
    expect(pool('screen').count).toBeGreaterThanOrEqual(2);
    expect(pool('water').count).toBe(floor.hero === 'amenitiesDeck' ? 3 : floor.hero === 'grandLobby' ? 1 : 0);
    for (const mesh of fittings.group.children) {
      if (!(mesh instanceof THREE.InstancedMesh)) continue;
      expect(mesh.visible).toBe(mesh.count > 0);
      if (!mesh.visible) continue;
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
        if (attr) expect(attr.updateRanges).toEqual([{ start: 0, count: mesh.count * attr.itemSize }]);
      }
      // Cross-check the inline extent calculation against Three's geometry bounds.
      const predicted = mesh.boundingBox!.clone().expandByScalar(.0001);
      mesh.computeBoundingBox();
      expect(predicted.containsBox(mesh.boundingBox!), floor.label + ' ' + mesh.name).toBe(true);
    }
  }
});
