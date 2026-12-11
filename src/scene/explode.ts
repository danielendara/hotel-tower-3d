// explode.ts — Phase 2 band explode layout over Phase 1's instanced tower.
// Captures base instance matrices after build, then re-applies per-floor band
// Y-offsets. Matrices update ONLY when explodeT/selectedFloor changes.
import * as THREE from 'three';
import {
  ALL_BANDS,
  expectedBandForLevel,
  FLOOR_COUNT,
  TOWER_FLOORS,
  type BandId,
} from '../data/tower-manifest';
import { coreVolumeMaterial } from './materials';

export const BAND_GAP_M = 7;
export const COLUMN_WIDTH_M = 4.5;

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
      ? 'Guest High'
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

interface Captured {
  mesh: THREE.InstancedMesh;
  base: Float32Array;
}

/**
 * Capture the built tower's instance matrices and return a rig that applies
 * band separation. Mech bands ('mech-band-L6'/'mech-band-L39') and the crown
 * group ('crown') ride with their bands; ground/plinth stay put.
 */
export function createExplodeRig(root: THREE.Group, totalHeight: number): ExplodeRig | null {
  const cores = root.getObjectByName('floor-cores');
  const slabs = root.getObjectByName('floor-slab-edges');
  const bays = root.getObjectByName('facade-bays');
  if (!(cores instanceof THREE.InstancedMesh)) return null;
  if (!(slabs instanceof THREE.InstancedMesh)) return null;
  if (!(bays instanceof THREE.InstancedMesh)) return null;

  // Phase 3 dusk window panes share the bay index layout and ride with them.
  const windows = root.getObjectByName('window-lights');
  const captured: Captured[] = [cores, slabs, bays].map((mesh) => ({
    mesh,
    base: new Float32Array(mesh.instanceMatrix.array),
  }));
  const windowCap: Captured | null =
    windows instanceof THREE.InstancedMesh && windows.count === bays.count
      ? { mesh: windows, base: new Float32Array(windows.instanceMatrix.array) }
      : null;
  const baysPerFloor = Math.floor(bays.count / FLOOR_COUNT);

  const mechMeshes: THREE.Mesh[] = [];
  for (const name of ['mech-band-L6', 'mech-band-L39']) {
    const m = root.getObjectByName(name);
    if (m instanceof THREE.Mesh) mechMeshes.push(m);
  }
  const crown = root.getObjectByName('crown');
  const mechBaseY = new Map<THREE.Object3D, number>();
  for (const m of mechMeshes) mechBaseY.set(m, m.position.y);

  // Full-height core column: nested inside the per-floor cores while closed,
  // revealed as the bands separate. Grows with the stack so it always spans.
  const column = new THREE.Mesh(
    new THREE.BoxGeometry(COLUMN_WIDTH_M, 1, COLUMN_WIDTH_M),
    coreVolumeMaterial(),
  );
  column.name = 'core-column';
  column.position.y = totalHeight / 2;
  column.scale.y = totalHeight;
  root.add(column);

  const pos = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  const scl = new THREE.Vector3();
  const m4 = new THREE.Matrix4();
  let lastT = -1;
  let lastSel: number | null = null;

  function writeInstance(mesh: THREE.InstancedMesh, base: Float32Array, id: number, yOff: number, hide: boolean): void {
    m4.fromArray(base, id * 16);
    m4.decompose(pos, quat, scl);
    pos.y += yOff;
    if (hide) scl.set(0.0001, 0.0001, 0.0001);
    m4.compose(pos, quat, scl);
    mesh.setMatrixAt(id, m4);
  }

  function layout(explodeT: number, selectedFloor: number | null): void {
    lastT = explodeT;
    lastSel = selectedFloor;
    for (let i = 0; i < FLOOR_COUNT; i += 1) {
      const level = i + 1;
      const off = bandOffsetY(bandIndexForLevel(level), explodeT);
      const hide = selectedFloor === level;
      const coreCap = captured[0];
      const slabCap = captured[1];
      const bayCap = captured[2];
      if (coreCap) writeInstance(coreCap.mesh, coreCap.base, i, off, hide);
      if (slabCap) writeInstance(slabCap.mesh, slabCap.base, i, off, hide);
      if (bayCap) {
        for (let b = 0; b < baysPerFloor; b += 1) {
          writeInstance(bayCap.mesh, bayCap.base, i * baysPerFloor + b, off, hide);
          if (windowCap) writeInstance(windowCap.mesh, windowCap.base, i * baysPerFloor + b, off, hide);
        }
      }
    }
    for (const c of windowCap ? [...captured, windowCap] : captured) {
      c.mesh.instanceMatrix.needsUpdate = true;
      c.mesh.computeBoundingSphere();
    }
    for (const m of mechMeshes) {
      const level = m.name === 'mech-band-L6' ? 6 : 39;
      const base = mechBaseY.get(m) ?? 0;
      m.position.y = base + bandOffsetY(bandIndexForLevel(level), explodeT);
    }
    const topOff = bandOffsetY(ALL_BANDS.length - 1, explodeT);
    if (crown) crown.position.y = topOff;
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
