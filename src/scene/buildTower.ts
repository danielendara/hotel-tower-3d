import * as THREE from 'three';
import { TOWER_FLOORS, type FloorSpec } from '../data/tower-manifest';
import {
  applyInstanceFacadeColors,
  archetypeTint,
  coreVolumeMaterial,
  crownMaterial,
  facadeGlassMaterial,
  groundMaterial,
  interiorGlowColor,
  mechanicalShellMaterial,
  plinthMaterial,
  slabEdgeMaterial,
} from './materials';
import type { TowerBounds } from './fitCamera';

const PODIUM_DEPTH = 16;
const PODIUM_WIDTH = 26;
const TOWER_DEPTH = 12;
const TOWER_WIDTH = 18;
const BAYS_X = 6;
const BAYS_Z = 4;
const GLASS_THICK = 0.1;
const SLAB_THICK = 0.2;

function podiumFloor(level: number): boolean {
  return level >= 1 && level <= 4;
}

function floorFootprint(level: number): { w: number; d: number } {
  return podiumFloor(level)
    ? { w: PODIUM_WIDTH, d: PODIUM_DEPTH }
    : { w: TOWER_WIDTH, d: TOWER_DEPTH };
}

function cumulativeBaseY(floorIndex: number): number {
  let y = 0;
  for (let i = 0; i < floorIndex; i += 1) {
    const f = TOWER_FLOORS[i];
    if (f) y += f.heightM;
  }
  return y;
}

interface WindowLights {
  mesh: THREE.InstancedMesh;
  colors: THREE.Color[];
}

/** Deterministic ~58% of windows are lit at dusk (no RNG: stable across builds). */
function windowIsLit(index: number): boolean {
  const h = Math.imul(index + 1, 2654435761) >>> 0;
  return (h >>> 7) % 100 < 58;
}

const WINDOW_WARM = [new THREE.Color(0xffd89a), new THREE.Color(0xffc56e), new THREE.Color(0xfff0cf)];

function placeGlassBay(
  dummy: THREE.Object3D,
  bayMesh: THREE.InstancedMesh,
  windows: WindowLights,
  bayColors: THREE.Color[],
  bayIndex: number,
  position: THREE.Vector3,
  scale: THREE.Vector3,
  rotationY: number,
  color: THREE.Color,
): number {
  dummy.position.copy(position);
  dummy.scale.copy(scale);
  dummy.rotation.set(0, rotationY, 0);
  dummy.updateMatrix();
  bayMesh.setMatrixAt(bayIndex, dummy.matrix);
  bayColors.push(color);

  // Dusk window light: a flat pane just proud of the glass, same instance index.
  const lit = windowIsLit(bayIndex);
  dummy.position.copy(position).add(new THREE.Vector3(Math.sin(rotationY), 0, Math.cos(rotationY)).multiplyScalar(0.07));
  dummy.scale.set(lit ? scale.x * 0.7 : 0.0001, lit ? scale.y * 0.55 : 0.0001, 1);
  dummy.updateMatrix();
  windows.mesh.setMatrixAt(bayIndex, dummy.matrix);
  windows.colors.push(WINDOW_WARM[bayIndex % WINDOW_WARM.length] ?? WINDOW_WARM[0]!);
  return bayIndex + 1;
}

export interface TowerBuildResult {
  root: THREE.Group;
  heightM: number;
  boundsRadius: number;
  bounds: TowerBounds;
}

