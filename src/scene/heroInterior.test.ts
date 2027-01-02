import * as THREE from 'three';
import { expect, it } from 'vitest';
import { TOWER_FLOORS } from '../data/tower-manifest';
import { createCutawayShell } from './cutaway';
import { createFurnishings } from './furnishings';
import { createHeroInterior } from './heroInterior';

function materialsOf(root: THREE.Object3D): THREE.Material[] {
  const found = new Set<THREE.Material>();
  root.traverse((node) => {
    if (node instanceof THREE.Mesh) for (const material of [node.material].flat()) found.add(material);
  });
  return [...found];
}

/** Run the material's compile hook as the renderer would, to read the live lighting gain. */
function compile(material: THREE.Material) {
  const shader = {
    uniforms: {} as Record<string, THREE.IUniform>,
    vertexShader: THREE.ShaderLib.physical.vertexShader,
    fragmentShader: THREE.ShaderLib.physical.fragmentShader,
  };
  material.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null!);
  return shader;
}

function expectColorsInRange(material: THREE.Material) {
  if (!('color' in material) || !(material.color instanceof THREE.Color)) return;
  for (const channel of material.color.toArray()) {
    expect(channel).toBeGreaterThanOrEqual(0);
    expect(channel).toBeLessThanOrEqual(1);
  }
}

const dayState = (material: THREE.Material) => material instanceof THREE.MeshStandardMaterial
  ? [material.color.toArray(), material.emissive.toArray(), material.emissiveIntensity]
  : material instanceof THREE.MeshBasicMaterial ? material.color.toArray() : null;

it('brightens dusk interiors without out-of-range albedo and restores day', () => {
  const hero = createHeroInterior();
  const shell = createCutawayShell();
  const fittings = createFurnishings();
  const rooms = [
    ...[1, 25].map((level) => () => {
      expect(hero.show(level)).toBe(true);
      return { root: hero.group, setDusk: hero.setDusk };
    }),
    () => {
      shell.setFloor(1, 0);
      return { root: shell.group, setDusk: shell.setDusk };
    },
    () => {
      fittings.show(TOWER_FLOORS[0]!);
      return { root: fittings.group, setDusk: fittings.setDusk };
    },
  ];

  for (const open of rooms) {
    const { root, setDusk } = open();
    const materials = materialsOf(root);
    expect(materials.length).toBeGreaterThan(0);
    setDusk(false);
    const before = materials.map(dayState);

    setDusk(true);
    materials.forEach(expectColorsInRange);
    const lit = materials.filter((m) => m instanceof THREE.MeshStandardMaterial && m.vertexColors
      || root === shell.group);
    expect(lit.length).toBeGreaterThan(0);
    const shaders = lit.map(compile);
    for (const shader of shaders) {
      expect(shader.uniforms.interiorGain?.value.toArray()).toEqual([1.75, 2.72, 3.24]);
      expect(shader.fragmentShader).toContain('reflectedLight.indirectDiffuse *= interiorGain');
    }

    setDusk(false);
    materials.forEach(expectColorsInRange);
    expect(materials.map(dayState)).toEqual(before);
    for (const shader of shaders) expect(shader.uniforms.interiorGain!.value.toArray()).toEqual([1, 1, 1]);
  }
});
