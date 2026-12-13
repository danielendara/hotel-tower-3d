import * as THREE from 'three';
import { TOWER_FLOORS } from '../data/tower-manifest';
import { facadeGlassMaterial, shadowMaterial, windowLightMaterial } from './materials';
import { footprint, GREASE, GUEST_BAYS, PODIUM, SHAFT } from './footprint';
import type { TowerBounds } from './fitCamera';

const STONE = 0xffebcb;
const BRONZE = 0xbc8754;
const SLATE = 0x293a44;
const SLAB = 0.36;

// Floor membership travels with each batch. Setbacks and vents can have
// different part counts without introducing a draw call per storey.
class Batch {
  private matrices: number[] = [];
  private levels: number[] = [];
  private colors: number[] = [];
  private color = new THREE.Color();

  add(level: number, color: number | THREE.Color, x: number, y: number, z: number,
      w: number, h: number, d: number, angle = 0): void {
    // Store the four columns directly, without allocating per-part transforms.
    const sin = Math.sin(angle), cos = Math.cos(angle);
    this.matrices.push(cos * w, 0, -sin * w, 0, 0, h, 0, 0, sin * d, 0, cos * d, 0, x, y, z, 1);
    this.levels.push(level);
    const c = this.color.set(color);
    this.colors.push(c.r, c.g, c.b);
  }

  build(name: string, material: THREE.Material, geometry: THREE.BufferGeometry = new THREE.BoxGeometry()) {
    const mesh = new THREE.InstancedMesh(geometry, material, this.levels.length);
    mesh.name = name;
    mesh.userData.levels = this.levels;
    mesh.instanceMatrix.array.set(this.matrices);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(this.colors), 3);
    return mesh;
  }
}

export interface TowerBuildResult {
  root: THREE.Group;
  heightM: number;
  boundsRadius: number;
  bounds: TowerBounds;
  setDusk: (dusk: boolean) => void;
}

