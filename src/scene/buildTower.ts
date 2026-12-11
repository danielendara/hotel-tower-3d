import * as THREE from 'three';
import { TOWER_FLOORS, type FloorSpec } from '../data/tower-manifest';
import {
  applyInstanceFacadeColors,
  archetypeTint,
  crownMaterial,
  facadeGlassMaterial,
  groundMaterial,
  interiorGlowColor,
  mechanicalShellMaterial,
  slabEdgeMaterial,
} from './materials';

const PODIUM_DEPTH = 16;
const PODIUM_WIDTH = 26;
const TOWER_DEPTH = 12;
const TOWER_WIDTH = 18;
const BAYS_X = 6;
const BAYS_Z = 4;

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

export interface TowerBuildResult {
  root: THREE.Group;
  heightM: number;
  boundsRadius: number;
}

export function buildTower(): TowerBuildResult {
  const root = new THREE.Group();
  root.name = 'tower';

  let totalHeight = 0;
  for (const f of TOWER_FLOORS) {
    totalHeight += f.heightM;
  }

  const slabMat = slabEdgeMaterial();
  const glassMat = facadeGlassMaterial();
  const glow = interiorGlowColor();

  const slabGeo = new THREE.BoxGeometry(1, 0.35, 1);
  const slabMesh = new THREE.InstancedMesh(slabGeo, slabMat, TOWER_FLOORS.length);
  slabMesh.name = 'floor-slabs';
  slabMesh.castShadow = true;
  slabMesh.receiveShadow = true;

  const bayGeo = new THREE.BoxGeometry(0.85, 1, 0.12);
  const baysPerFloor = BAYS_X * 2 + BAYS_Z * 2;
  const totalBays = TOWER_FLOORS.length * baysPerFloor;
  const bayMesh = new THREE.InstancedMesh(bayGeo, glassMat, totalBays);
  bayMesh.name = 'facade-bays';
  bayMesh.castShadow = false;
  bayMesh.receiveShadow = false;

  const bayColors: THREE.Color[] = [];
  const dummy = new THREE.Object3D();
  let bayIndex = 0;

  TOWER_FLOORS.forEach((floor: FloorSpec, floorIndex: number) => {
    const { w, d } = floorFootprint(floor.level);
    const baseY = cumulativeBaseY(floorIndex);
    const centerY = baseY + floor.heightM * 0.5;
    const isMech = floor.archetype === 'mechanical';

    dummy.position.set(0, centerY, 0);
    dummy.scale.set(w, floor.heightM * (isMech ? 0.92 : 0.98), d);
    dummy.updateMatrix();
    slabMesh.setMatrixAt(floorIndex, dummy.matrix);

    const tint = archetypeTint(floor.archetype);
    if (isMech) tint.multiplyScalar(0.75);
    slabMesh.setColorAt(floorIndex, tint);

    const bayH = Math.max(0.8, floor.heightM * 0.65);
    const yBay = baseY + floor.heightM * 0.45;
    const inset = 0.15;

    const emit = glow.clone().lerp(tint, 0.35);
    if (isMech) emit.multiplyScalar(0.35);

    for (let ix = 0; ix < BAYS_X; ix += 1) {
      const t = (ix + 0.5) / BAYS_X;
      const x = -w / 2 + inset + t * (w - inset * 2);
      dummy.position.set(x, yBay, d / 2 - 0.06);
      dummy.scale.set((w / BAYS_X) * 0.75, bayH, 1);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      bayMesh.setMatrixAt(bayIndex, dummy.matrix);
      bayColors.push(emit);
      bayIndex += 1;

      dummy.position.set(x, yBay, -d / 2 + 0.06);
      dummy.rotation.set(0, Math.PI, 0);
      dummy.updateMatrix();
      bayMesh.setMatrixAt(bayIndex, dummy.matrix);
      bayColors.push(emit.clone());
      bayIndex += 1;
    }

    for (let iz = 0; iz < BAYS_Z; iz += 1) {
      const t = (iz + 0.5) / BAYS_Z;
      const z = -d / 2 + inset + t * (d - inset * 2);
      dummy.position.set(w / 2 - 0.06, yBay, z);
      dummy.rotation.set(0, Math.PI / 2, 0);
      dummy.scale.set((d / BAYS_Z) * 0.75, bayH, 1);
      dummy.updateMatrix();
      bayMesh.setMatrixAt(bayIndex, dummy.matrix);
      bayColors.push(emit.clone());
      bayIndex += 1;

      dummy.position.set(-w / 2 + 0.06, yBay, z);
      dummy.rotation.set(0, -Math.PI / 2, 0);
      dummy.updateMatrix();
      bayMesh.setMatrixAt(bayIndex, dummy.matrix);
      bayColors.push(emit.clone());
      bayIndex += 1;
    }
  });

  slabMesh.instanceMatrix.needsUpdate = true;
  if (slabMesh.instanceColor) slabMesh.instanceColor.needsUpdate = true;
  bayMesh.instanceMatrix.needsUpdate = true;
  applyInstanceFacadeColors(bayMesh, bayColors);

  root.add(slabMesh);
  root.add(bayMesh);

  const mechMat = mechanicalShellMaterial();
  for (const level of [6, 39]) {
    const idx = TOWER_FLOORS.findIndex((f) => f.level === level);
    const floor = TOWER_FLOORS[idx];
    if (!floor || idx < 0) continue;
    const { w, d } = floorFootprint(floor.level);
    const baseY = cumulativeBaseY(idx);
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(w * 1.02, floor.heightM * 0.15, d * 1.02),
      mechMat,
    );
    band.position.set(0, baseY + floor.heightM * 0.08, 0);
    root.add(band);
  }

  const crown = new THREE.Mesh(
    new THREE.BoxGeometry(TOWER_WIDTH * 1.08, 1.2, TOWER_DEPTH * 1.08),
    crownMaterial(),
  );
  crown.position.set(0, totalHeight + 0.5, 0);
  root.add(crown);

  const parapetGeo = new THREE.BoxGeometry(0.25, 0.8, 0.25);
  const parapetCount = 24;
  const parapet = new THREE.InstancedMesh(parapetGeo, crownMaterial(), parapetCount);
  const pw = TOWER_WIDTH * 1.05;
  const pd = TOWER_DEPTH * 1.05;
  for (let i = 0; i < parapetCount; i += 1) {
    const side = Math.floor(i / 6);
    const t = (i % 6) / 6;
    let x = 0;
    let z = 0;
    if (side === 0) {
      x = -pw / 2 + t * pw;
      z = pd / 2;
    } else if (side === 1) {
      x = pw / 2;
      z = pd / 2 - t * pd;
    } else if (side === 2) {
      x = pw / 2 - t * pw;
      z = -pd / 2;
    } else {
      x = -pw / 2;
      z = -pd / 2 + t * pd;
    }
    dummy.position.set(x, totalHeight + 1.1, z);
    dummy.scale.set(1, 1, 1);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    parapet.setMatrixAt(i, dummy.matrix);
  }
  parapet.instanceMatrix.needsUpdate = true;
  root.add(parapet);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), groundMaterial());
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0;
  ground.receiveShadow = true;
  root.add(ground);

  const boundsRadius = Math.max(PODIUM_WIDTH, totalHeight) * 0.85;
  return { root, heightM: totalHeight, boundsRadius };
}