// explode.ts — Phase 2 band explode layout over Phase 1's instanced tower.
// Captures base instance matrices after build, then re-applies per-floor band
// Y-offsets. Matrices update ONLY when explodeT/selectedFloor changes.
import * as THREE from 'three';
import {
  ALL_BANDS,
  expectedBandForLevel,
  TOWER_FLOORS,
  type BandId,
} from '../data/tower-manifest';
import { CORE_WIDTH } from './footprint';
import { coreVolumeMaterial } from './materials';

export const BAND_GAP_M = 7;

function cumulativeBaseY(floorIndex: number): number {
  let y = 0;
  for (let i = 0; i < floorIndex; i += 1) {
    const f = TOWER_FLOORS[i];
    if (f) y += f.heightM;
  }
  return y;
}

export function bandIndexForLevel(level: number): number {
  const idx = ALL_BANDS.indexOf(expectedBandForLevel(level));
  return idx < 0 ? 0 : idx;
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
  const idx = level - 1;
  const spec = TOWER_FLOORS[idx];
  const h = spec ? spec.heightM : 3.6;
  return cumulativeBaseY(idx) + h / 2 + bandOffsetY(bandIndexForLevel(level), explodeT);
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
    return [{ mesh, levels, base: mesh.instanceMatrix.array.slice() }];
  });
  if (!batches.length) return null;
  const offsets = TOWER_FLOORS.map(f => bandOffsetY(bandIndexForLevel(f.level), 1));

  // Full-height core column: nested inside the per-floor cores while closed,
  // revealed as the bands separate. Grows with the stack so it always spans.
  const column = new THREE.Mesh(
    new THREE.BoxGeometry(CORE_WIDTH, 1, CORE_WIDTH),
    coreVolumeMaterial(),
  );
  column.name = 'core-column';
  column.position.y = totalHeight / 2;
  column.scale.y = totalHeight;
  root.add(column);

  let lastT = -1;
  let lastSel: number | null = null;

  function layout(explodeT: number, selectedFloor: number | null): void {
    for (const { mesh, levels, base } of batches) {
      const data = mesh.instanceMatrix.array;
      if (lastSel !== selectedFloor) data.set(base);
      for (let i = 0; i < levels.length; i++) {
        const level = levels[i]!;
        const start = i * 16;
        // Column-major matrix: only translation Y changes during a tween.
        data[start + 13] = base[start + 13]! + (level ? offsets[level - 1]! * explodeT : 0);
        if (level === selectedFloor) data.fill(0, start, start + 12);
      }
      mesh.instanceMatrix.needsUpdate = true;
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
    const levels = TOWER_FLOORS.filter((f) => f.band === bandId).map((f) => f.level);
    const first = levels[0] ?? 1;
    const last = levels[levels.length - 1] ?? 1;
    const y0 = cumulativeBaseY(first - 1);
    const lastSpec = TOWER_FLOORS[last - 1];
    const y1 = cumulativeBaseY(last - 1) + (lastSpec ? lastSpec.heightM : 3.6);
    return (y0 + y1) / 2 + bandOffsetY(ALL_BANDS.indexOf(bandId), explodeT);
  }

  layout(0, null);
  return {
    layout,
    needsLayout,
    bandCenterY,
    floorCenterY: (level: number, t: number) => floorCenterY(level, t),
    column,
  };
}
