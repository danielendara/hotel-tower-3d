// explode.ts — Phase 2 band explode layout over Phase 1's instanced tower.
// Captures base instance matrices after build, then re-applies per-floor band
// Y-offsets. Matrices update ONLY when explodeT/selectedFloor changes.
import * as THREE from 'three';
import {
  ALL_BANDS,
  TOWER_FLOORS,
  type BandId,
} from '../data/tower-manifest';
import { CORE_WIDTH, RISER, SERVICE, STAIRS } from './footprint';
import { coreVolumeMaterial } from './materials';

export const BAND_GAP_M = 7;

// Precompute the vertical program once. Both the elevator and labels need it on every frame.
const bandIndices = TOWER_FLOORS.map(floor => ALL_BANDS.indexOf(floor.band));
const floorCenters: number[] = [];
const bandCenters = new Map<BandId, number>();
let height = 0;
for (const floor of TOWER_FLOORS) {
  floorCenters.push(height + floor.heightM / 2);
  height += floor.heightM;
}
for (const id of ALL_BANDS) {
  const floors = TOWER_FLOORS.filter(f => f.band === id);
  const first = floors[0]!;
  const last = floors[floors.length - 1]!;
  const bottom = floorCenters[first.level - 1]! - first.heightM / 2;
  const top = floorCenters[last.level - 1]! + last.heightM / 2;
  bandCenters.set(id, (bottom + top) / 2);
}

export function bandIndexForLevel(level: number): number {
  const index = bandIndices[level - 1];
  if (index === undefined) throw new Error(`Invalid level: ${level}`);
  return index;
}

export function bandOffsetY(bandIndex: number, explodeT: number): number {
  return bandIndex * BAND_GAP_M * explodeT;
}

export interface BandGroup {
  id: string;
  label: string;
  levels: number[];
  tintCss: string;
}

export function bandGroups(tintFor: (level: number) => string): BandGroup[] {
  return ALL_BANDS.map((id) => {
    const levels = TOWER_FLOORS.filter((f) => f.band === id).map((f) => f.level);
    const first = levels[0] ?? 1;
    const last = levels[levels.length - 1] ?? 1;
    const label =
      first === last ? `${prettyBandName(id)} · L${first}` : `${prettyBandName(id)} · L${first}–L${last}`;
    return { id, label, levels, tintCss: tintFor(first) };
  });
}

export function prettyBandName(id: string): string {
  return id === 'guestLow'
    ? 'Guest Low'
    : id === 'guestHigh'
      ? 'Dining & Guest High'
      : id.charAt(0).toUpperCase() + id.slice(1);
}

export function floorCenterY(level: number, explodeT: number): number {
  return floorCenters[level - 1]! + bandOffsetY(bandIndexForLevel(level), explodeT);
}

export interface ExplodeRig {
  layout: (explodeT: number, selectedFloor: number | null) => void;
  needsLayout: (explodeT: number, selectedFloor: number | null) => boolean;
  bandCenterY: (bandId: BandId, explodeT: number) => number;
  floorCenterY: (level: number, explodeT: number) => number;
  column: THREE.Mesh;
}

/** Keep immutable transforms so scrubbing never accumulates rounding error. */
export function createExplodeRig(root: THREE.Group, totalHeight: number): ExplodeRig | null {
  const batches = root.children.flatMap((mesh) => {
    if (!(mesh instanceof THREE.InstancedMesh)) return [];
    const levels = mesh.userData.levels as number[] | undefined;
    if (!levels?.some(Boolean)) return [];
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // One conservative culling/raycast volume covers the entire stroke.
    mesh.computeBoundingSphere();
    const travel = bandOffsetY(ALL_BANDS.length - 1, 1);
    if (mesh.boundingSphere) {
      mesh.boundingSphere.center.y += travel / 2;
      mesh.boundingSphere.radius += travel / 2;
    }
    // Each level is contiguous within a batch. Static site parts (level zero) stay put.
    const spans = [];
    for (let i = 0; i < levels.length;) {
      const level = levels[i]!;
      const start = i * 16;
      while (i < levels.length && levels[i] === level) i++;
      if (level) spans.push({ level, start, end: i * 16, travel: bandOffsetY(bandIndexForLevel(level), 1) });
    }
    return [{ mesh, spans, base: mesh.instanceMatrix.array.slice() }];
  });
  if (!batches.length) return null;

  // One batch spans the gaps. Only the parent transform changes during explosion.
  const shafts = [{ x: 0, w: CORE_WIDTH, d: CORE_WIDTH }, ...STAIRS, SERVICE, RISER];
  const column = new THREE.InstancedMesh(new THREE.BoxGeometry(), coreVolumeMaterial(), shafts.length);
  const transform = new THREE.Matrix4();
  shafts.forEach(({ x, w, d }, i) => column.setMatrixAt(i, transform.makeScale(w, 1, d).setPosition(x, 0, 0)));
  column.name = 'core-column';
  column.userData.levels = shafts.map(() => 0);
  column.position.y = totalHeight / 2;
  column.scale.y = totalHeight;
  root.add(column);

  let lastT = 0;
  let lastSel: number | null = null;

  function layout(explodeT: number, selectedFloor: number | null): void {
    const moving = lastT !== explodeT;
    for (const { mesh, spans, base } of batches) {
      const attr = mesh.instanceMatrix;
      const data = attr.array;
      let dirty = false;
      for (const { level, start, end, travel } of spans) {
        const hide = level === selectedFloor;
        if (lastSel !== selectedFloor && (hide || level === lastSel)) {
          // Only the two changing floors need a new basis. Preserve their current Y.
          for (let j = start; j < end; j += 16) {
            if (hide) data.fill(0, j, j + 12);
            else for (let k = j; k < j + 12; k++) data[k] = base[k]!;
          }
          if (!moving && mesh.visible) attr.addUpdateRange(start, end - start);
          dirty = true;
        }
        if (moving && travel) {
          const dy = travel * explodeT;
          for (let j = start + 13; j < end; j += 16) data[j] = base[j]! + dy;
          dirty = true;
        }
      }
      if (!dirty) continue;
      // Hidden dusk panes can accumulate several changes before the next upload.
      if (moving || !mesh.visible) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, data.length);
      }
      attr.needsUpdate = true;
    }
    lastT = explodeT;
    lastSel = selectedFloor;
    const topOff = bandOffsetY(ALL_BANDS.length - 1, explodeT);
    const colH = totalHeight + topOff;
    column.scale.y = colH;
    column.position.y = colH / 2;
  }

  function needsLayout(explodeT: number, selectedFloor: number | null): boolean {
    return explodeT !== lastT || selectedFloor !== lastSel;
  }

  function bandCenterY(bandId: BandId, explodeT: number): number {
    return bandCenters.get(bandId)! + bandOffsetY(ALL_BANDS.indexOf(bandId), explodeT);
  }

  return {
    layout,
    needsLayout,
    bandCenterY,
    floorCenterY: (level: number, t: number) => floorCenterY(level, t),
    column,
  };
}
