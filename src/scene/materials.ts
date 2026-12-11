import * as THREE from 'three';
import type { ArchetypeId } from '../data/tower-manifest';

export const SKY_TOP = new THREE.Color(0xa8c4e8);
export const SKY_BOTTOM = new THREE.Color(0xe8eef5);

const ARCHETYPE_TINT: Record<ArchetypeId, THREE.Color> = {
  lobby: new THREE.Color(0xc4b8a8),
  meeting: new THREE.Color(0xb0b8c8),
  amenity: new THREE.Color(0xa8c8c0),
  standardGuest: new THREE.Color(0xb8c0d0),
  club: new THREE.Color(0xc0b0a0),
  mechanical: new THREE.Color(0x6a7078),
  suite: new THREE.Color(0xc8c0b8),
  rooftop: new THREE.Color(0xa0a8b8),
};

const GLOW_WARM = new THREE.Color(0xffe4c4);

export function slabEdgeMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0x8a9098,
    metalness: 0.15,
    roughness: 0.75,
    flatShading: false,
  });
}

export function facadeGlassMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0x7a90a8,
    emissive: 0xfff0dc,
    emissiveIntensity: 0.45,
    metalness: 0.35,
    roughness: 0.25,
    transparent: true,
    opacity: 0.55,
  });
}

export function mechanicalShellMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0x4a5058,
    metalness: 0.2,
    roughness: 0.85,
  });
}

export function crownMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0x9098a0,
    metalness: 0.4,
    roughness: 0.5,
  });
}

export function groundMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xd8dce0,
    metalness: 0,
    roughness: 0.95,
  });
}

export function archetypeTint(archetype: ArchetypeId): THREE.Color {
  return ARCHETYPE_TINT[archetype].clone();
}

export function interiorGlowColor(): THREE.Color {
  return GLOW_WARM.clone();
}

export function applyInstanceFacadeColors(
  mesh: THREE.InstancedMesh,
  colors: THREE.Color[],
): void {
  for (let i = 0; i < colors.length; i += 1) {
    const c = colors[i];
    if (!c) continue;
    mesh.setColorAt(i, c);
  }
  if (mesh.instanceColor) {
    mesh.instanceColor.needsUpdate = true;
  }
}