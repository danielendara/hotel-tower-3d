// tower-scene.ts — Phase 1 massing + Phase 2 band explode, core column,
// single-floor slide-out cutaway shell. Vanilla Three.js (no framework).
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BAND_ORDER, BANDS, FLOORS, floorByLevel } from './tower-manifest';

export interface SceneStats {
  calls: number;
  triangles: number;
  renderer: string;
}

const FOOTPRINT = 26;
const GLASS_INSET = 24.4;
const CORE_SIZE = 7;
const SCALE = 1; // 1 unit = 1 m
const BAND_GAP = 7; // extra metres of separation per band step at explodeT=1
const SLIDE_X = 24; // sideways slide-out distance for the isolated floor

function bandIndexOf(level: number): number {
  const band = floorByLevel(level)?.band;
  const idx = BAND_ORDER.indexOf(band ?? 'podium');
  return idx < 0 ? 0 : idx;
}

export class TowerScene {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  readonly root = new THREE.Group();

  private slabs!: THREE.InstancedMesh;
  private glass!: THREE.InstancedMesh;
  private core!: THREE.Mesh;
  private cutaway = new THREE.Group();
  private cutawayParts!: THREE.InstancedMesh;
  private cutawayFloor = -1;

  private floorBaseY: number[] = [];
  private floorTopY = 0;
  private lastExplodeT = -1;
  private lastSelected: number | null = null;
  private dummy = new THREE.Object3D();
  private raycaster = new THREE.Raycaster();
  renderCount = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene.background = new THREE.Color('#0d1622');
    this.scene.fog = new THREE.Fog('#0d1622', 320, 640);

    this.camera = new THREE.PerspectiveCamera(45, 1, 0.5, 2000);

    const hemi = new THREE.HemisphereLight('#cfe4ff', '#3a2f22', 0.95);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight('#fff2df', 1.6);
    sun.position.set(90, 160, 70);
    this.scene.add(sun);
    const fill = new THREE.DirectionalLight('#9db8ff', 0.45);
    fill.position.set(-80, 60, -90);
    this.scene.add(fill);

