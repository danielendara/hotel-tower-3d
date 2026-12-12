import * as THREE from 'three';
import { TOWER_FLOORS } from '../data/tower-manifest';
import { CORE_WIDTH, footprint, PODIUM } from './footprint';
import { PLATE_TOP_Y, setInteriorLight } from './heroInterior';
import type { Furnishings } from './furnishings';

export const SLIDE_X = PODIUM.w + 8;

export interface CutawayShell {
  group: THREE.Group;
  setFloor: (level: number, centerY: number) => void;
  setDusk: (dusk: boolean) => void;
  recenter: (centerY: number) => void;
  setSlide: (progress: number) => void;
  hide: () => void;
  readonly floor: number;
}

/** Keep the slab and core available immediately, even on a slow first download. */
export function createCutawayShell(redraw?: () => void): CutawayShell {
  const group = new THREE.Group();
  group.name = 'cutaway-shell';
  group.visible = false;
  const parts = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshStandardMaterial(), 8);
  parts.frustumCulled = false;
  group.add(parts);
  let floor = -1;
  let plateDrop = 0;
  let furnishings: Furnishings | undefined;
  let loading = false;
  let dusk = false;

  function furnish(): void {
    const spec = TOWER_FLOORS[floor - 1];
    if (!spec || !redraw) return;
    if (furnishings) {
      furnishings.show(spec);
    } else if (!loading) {
      loading = true;
      void import('./furnishings').then(({ createFurnishings }) => {
        furnishings = createFurnishings();
        furnishings.setDusk(dusk);
        furnishings.group.position.y = PLATE_TOP_Y;
        group.add(furnishings.group);
        // The user may have scrubbed or left isolation during the request.
        if (floor !== -1) {
          furnish();
          redraw();
        }
      }, () => {
        loading = false; // Keep the shell usable and retry on the next selection.
      });
    }
  }

  function setFloor(level: number, centerY: number): void {
    const spec = TOWER_FLOORS[level - 1];
    if (!spec) return;
    const changed = floor !== level;
    floor = level;
    const { w, d } = footprint(spec);
    const t = PLATE_TOP_Y;
    const matrix = new THREE.Matrix4();
    const color = new THREE.Color();
    parts.count = 0;
    function block(x: number, y: number, z: number, width: number, h: number, depth: number, hex: number) {
      matrix.makeScale(width, h, depth).setPosition(x, y + h / 2, z);
      parts.setMatrixAt(parts.count, matrix);
      parts.setColorAt(parts.count++, color.setHex(hex));
    }
    block(0, 0, 0, w + 0.5, 0.2, d + 0.5, 0x273a3b);
    block(0, 0.2, 0, w + 0.48, 0.1, d + 0.48, 0xd9a65b);
    block(0, 0.3, 0, w, t - 0.3, d, 0xeadac2);
    block(0, t, 0, CORE_WIDTH, 2.35, CORE_WIDTH, 0x304447);
    block(0, t + 2.35, 0, CORE_WIDTH + 0.14, 0.12, CORE_WIDTH + 0.14, 0xe0b56d);
    parts.instanceMatrix.needsUpdate = true;
    parts.instanceColor!.needsUpdate = true;
    parts.computeBoundingBox();
    plateDrop = spec.heightM / 2 + t / 2;
    group.position.set(0, centerY - plateDrop, 0);
    group.visible = true;
    if (changed || !furnishings) furnish();
  }

  return {
    group,
    setFloor,
    setDusk(next) {
      dusk = next;
      furnishings?.setDusk(next);
      setInteriorLight(parts.material, next);
    },
    recenter(centerY) { group.position.y = centerY - plateDrop; },
    setSlide(progress) { group.position.x = SLIDE_X * progress; },
    hide() {
      floor = -1;
      group.visible = false;
    },
    get floor() { return floor; },
  };
}
