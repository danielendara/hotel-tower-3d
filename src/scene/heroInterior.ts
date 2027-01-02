// heroInterior.ts — Phase 3 procedural hero interiors.
// Built only for the selected hero floor: every partition and furniture block
// is merged into ONE BufferGeometry (one draw call). Hiding disposes the
// geometry, so nothing is retained for floors that are not on screen.
import * as THREE from 'three';
import { heroInteriorForLevel, type BoxPart, type HeroInteriorSpec } from '../data/hero-interiors';

/** Plate thickness used by the cutaway shell: interiors sit on its top face. */
export const PLATE_TOP_Y = 0.45;

type Vec3 = readonly [number, number, number];

/** Face normal plus tangents t1 x t2 = normal, so (0,1,2)(0,2,3) winds CCW outward. */
const FACES: ReadonlyArray<{ n: Vec3; t1: Vec3; t2: Vec3 }> = [
  { n: [1, 0, 0], t1: [0, 1, 0], t2: [0, 0, 1] },
  { n: [-1, 0, 0], t1: [0, 0, 1], t2: [0, 1, 0] },
  { n: [0, 1, 0], t1: [0, 0, 1], t2: [1, 0, 0] },
  { n: [0, -1, 0], t1: [1, 0, 0], t2: [0, 0, 1] },
  { n: [0, 0, 1], t1: [1, 0, 0], t2: [0, 1, 0] },
  { n: [0, 0, -1], t1: [0, 1, 0], t2: [1, 0, 0] },
];

const CORNERS: ReadonlyArray<readonly [number, number]> = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

/** Merge axis-aligned boxes into a single indexed, vertex-coloured geometry. */
export function mergeBoxes(parts: readonly BoxPart[]): THREE.BufferGeometry {
  const n = parts.length;
  const position = new Float32Array(n * 24 * 3);
  const normal = new Float32Array(n * 24 * 3);
  const color = new Float32Array(n * 24 * 3);
  const index = new Uint32Array(n * 36);
  const c = new THREE.Color();
  let v = 0;
  let i = 0;
  for (const p of parts) {
    c.set(p.color);
    const centre: Vec3 = [p.x, p.y, p.z];
    const half: Vec3 = [p.sx / 2, p.sy / 2, p.sz / 2];
    for (const { n: fn, t1, t2 } of FACES) {
      const base = v;
      for (const [a, b] of CORNERS) {
        for (let axis = 0; axis < 3; axis += 1) {
          position[v * 3 + axis] =
            centre[axis]! + (fn[axis]! + a * t1[axis]! + b * t2[axis]!) * half[axis]!;
          normal[v * 3 + axis] = fn[axis]!;
        }
        color[v * 3] = c.r;
        color[v * 3 + 1] = c.g;
        color[v * 3 + 2] = c.b;
        v += 1;
      }
      for (const q of [0, 1, 2, 0, 2, 3]) index[i++] = base + q;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeBoundingSphere();
  return geo;
}

export interface HeroLabelAnchor {
  id: string;
  text: string;
  world: THREE.Vector3;
}

const interiorGains = new WeakMap<THREE.Material, THREE.Vector3>();

/**
 * Compensate for the cool dusk sky inside the lit hotel without adding a light per room.
 * The gain scales reflected diffuse light only: albedo above 1 would blow out the specular term.
 */
export function setInteriorLight(material: THREE.MeshStandardMaterial, dusk: boolean) {
  let gain = interiorGains.get(material);
  if (!gain) {
    const uniform = { value: new THREE.Vector3(1, 1, 1) };
    gain = uniform.value;
    interiorGains.set(material, gain);
    material.onBeforeCompile = (shader) => {
      shader.uniforms.interiorGain = uniform;
      shader.fragmentShader = `uniform vec3 interiorGain;\n${shader.fragmentShader.replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        reflectedLight.directDiffuse *= interiorGain;
        reflectedLight.indirectDiffuse *= interiorGain;`,
      )}`;
    };
    material.needsUpdate = true;
  }
  if (dusk) gain.set(1.75, 2.72, 3.24);
  else gain.set(1, 1, 1);
}

export interface HeroInterior {
  setDusk: (dusk: boolean) => void;
  group: THREE.Group;
  /** Build (or keep) the interior for `level`; hides and returns false for non-hero floors. */
  show: (level: number) => boolean;
  hide: () => void;
  dispose: () => void;
  readonly level: number;
  readonly spec: HeroInteriorSpec | null;
  /** World-space anchors of the current interior's room labels. */
  labelAnchors: () => HeroLabelAnchor[];
}

export function createHeroInterior(): HeroInterior {
  const group = new THREE.Group();
  group.name = 'hero-interior';
  group.visible = false;
  group.position.y = PLATE_TOP_Y;
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.04 });
  let mesh: THREE.Mesh | null = null;
  let level = -1;
  let spec: HeroInteriorSpec | null = null;

  function disposeMesh(): void {
    if (!mesh) return;
    group.remove(mesh);
    mesh.geometry.dispose();
    mesh = null;
  }

  function hide(): void {
    disposeMesh();
    group.visible = false;
    level = -1;
    spec = null;
  }

  function show(next: number): boolean {
    const target = heroInteriorForLevel(next);
    if (!target) {
      hide();
      return false;
    }
    if (mesh && level === next) {
      group.visible = true;
      return true;
    }
    disposeMesh();
    mesh = new THREE.Mesh(mergeBoxes([...target.partitions, ...target.furniture]), material);
    mesh.name = `hero-${target.id}`;
    mesh.frustumCulled = false;
    group.add(mesh);
    group.visible = true;
    level = next;
    spec = target;
    return true;
  }

  function dispose(): void {
    hide();
    material.dispose();
  }

  function labelAnchors(): HeroLabelAnchor[] {
    if (!spec || !group.visible) return [];
    group.updateWorldMatrix(true, false);
    return spec.labels.map((l) => ({
      id: l.id,
      text: l.text,
      world: group.localToWorld(new THREE.Vector3(l.x, l.y, l.z)),
    }));
  }

  return {
    group,
    setDusk(dusk) { setInteriorLight(material, dusk); },
    show,
    hide,
    dispose,
    get level(): number {
      return level;
    },
    get spec(): HeroInteriorSpec | null {
      return spec;
    },
    labelAnchors,
  };
}
