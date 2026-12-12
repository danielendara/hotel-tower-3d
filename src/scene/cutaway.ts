// cutaway.ts — Phase 2 single-floor slide-out cutaway shell.
// One reusable InstancedMesh pool (single draw call) rebuilt per selected
// floor: floor plate with core cutout, cutaway wall framing, core block and a
// simplified partition/corridor layout per archetype family.
import * as THREE from 'three';
import { TOWER_FLOORS } from '../data/tower-manifest';

import { CORE_WIDTH, footprint, GUEST_BAYS, PODIUM } from './footprint';

export const SLIDE_X = PODIUM.w + 8;
const POOL_SIZE = 160;

interface Part {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  color: string;
}

export interface CutawayShell {
  group: THREE.Group;
  /** `hero`: a hero interior supplies the layout, so skip the generic archetype blocks. */
  setFloor: (level: number, centerY: number, hero?: boolean) => void;
  recenter: (centerY: number) => void;
  setSlide: (progress: number) => void;
  hide: () => void;
  readonly floor: number;
}

export function createCutawayShell(): CutawayShell {
  const group = new THREE.Group();
  group.name = 'cutaway-shell';
  group.visible = false;

  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 });
  const parts = new THREE.InstancedMesh(geo, mat, POOL_SIZE);
  parts.count = 0;
  parts.frustumCulled = false;
  group.add(parts);

  const color = new THREE.Color();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  let floor = -1;
  let baseY = 0;
  let plateDrop = 0;

  function commit(list: Part[], plateT: number): void {
    const n = list.length;
    if (n > POOL_SIZE) throw new Error('Cutaway instance pool exhausted');
    for (let i = 0; i < n; i += 1) {
      const p = list[i];
      if (!p) continue;
      v.set(p.x, p.y + plateT / 2, p.z);
      s.set(p.sx, p.sy, p.sz);
      m.compose(v, q, s);
      parts.setMatrixAt(i, m);
      parts.setColorAt(i, color.set(p.color));
    }
    parts.count = n;
    parts.instanceMatrix.needsUpdate = true;
    parts.computeBoundingBox();
    if (parts.instanceColor) parts.instanceColor.needsUpdate = true;
  }

  function setFloor(level: number, centerY: number, hero = false): void {
    const spec = TOWER_FLOORS[level - 1];
    if (!spec) return;
    floor = level;
    const { w: W, d: D } = footprint(spec);
    const CORE = CORE_WIDTH;
    const H = spec.heightM;
    const list: Part[] = [];
    const plateT = 0.45;
    const sideW = (W - CORE) / 2;
    list.push({ x: -(CORE / 2 + sideW / 2), y: 0, z: 0, sx: sideW, sy: plateT, sz: D, color: '#d8d2c2' });
    list.push({ x: CORE / 2 + sideW / 2, y: 0, z: 0, sx: sideW, sy: plateT, sz: D, color: '#d8d2c2' });
    list.push({ x: 0, y: 0, z: CORE / 2 + (D - CORE) / 4, sx: CORE, sy: plateT, sz: (D - CORE) / 2, color: '#d8d2c2' });
    list.push({ x: 0, y: 0, z: -(CORE / 2 + (D - CORE) / 4), sx: CORE, sy: plateT, sz: (D - CORE) / 2, color: '#d8d2c2' });

    const post = '#8a6f4d';
    for (const z of [-D / 2, 0, D / 2]) {
      for (const x of [-W / 2, W / 2]) {
        list.push({ x, y: H / 2, z, sx: 0.5, sy: H, sz: 0.5, color: post });
      }
    }
    for (const zSide of [-D / 2, D / 2]) {
      list.push({ x: 0, y: H - 0.3, z: zSide, sx: W, sy: 0.6, sz: 0.5, color: post });
      list.push({ x: 0, y: 0.9, z: zSide, sx: W, sy: 0.5, sz: 0.4, color: '#a8895f' });
    }
    list.push({ x: -W / 2, y: H - 0.3, z: 0, sx: 0.5, sy: 0.6, sz: D, color: post });

    list.push({ x: -1.2, y: H / 2, z: 0, sx: CORE - 2.4, sy: H, sz: CORE, color: '#efe9da' });
    list.push({ x: 0, y: H / 2, z: -CORE / 2 + 0.3, sx: CORE, sy: H, sz: 0.6, color: '#e2dac6' });
    list.push({ x: 0, y: H / 2, z: CORE / 2 - 0.3, sx: CORE, sy: H, sz: 0.6, color: '#e2dac6' });

    const wall = '#f4efe2';
    const accent = '#c98f3d';
    const dividers = (count: number, alongX: boolean): void => {
      for (let i = 0; i < count; i += 1) {
        const t = -D / 2 + ((i + 1) * D) / (count + 1);
        if (alongX) list.push({ x: t, y: H / 2, z: D / 4, sx: 0.3, sy: H - 0.6, sz: D / 2 - CORE / 2, color: wall });
        else list.push({ x: W / 4, y: H / 2, z: t, sx: W / 2 - CORE / 2, sy: H - 0.6, sz: 0.3, color: wall });
      }
    };
    if (spec.archetype === 'standardGuest') {
      // Two rows of keys open onto a circulation loop around the lift core.
      const pitch = W / GUEST_BAYS;
      const hall = CORE / 2 + 2;
      const depth = D / 2 - hall;
      for (const sign of [-1, 1]) {
        const z = sign * (hall + depth / 2);
        for (let i = 0; i < GUEST_BAYS; i++) {
          const x = (i + 0.5) * pitch - W / 2;
          const featured = hero && i === GUEST_BAYS - 2 && sign === 1;
          if (i > 0) {
            list.push({ x: x - pitch / 2, y: 1.1, z, sx: 0.18, sy: 1.75, sz: depth, color: wall });
          }
          list.push({ x: x + 0.55, y: 1.1, z: sign * hall, sx: pitch - 1.1, sy: 1.75, sz: 0.2, color: post });
          list.push({ x, y: 0.25, z, sx: pitch - 0.22, sy: 0.05, sz: depth - 0.28, color: featured ? '#b8905d' : '#af9880' });
          if (featured) continue;
          list.push({ x: x + 0.8, y: 0.65, z: sign * 11.4, sx: 2.1, sy: 0.75, sz: 1.9, color: wall });
          list.push({ x: x + 0.25, y: 1.05, z: sign * 11.4, sx: 0.82, sy: 0.12, sz: 1.94, color: '#497674' });
          list.push({ x: x + 0.88, y: 0.86, z: sign * 7.15, sx: 2.4, sy: 1.15, sz: 2.7, color: '#799492' });
        }
      }
    }
    switch (hero ? 'hero' : spec.archetype) {
      case 'hero':
        break;
      case 'club':
        list.push({ x: 0, y: 1.4, z: -2.2, sx: W - 4, sy: 2.2, sz: 0.3, color: accent });
        dividers(3, true);
        list.push({ x: W / 2 - 4, y: 0.9, z: 3.5, sx: 5, sy: 1.1, sz: 4, color: '#b79ce0' });
        break;
      case 'suite':
        dividers(2, false);
        list.push({ x: -W / 4, y: 0.8, z: 0, sx: 4, sy: 1, sz: 6, color: '#f0a6c0' });
        list.push({ x: W / 4, y: 0.8, z: -D / 4, sx: 4, sy: 1, sz: 4, color: '#f0d0dc' });
        break;
      case 'lobby':
        list.push({ x: -6, y: 1, z: 0, sx: 5, sy: 2, sz: 8, color: '#d9a441' });
        list.push({ x: 4, y: 0.7, z: -3, sx: 6, sy: 1.4, sz: 1.2, color: accent });
        break;
      case 'meeting':
        list.push({ x: 0, y: 1.5, z: 0, sx: 0.4, sy: 3, sz: D - 6, color: wall });
        list.push({ x: -5, y: 0.6, z: 4, sx: 6, sy: 1.2, sz: 3, color: '#7fb3d5' });
        break;
      case 'amenity':
        list.push({ x: -4, y: 0.5, z: 0, sx: 10, sy: 0.8, sz: 8, color: '#5fd0c5' });
        list.push({ x: 6, y: 0.7, z: 4, sx: 4, sy: 1.4, sz: 3, color: wall });
        break;
      case 'mechanical':
        for (let i = 0; i < 4; i += 1) {
          list.push({ x: -8 + i * 5, y: 1, z: 0, sx: 3, sy: 2, sz: 4, color: '#9aa3ab' });
        }
        break;
      case 'rooftop':
        list.push({ x: 0, y: 1, z: -D / 2 + 0.5, sx: W, sy: 1.6, sz: 0.6, color: wall });
        list.push({ x: 5, y: 0.8, z: 2, sx: 6, sy: 1.6, sz: 2, color: accent });
        break;
    }

    commit(list, plateT);
    baseY = centerY - H / 2 - plateT / 2;
    plateDrop = H / 2 + plateT / 2;
    group.position.set(0, baseY, 0);
    group.visible = true;
  }

  function setSlide(progress: number): void {
    if (floor < 1) return;
    group.position.x = SLIDE_X * progress;
  }

  function recenter(centerY: number): void {
    if (floor < 1) return;
    group.position.y = centerY - plateDrop;
  }

  function hide(): void {
    floor = -1;
    group.visible = false;
    parts.count = 0;
    parts.instanceMatrix.needsUpdate = true;
  }

  return {
    group,
    setFloor,
    recenter,
    setSlide,
    hide,
    get floor(): number {
      return floor;
    },
  };
}