    const ground = new THREE.Mesh(
      new THREE.CircleGeometry(150, 48),
      new THREE.MeshStandardMaterial({ color: '#18222f', roughness: 1 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.2;
    this.scene.add(ground);

    this.scene.add(this.root);
    this.root.add(this.cutaway);
    this.buildCutawayPool();
    this.buildTower();

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 40;
    this.controls.maxDistance = 420;
    this.controls.maxPolarAngle = Math.PI * 0.495;
    this.frameTower(false);
  }

  // -- construction ---------------------------------------------------------

  private buildTower(): void {
    // Cumulative Y per floor from the locked manifest heights.
    let y = 0;
    this.floorBaseY = FLOORS.map((f) => {
      const base = y;
      y += f.heightM * SCALE;
      return base;
    });
    this.floorTopY = y;

    const slabGeo = new THREE.BoxGeometry(FOOTPRINT, 0.5, FOOTPRINT);
    const slabMat = new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.05 });
    this.slabs = new THREE.InstancedMesh(slabGeo, slabMat, 50);
    const tint = new THREE.Color();
    FLOORS.forEach((f, i) => {
      const band = BANDS.find((b) => b.id === f.band);
      tint.set(band?.tint ?? '#ffffff');
      this.slabs.setColorAt(i, tint);
    });
    this.slabs.instanceColor!.needsUpdate = true;
    this.root.add(this.slabs);

    const glassGeo = new THREE.BoxGeometry(GLASS_INSET, 1, GLASS_INSET);
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#7fa8c9',
      emissive: '#ffca7a',
      emissiveIntensity: 0.28,
      roughness: 0.25,
      metalness: 0.55,
      transparent: true,
      opacity: 0.92,
    });
    this.glass = new THREE.InstancedMesh(glassGeo, glassMat, 50);
    const glassTint = new THREE.Color();
    FLOORS.forEach((f, i) => {
      const band = BANDS.find((b) => b.id === f.band);
      glassTint.set(band?.tint ?? '#ffffff').lerp(new THREE.Color('#ffffff'), 0.25);
      this.glass.setColorAt(i, glassTint);
    });
    this.glass.instanceColor!.needsUpdate = true;
    this.root.add(this.glass);

    // Podium base block (levels 1-2 massing anchor).
    const podiumH = (7.2 + 4.2) * SCALE;
    const podium = new THREE.Mesh(
      new THREE.BoxGeometry(FOOTPRINT + 6, podiumH, FOOTPRINT + 6),
      new THREE.MeshStandardMaterial({ color: '#c99a4b', roughness: 0.8 }),
    );
    podium.position.y = podiumH / 2;
    podium.name = 'podium';
    this.root.add(podium);

    // Central core column: full-height shaft revealed as bands separate.
    const coreMat = new THREE.MeshStandardMaterial({
      color: '#e8e2d4',
      roughness: 0.7,
      emissive: '#ffd9a0',
      emissiveIntensity: 0.12,
    });
    this.core = new THREE.Mesh(new THREE.BoxGeometry(CORE_SIZE, this.floorTopY, CORE_SIZE), coreMat);
    this.core.position.y = this.floorTopY / 2;
    this.core.name = 'core';
    this.root.add(this.core);

    // Crown / parapet + mast.
    const crown = new THREE.Mesh(
      new THREE.BoxGeometry(FOOTPRINT * 0.55, 3, FOOTPRINT * 0.55),
      new THREE.MeshStandardMaterial({ color: '#f2e394', roughness: 0.6 }),
    );
    crown.position.y = this.floorTopY + 1.5;
    this.root.add(crown);
    const mast = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.5, 12, 8),
      new THREE.MeshStandardMaterial({ color: '#cccccc', roughness: 0.4, metalness: 0.7 }),
    );
    mast.position.y = this.floorTopY + 9;
    this.root.add(mast);

    this.layout(0, null);
  }

  /** One reusable InstancedMesh pool for cutaway parts (1 draw call). */
  private buildCutawayPool(): void {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.05 });
    this.cutawayParts = new THREE.InstancedMesh(geo, mat, 96);
    this.cutawayParts.count = 0;
    this.cutawayParts.frustumCulled = false;
    this.cutaway.add(this.cutawayParts);
    this.cutaway.visible = false;
  }

  // -- layout ---------------------------------------------------------------

  /** Recompute instance matrices. Called ONLY when explodeT/selectedFloor changes. */
  layout(explodeT: number, selectedFloor: number | null): void {
    this.lastExplodeT = explodeT;
    this.lastSelected = selectedFloor;
    for (let i = 0; i < 50; i += 1) {
      const level = i + 1;
      const base = this.floorBaseY[i] ?? 0;
      const spec = FLOORS[i];
      const h = spec?.heightM ?? 3.3;
      const gap = bandIndexOf(level) * BAND_GAP * explodeT;
      const cy = base + h / 2 + gap;
      const hidden = selectedFloor === level;
      this.dummy.position.set(0, cy, 0);
      this.dummy.scale.set(1, 1, 1);
      if (hidden) this.dummy.scale.set(0.0001, 0.0001, 0.0001);
      this.dummy.updateMatrix();
      this.slabs.setMatrixAt(i, this.dummy.matrix);

      const glassH = Math.max(0.6, h - 0.9);
      this.dummy.scale.set(1, hidden ? 0.0001 : glassH, 1);
      this.dummy.updateMatrix();
      this.glass.setMatrixAt(i, this.dummy.matrix);
    }
    this.slabs.instanceMatrix.needsUpdate = true;
    this.glass.instanceMatrix.needsUpdate = true;
    this.syncCutaway(selectedFloor);
  }

  needsLayout(explodeT: number, selectedFloor: number | null): boolean {
    return explodeT !== this.lastExplodeT || selectedFloor !== this.lastSelected;
  }

  /** Vertical centre of a band (world units) for DOM label projection. */
  bandCenterY(bandId: string, explodeT: number): number {
    const band = BANDS.find((b) => b.id === bandId);
    const levels = band?.levels ?? [1];
    const first = levels[0] ?? 1;
    const last = levels[levels.length - 1] ?? 1;
    const y0 = this.floorBaseY[first - 1] ?? 0;
    const spec = FLOORS[last - 1];
    const y1 = (this.floorBaseY[last - 1] ?? 0) + (spec?.heightM ?? 3);
    const gap = (BAND_ORDER.indexOf(bandId as never) >= 0 ? BAND_ORDER.indexOf(bandId as never) : 0) * BAND_GAP * explodeT;
    return (y0 + y1) / 2 + gap;
  }

  floorCenterY(level: number, explodeT: number): number {
    const base = this.floorBaseY[level - 1] ?? 0;
    const h = FLOORS[level - 1]?.heightM ?? 3.3;
    return base + h / 2 + bandIndexOf(level) * BAND_GAP * explodeT;
  }

  // -- cutaway ----------------------------------------------------------------

  private syncCutaway(selectedFloor: number | null): void {
    if (selectedFloor === null) {
      this.cutaway.visible = false;
      this.cutawayParts.count = 0;
      this.cutawayParts.instanceMatrix.needsUpdate = true;
      this.cutawayFloor = -1;
      return;
    }
    this.cutaway.visible = true;
    this.cutawayFloor = selectedFloor;
    this.buildCutawayShell(selectedFloor);
  }

  /** Procedural architectural cutaway shell for exactly one floor at a time. */
  private buildCutawayShell(level: number): void {
    const spec = floorByLevel(level);
    if (!spec) return;
    const W = FOOTPRINT + 2;
    const D = FOOTPRINT + 2;
    const H = spec.heightM;
    const parts: { x: number; y: number; z: number; sx: number; sy: number; sz: number; color: string }[] = [];

    // Floor plate with a core cutout impression (two slabs flanking the core).
    const plateT = 0.45;
    const sideW = (W - CORE_SIZE) / 2;
    parts.push({ x: -(CORE_SIZE / 2 + sideW / 2), y: 0, z: 0, sx: sideW, sy: plateT, sz: D, color: '#d8d2c2' });
    parts.push({ x: CORE_SIZE / 2 + sideW / 2, y: 0, z: 0, sx: sideW, sy: plateT, sz: D, color: '#d8d2c2' });
    parts.push({ x: 0, y: 0, z: CORE_SIZE / 2 + (D - CORE_SIZE) / 4, sx: CORE_SIZE, sy: plateT, sz: (D - CORE_SIZE) / 2, color: '#d8d2c2' });
    parts.push({ x: 0, y: 0, z: -(CORE_SIZE / 2 + (D - CORE_SIZE) / 4), sx: CORE_SIZE, sy: plateT, sz: (D - CORE_SIZE) / 2, color: '#d8d2c2' });

    // Cutaway outer-wall framing: posts + head/sill rails on 3 sides, open on +X (cut face).
    const postC = '#8a6f4d';
    for (const z of [-D / 2, 0, D / 2]) {
      for (const x of [-W / 2, W / 2]) {
        parts.push({ x, y: H / 2, z, sx: 0.5, sy: H, sz: 0.5, color: postC });
      }
    }
    for (const zSide of [-D / 2, D / 2]) {
      parts.push({ x: 0, y: H - 0.3, z: zSide, sx: W, sy: 0.6, sz: 0.5, color: postC });
      parts.push({ x: 0, y: 0.9, z: zSide, sx: W, sy: 0.5, sz: 0.4, color: '#a8895f' });
    }
    parts.push({ x: -W / 2, y: H - 0.3, z: 0, sx: 0.5, sy: 0.6, sz: D, color: postC });

    // Core block (cut open on the slide-out side).
    parts.push({ x: -1.2, y: H / 2, z: 0, sx: CORE_SIZE - 2.4, sy: H, sz: CORE_SIZE, color: '#efe9da' });
    parts.push({ x: 0, y: H / 2, z: -CORE_SIZE / 2 + 0.3, sx: CORE_SIZE, sy: H, sz: 0.6, color: '#e2dac6' });
    parts.push({ x: 0, y: H / 2, z: CORE_SIZE / 2 - 0.3, sx: CORE_SIZE, sy: H, sz: 0.6, color: '#e2dac6' });

    // Simplified partition / corridor layout per archetype family.
    const wall = '#f4efe2';
    const accent = '#c98f3d';
    const roomDividers = (count: number, alongX: boolean) => {
      for (let i = 0; i < count; i += 1) {
        const t = -D / 2 + ((i + 1) * D) / (count + 1);
        if (alongX) parts.push({ x: t, y: H / 2, z: D / 4, sx: 0.3, sy: H - 0.6, sz: D / 2 - CORE_SIZE / 2, color: wall });
        else parts.push({ x: W / 4, y: H / 2, z: t, sx: W / 2 - CORE_SIZE / 2, sy: H - 0.6, sz: 0.3, color: wall });
      }
    };
    switch (spec.archetype) {
      case 'standardGuest':
        // Double-loaded corridor: two corridor walls + room dividers both sides.
        parts.push({ x: 0, y: 1.4, z: -2.2, sx: W - 4, sy: 2.2, sz: 0.3, color: accent });
        parts.push({ x: 0, y: 1.4, z: 2.2, sx: W - 4, sy: 2.2, sz: 0.3, color: accent });
        roomDividers(5, true);
        break;
      case 'club':
        parts.push({ x: 0, y: 1.4, z: -2.2, sx: W - 4, sy: 2.2, sz: 0.3, color: accent });
        roomDividers(3, true);
        // Club lounge block on the open side.
        parts.push({ x: W / 2 - 4, y: 0.9, z: 3.5, sx: 5, sy: 1.1, sz: 4, color: '#b79ce0' });
        break;
      case 'suite':
        roomDividers(2, false);
        parts.push({ x: -W / 4, y: 0.8, z: 0, sx: 4, sy: 1, sz: 6, color: '#f0a6c0' });
        parts.push({ x: W / 4, y: 0.8, z: -D / 4, sx: 4, sy: 1, sz: 4, color: '#f0d0dc' });
        break;
      case 'lobby':
        // Open hall: feature stair block + reception desks.
        parts.push({ x: -6, y: 1, z: 0, sx: 5, sy: 2, sz: 8, color: '#d9a441' });
        parts.push({ x: 4, y: 0.7, z: -3, sx: 6, sy: 1.4, sz: 1.2, color: accent });
        break;
      case 'meeting':
        parts.push({ x: 0, y: 1.5, z: 0, sx: 0.4, sy: 3, sz: D - 6, color: wall });
        parts.push({ x: -5, y: 0.6, z: 4, sx: 6, sy: 1.2, sz: 3, color: '#7fb3d5' });
        break;
      case 'amenity':
        // Pool basin impression + deck blocks.
        parts.push({ x: -4, y: 0.5, z: 0, sx: 10, sy: 0.8, sz: 8, color: '#5fd0c5' });
        parts.push({ x: 6, y: 0.7, z: 4, sx: 4, sy: 1.4, sz: 3, color: wall });
        break;
      case 'mechanical':
        for (let i = 0; i < 4; i += 1) {
          parts.push({ x: -8 + i * 5, y: 1, z: 0, sx: 3, sy: 2, sz: 4, color: '#9aa3ab' });
        }
        break;
      case 'rooftop':
        // Parapet ring + bar block.
        parts.push({ x: 0, y: 1, z: -D / 2 + 0.5, sx: W, sy: 1.6, sz: 0.6, color: wall });
        parts.push({ x: 5, y: 0.8, z: 2, sx: 6, sy: 1.6, sz: 2, color: accent });
        break;
    }

    const color = new THREE.Color();
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const pos = new THREE.Vector3();
    const scl = new THREE.Vector3();
    const n = Math.min(parts.length, 96);
    for (let i = 0; i < n; i += 1) {
      const p = parts[i];
      if (!p) continue;
      pos.set(p.x, p.y + plateT / 2, p.z);
      scl.set(p.sx, p.sy, p.sz);
      m.compose(pos, q, scl);
      this.cutawayParts.setMatrixAt(i, m);
      this.cutawayParts.setColorAt(i, color.set(p.color));
    }
    this.cutawayParts.count = n;
    this.cutawayParts.instanceMatrix.needsUpdate = true;
    if (this.cutawayParts.instanceColor) this.cutawayParts.instanceColor.needsUpdate = true;

    // Park at the tower, then the app eases slideOffset 0 -> 1.
    const cy = this.floorCenterY(level, this.lastExplodeT < 0 ? 1 : this.lastExplodeT);
    this.cutaway.position.set(0, cy - H / 2 - plateT / 2, 0);
    this.cutaway.updateMatrixWorld(true);
  }

  /** Position the cutaway for the current tween progress (0 = in tower, 1 = out). */
  setSlide(progress: number, explodeT: number): void {
    if (this.cutawayFloor < 1) return;
    const spec = floorByLevel(this.cutawayFloor);
    const H = spec?.heightM ?? 3.3;
    const cy = this.floorCenterY(this.cutawayFloor, explodeT);
    this.cutaway.position.set(SLIDE_X * progress, cy - H / 2 - 0.225, 0);
  }

  // -- camera / picking ------------------------------------------------------

  frameTower(reset: boolean): void {
    const mid = this.floorTopY / 2;
    this.controls.target.set(0, mid, 0);
    const dist = this.floorTopY * 1.55 + 60;
    this.camera.position.set(dist * 0.62, mid + this.floorTopY * 0.32, dist * 0.78);
    this.camera.lookAt(this.controls.target);
    if (reset) this.controls.update();
  }

  applyDprCap(): void {
    const coarse =
      typeof window !== 'undefined' &&
      (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768);
    const cap = coarse ? 1.5 : 2;
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap));
  }

  resize(width: number, height: number): void {
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  /** Dolly the camera toward/away from the target, clamped to control bounds. */
  dolly(factor: number): void {
    const offset = this.camera.position.clone().sub(this.controls.target);
    const len = THREE.MathUtils.clamp(
      offset.length() * factor,
      this.controls.minDistance,
      this.controls.maxDistance,
    );
    offset.setLength(len);
    this.camera.position.copy(this.controls.target).add(offset);
    this.camera.lookAt(this.controls.target);
  }

  /** Raycast click → floor level, or null. */
  pickFloor(clientX: number, clientY: number): number | null {
    const rect = this.canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * 2 - 1;
    const y = -((clientY - rect.top) / rect.height) * 2 + 1;
    this.raycaster.setFromCamera(new THREE.Vector2(x, y), this.camera);
    const hits = this.raycaster.intersectObjects([this.slabs, this.glass], false);
    const first = hits[0];
    const id = first?.instanceId;
    if (first && id !== undefined) return id + 1;
    return null;
  }

  projectToScreen(world: THREE.Vector3, width: number, height: number): { x: number; y: number; behind: boolean } {
    const v = world.clone().project(this.camera);
    return { x: (v.x * 0.5 + 0.5) * width, y: (-v.y * 0.5 + 0.5) * height, behind: v.z > 1 };
  }

  bandAnchor(bandId: string, explodeT: number): THREE.Vector3 {
    return new THREE.Vector3(FOOTPRINT / 2 + 3, this.bandCenterY(bandId, explodeT), 0);
  }

  render(): SceneStats {
    this.renderer.render(this.scene, this.camera);
    this.renderCount += 1;
    const info = this.renderer.info.render;
    return {
      calls: info.calls,
      triangles: info.triangles,
      renderer: this.debugRendererString(),
    };
  }

  private debugRendererString(): string {
    const gl = this.renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const s = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      if (typeof s === 'string') return s;
    }
    return 'webgl2 (masked)';
  }

  get towerHeight(): number {
    return this.floorTopY;
  }
}

export function isCoarsePointer(): boolean {
  return (
    typeof window !== 'undefined' &&
    (window.matchMedia('(pointer: coarse)').matches || window.innerWidth < 768)
  );
}