export function buildTower(): TowerBuildResult {
  const root = new THREE.Group();
  root.name = 'tower';
  const cores = new Batch();
  const slabs = new Batch();
  const trim = new Batch();
  const glass = new Batch();
  const lights = new Batch();
  const trees = new Batch();
  let top = 0;
  // Stable room-by-room curtain positions and light patterns.
  let seed = 847;
  function sample(): number {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }

  for (const floor of TOWER_FLOORS) {
    const { level, heightM: h, archetype } = floor;
    const { w, d } = footprint(floor);
    const podium = footprint(floor) === PODIUM;
    const dining = floor.hero === 'steakhouse';
    const vent = archetype === 'mechanical';
    const roof = archetype === 'rooftop';
    const suite = archetype === 'suite';
    const base = top;
    top += h;
    const mid = base + (h - SLAB) / 2;
    const projection = podium || suite || roof || vent || dining ? 1.1 : 0.34;
    cores.add(level, SLATE, 0, mid, 0, w, h - SLAB, d);
    slabs.add(level, vent || dining ? BRONZE : podium || suite || roof ? STONE : 0x526566, 0, top - SLAB / 2, 0,
      w + 2 * projection, SLAB, d + 2 * projection);
    trim.add(level, vent ? BRONZE : SLATE, 0, top - SLAB - 0.14, 0, w + 0.45, 0.28, d + 0.45);

    if (dining) {
      trim.add(level, BRONZE, 0, base + 0.15, 0, w + 2, 0.3, d + 2);
    }
    for (let side = 0; side < 4; side++) {
      const angle = side * Math.PI / 2;
      const sin = Math.sin(angle);
      const cos = Math.cos(angle);
      const span = side % 2 ? d : w;
      const edge = (side % 2 ? w : d) / 2;
      const count = span === SHAFT.w ? GUEST_BAYS : Math.round(span / 3.8);
      const pitch = span / count;
      // Local X runs along each elevation, positive Z faces out.
      function part(batch: Batch, color: number | THREE.Color, x: number, y: number, z: number,
                    width: number, height: number, depth: number): void {
        batch.add(level, color, x * cos + (edge + z) * sin, y, (edge + z) * cos - x * sin,
          width, height, depth, angle);
      }
      if (vent) {
        for (let i = 0; i < 5; i++) {
          part(trim, 0x61717a, 0, base + 0.32 + i * 0.56, 0.17, span, 0.16, 0.38);
        }
        continue;
      }
      if (dining) part(lights, 0xffb35f, 0, top - SLAB - .11, .93, span + 1.86, .22, 1);
      if (roof) {
        for (let tier = 0; tier < 3; tier++) {
          const span = (side % 2 ? 14 : 22) - tier * (side % 2 ? 4 : 6);
          const inset = (side % 2 ? 22 : 14) / 2 - tier * (side % 2 ? 3 : 2);
          part(lights, 0xffc671, 0, top + tier * 2.4 + 2.27, inset + .42 - edge, span + .8, .19, 1);
        }
      }
      for (let i = 0; i < count; i++) {
        const x = (i + 0.5) * pitch - span / 2;
        const paneH = h - SLAB - 0.37;
        const y = base + paneH / 2 + 0.05;
        const tint = new THREE.Color(dining ? 0xffbc74 : 0x7fc3ce).multiplyScalar(0.58 + 0.47 * sample());
        part(glass, tint, x, y, 0.04, pitch - 0.08, paneH, 1);
        if (sample() < (podium || roof ? 0.92 : 0.47)) {
          const width = pitch * (0.38 + sample() * 0.49);
          part(lights, sample() < 0.45 ? 0xffbd72 : 0xffe2ac,
            x + (pitch - width) * (sample() - 0.5), y, 0.08, width, paneH * 0.89, 1);
        }
        if (dining) part(lights, 0xe88c44, x, y, 0.06, pitch - 0.15, paneH * 0.94, 1);
        part(trim, BRONZE, x, y, 0.14, 0.105, paneH, 0.18);
        if (i > 0) {
          const pier = podium || i === 1 || i === count - 1 || suite || Math.abs(i - count / 2) === 1;
          const rib = !podium && !suite && pier;
          part(trim, pier ? STONE : BRONZE, x - pitch / 2, base + h / 2, 0.32,
            rib ? 0.98 : pier ? 0.63 : 0.31, h, pier ? 1.22 : 0.59);
          if (rib) part(trim, BRONZE, x - pitch / 2, base + h / 2, 1, 0.26, h, 0.18);
        }
      }
      trim.add(level, STONE, span / 2 * cos + edge * sin, base + h / 2,
        edge * cos - span / 2 * sin, 1.48, h, 1.48);
      if (roof) {
        part(trim, BRONZE, 0, top + 0.53, 0, span + 0.24, 1.06, 0.24);
        part(trim, STONE, 0, top + 1.12, 0, span + 0.38, 0.16, 0.38);
      }
    }
    if (roof) {
      // Vertical discharge above the crown. Continue through the first
      // screened plant tier, then expose the stack with an open bronze rim.
      const { x, z, outletAboveRoof } = GREASE;
      const rise = outletAboveRoof - 2.4;
      trim.add(level, SLATE, x, top + 2.4 + rise / 2, z, .88, rise, .88);
      for (const side of [-1, 1]) {
        trim.add(level, BRONZE, x + side * .49, top + outletAboveRoof - .22, z, .1, .44, 1.08);
        trim.add(level, BRONZE, x, top + outletAboveRoof - .22, z + side * .49, .88, .44, .1);
      }
      // Stepped screen around the rooftop plant and lift overrun.
      for (let tier = 0; tier < 3; tier++) {
        const width = 22 - tier * 6;
        const depth = 14 - tier * 4;
        const y = top + tier * 2.4;
        trim.add(level, SLATE, 0, y + 1.2, 0, width, 2.4, depth);
        trim.add(level, BRONZE, 0, y + 2.25, 0, width + 0.8, 0.3, depth + 0.8);
        for (const sign of [-1, 1]) {
          for (let x = 1 - width / 2; x < width / 2; x += 2) {
            trim.add(level, STONE, x, y + 1.05, sign * depth / 2, 0.48, 2.1, 0.68);
          }
          for (let z = 1 - depth / 2; z < depth / 2; z += 2) {
            trim.add(level, STONE, sign * width / 2, y + 1.05, z, 0.68, 2.1, 0.48);
          }
        }
      }
    }
    if (level === 1) {
      // Ribbed canopy, lit soffit and paired bronze entry portals.
      for (let i = -8; i <= 8; i++) trim.add(level, SLATE, i, 4.95, d / 2 + 3, .12, .12, 6.72);
      lights.add(level, 0xffcc76, 0, 4.47, d / 2 + 6.27, 16.95, .2, 1);
      for (const x of [-2, 2]) {
        trim.add(level, SLATE, x, 1.96, d / 2 + .96, 3.6, 3.92, .22);
        for (const dx of [-1.74, 0, 1.74]) trim.add(level, BRONZE, x + dx, 1.96, d / 2 + 1.1, .14, 3.92, .21);
        for (const dx of [-.28, .28]) trim.add(level, STONE, x + dx, 1.43, d / 2 + 1.18, .09, 1.3, .16);
        trim.add(level, BRONZE, x, 3.98, d / 2 + 1.1, 3.66, .16, .24);
      }
      trim.add(level, SLATE, 0, 4.45, d / 2 + 3, 17, 0.55, 6.5);
      trim.add(level, BRONZE, 0, 4.8, d / 2 + 3, 17.5, 0.22, 6.9);
      for (const x of [-4, 4]) trim.add(level, BRONZE, x, 2, d / 2 + 0.8, 0.52, 4, 0.52);
      for (const x of [-7, 7]) trim.add(level, STONE, x, 2.1, d / 2 + 5.5, 0.48, 4.2, 0.48);
    }
    // Planted terrace at the change from podium to guest tower.
    const next = TOWER_FLOORS[level];
    if (podium && next && footprint(next).w < w) {
      for (const x of [-27.5, 27.5]) {
        trim.add(level, STONE, x, top + 0.37, 0, 3.6, 0.74, 41);
        trim.add(level, 0x455d44, x, top + 0.82, 0, 3.2, 0.3, 40.6);
        for (let z = -18; z <= 18; z += 4) {
          trim.add(level, 0x664b35, x, top + 1.6, z, 0.24, 1.6, 0.24);
          trees.add(level, sample() > 0.5 ? 0x699769 : 0x48755a, x, top + 3, z, 1.65, 1.6 + sample(), 1.65);
        }
      }
    }
  }

  const solid = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.09 });
  const facade = facadeGlassMaterial();
  const pane = new THREE.PlaneGeometry();
  const windows = lights.build('window-lights', windowLightMaterial(), pane);
  windows.visible = false;
  root.add(cores.build('floor-cores', solid), slabs.build('floor-slab-edges', solid),
    trim.build('architectural-trim', solid), glass.build('facade-bays', facade, pane),
    windows);

  const site = new Batch();
  site.add(0, 0xa49885, 0, -0.85, 0, 76, 0.8, 66);
  site.add(0, STONE, 0, -0.23, 0, 74, 0.46, 64);
  site.add(0, SLATE, 0, .032, 29, 11, .064, 6);
  for (const sign of [-1, 1]) {
    for (const offset of [4.8, 5.2]) site.add(0, BRONZE, sign * offset, .078, 29, .12, .034, 6);
    for (const x of [13, 22, 31]) {
      site.add(0, BRONZE, sign * x, 0.52, 28.5, 3.6, 1.04, 3.6);
      site.add(0, 0x42614b, sign * x, 1.23, 28.5, 3.25, 0.5, 3.25);
      site.add(0, 0x684737, sign * x, 2.2, 28.5, 0.38, 1.65, 0.38);
      for (let i = 0; i < 3; i++) {
        const a = i * 2.09 + x;
        trees.add(0, i ? 0x507859 : 0x6b8f54, sign * x + .76 * Math.sin(a),
          4.25 - i * .46, 28.5 + .76 * Math.cos(a), 1.35, 1.91, 1.35);
      }
    }
  }
  root.add(site.build('plinth', solid), trees.build('trees', solid, new THREE.IcosahedronGeometry(1, 1)));
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(152, 132), shadowMaterial());
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -1.26;
  root.add(shadow);

  const box = new THREE.Box3(new THREE.Vector3(-38, -1.25, -33), new THREE.Vector3(38, top + GREASE.outletAboveRoof, 33));
  return {
    root, heightM: top, boundsRadius: box.getBoundingSphere(new THREE.Sphere()).radius,
    bounds: { box, heightM: top, maxFootprint: PODIUM.w },
    setDusk(dusk) {
      windows.visible = dusk;
      facade.uniforms.dusk!.value = Number(dusk);
    },
  };
}