export function buildTower(): TowerBuildResult {
  const root = new THREE.Group();
  root.name = 'tower';

  let totalHeight = 0;
  for (const f of TOWER_FLOORS) {
    totalHeight += f.heightM;
  }

  const coreMat = coreVolumeMaterial();
  const slabMat = slabEdgeMaterial();
  const glassMat = facadeGlassMaterial();

  const coreMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    coreMat,
    TOWER_FLOORS.length,
  );
  coreMesh.name = 'floor-cores';
  coreMesh.castShadow = true;
  coreMesh.receiveShadow = true;

  const slabMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    slabMat,
    TOWER_FLOORS.length,
  );
  slabMesh.name = 'floor-slab-edges';
  slabMesh.castShadow = true;

  const baysPerFloor = BAYS_X * 2 + BAYS_Z * 2;
  const bayMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    glassMat,
    TOWER_FLOORS.length * baysPerFloor,
  );
  bayMesh.name = 'facade-bays';

  const windowMesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false }),
    TOWER_FLOORS.length * baysPerFloor,
  );
  windowMesh.name = 'window-lights';
  windowMesh.visible = false; // day: not drawn at all
  const windows: WindowLights = { mesh: windowMesh, colors: [] };

  const bayColors: THREE.Color[] = [];
  const dummy = new THREE.Object3D();
  let bayIndex = 0;

  const glow = interiorGlowColor();

  TOWER_FLOORS.forEach((floor: FloorSpec, floorIndex: number) => {
    const { w, d } = floorFootprint(floor.level);
    const baseY = cumulativeBaseY(floorIndex);
    const isMech = floor.archetype === 'mechanical';
    const coreInset = isMech ? 0.94 : 1;
    const cw = w * coreInset;
    const cd = d * coreInset;
    const coreH = Math.max(0.35, floor.heightM - SLAB_THICK);

    const tint = archetypeTint(floor.archetype);
    if (isMech) tint.multiplyScalar(0.55);
    const coreColor = tint.clone().lerp(glow, 0.55);

    dummy.position.set(0, baseY + SLAB_THICK * 0.5 + coreH * 0.5, 0);
    dummy.scale.set(cw, coreH, cd);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    coreMesh.setMatrixAt(floorIndex, dummy.matrix);
    coreMesh.setColorAt(floorIndex, coreColor);

    const slabY = baseY + floor.heightM - SLAB_THICK * 0.5;
    dummy.position.set(0, slabY, 0);
    dummy.scale.set(w * 1.02, SLAB_THICK, d * 1.02);
    dummy.updateMatrix();
    slabMesh.setMatrixAt(floorIndex, dummy.matrix);
    slabMesh.setColorAt(floorIndex, new THREE.Color(0xe8ecf0));

    const bayH = Math.max(0.45, floor.heightM - SLAB_THICK - 0.12);
    const yBay = baseY + SLAB_THICK + bayH * 0.5;
    const bayDepth = GLASS_THICK;
    const emit = glow.clone().lerp(tint, 0.3);
    if (isMech) emit.multiplyScalar(0.25);

    const cellW = w / BAYS_X;
    const cellD = d / BAYS_Z;

    for (let ix = 0; ix < BAYS_X; ix += 1) {
      const x = -w / 2 + cellW * (ix + 0.5);
      bayIndex = placeGlassBay(
        dummy,
        bayMesh,
        windows,
        bayColors,
        bayIndex,
        new THREE.Vector3(x, yBay, d / 2 + bayDepth / 2),
        new THREE.Vector3(cellW * 0.92, bayH, bayDepth),
        0,
        emit,
      );
      bayIndex = placeGlassBay(
        dummy,
        bayMesh,
        windows,
        bayColors,
        bayIndex,
        new THREE.Vector3(x, yBay, -d / 2 - bayDepth / 2),
        new THREE.Vector3(cellW * 0.92, bayH, bayDepth),
        Math.PI,
        emit.clone(),
      );
    }

    for (let iz = 0; iz < BAYS_Z; iz += 1) {
      const z = -d / 2 + cellD * (iz + 0.5);
      bayIndex = placeGlassBay(
        dummy,
        bayMesh,
        windows,
        bayColors,
        bayIndex,
        new THREE.Vector3(w / 2 + bayDepth / 2, yBay, z),
        new THREE.Vector3(cellD * 0.92, bayH, bayDepth),
        Math.PI / 2,
        emit.clone(),
      );
      bayIndex = placeGlassBay(
        dummy,
        bayMesh,
        windows,
        bayColors,
        bayIndex,
        new THREE.Vector3(-w / 2 - bayDepth / 2, yBay, z),
        new THREE.Vector3(cellD * 0.92, bayH, bayDepth),
        -Math.PI / 2,
        emit.clone(),
      );
    }
  });

  coreMesh.instanceMatrix.needsUpdate = true;
  if (coreMesh.instanceColor) coreMesh.instanceColor.needsUpdate = true;
  slabMesh.instanceMatrix.needsUpdate = true;
  if (slabMesh.instanceColor) slabMesh.instanceColor.needsUpdate = true;
  bayMesh.instanceMatrix.needsUpdate = true;
  applyInstanceFacadeColors(bayMesh, bayColors);
  windowMesh.instanceMatrix.needsUpdate = true;
  applyInstanceFacadeColors(windowMesh, windows.colors);

  root.add(coreMesh);
  root.add(slabMesh);
  root.add(bayMesh);
  root.add(windowMesh);

  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(PODIUM_WIDTH * 1.18, 0.55, PODIUM_DEPTH * 1.18),
    plinthMaterial(),
  );
  plinth.position.set(0, 0.275, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  root.add(plinth);

  const mechMat = mechanicalShellMaterial();
  for (const level of [6, 39]) {
    const idx = TOWER_FLOORS.findIndex((f) => f.level === level);
    const floor = TOWER_FLOORS[idx];
    if (!floor || idx < 0) continue;
    const { w, d } = floorFootprint(floor.level);
    const baseY = cumulativeBaseY(idx);
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.98, floor.heightM * 0.22, d * 0.98),
      mechMat,
    );
    band.name = `mech-band-L${level}`;
    band.position.set(0, baseY + floor.heightM * 0.5, 0);
    root.add(band);
  }

  // Crown + parapet lip grouped so the explode rig can ride them with the roof band.
  const crownGroup = new THREE.Group();
  crownGroup.name = 'crown';
  root.add(crownGroup);

  const crownH = 1.35;
  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(TOWER_WIDTH * 1.1, crownH, TOWER_DEPTH * 1.1),
    crownMaterial(),
  );
  crown.position.set(0, totalHeight + crownH * 0.5, 0);
  crown.castShadow = true;
  crownGroup.add(crown);

  const lipH = 0.5;
  const lipY = totalHeight + crownH + lipH * 0.5;
  const lipMat = crownMaterial();
  const addLip = (w: number, h: number, d: number, x: number, y: number, z: number): void => {
    const lip = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), lipMat);
    lip.position.set(x, y, z);
    crownGroup.add(lip);
  };
  addLip(TOWER_WIDTH * 1.12, lipH, TOWER_DEPTH * 0.14, 0, lipY, TOWER_DEPTH * 0.53);
  addLip(TOWER_WIDTH * 1.12, lipH, TOWER_DEPTH * 0.14, 0, lipY, -TOWER_DEPTH * 0.53);
  addLip(TOWER_WIDTH * 0.14, lipH, TOWER_DEPTH * 1.12, TOWER_WIDTH * 0.53, lipY, 0);
  addLip(TOWER_WIDTH * 0.14, lipH, TOWER_DEPTH * 1.12, -TOWER_WIDTH * 0.53, lipY, 0);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), groundMaterial());
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  root.add(ground);

  const box = new THREE.Box3(
    new THREE.Vector3(-PODIUM_WIDTH * 0.65, 0, -PODIUM_DEPTH * 0.65),
    new THREE.Vector3(PODIUM_WIDTH * 0.65, totalHeight + 2.2, PODIUM_DEPTH * 0.65),
  );
  const bounds: TowerBounds = {
    box,
    heightM: totalHeight,
    maxFootprint: PODIUM_WIDTH,
  };

  const boundsRadius = Math.max(PODIUM_WIDTH, totalHeight) * 0.85;
  return { root, heightM: totalHeight, boundsRadius, bounds };
}