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

export function coreVolumeMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0xe8ddd0,
    emissive: 0xffe8cc,
    emissiveIntensity: 0.55,
    metalness: 0.05,
    roughness: 0.88,
  });
}

export function archetypeTint(archetype: ArchetypeId): THREE.Color {
  return ARCHETYPE_TINT[archetype].clone();
}

// Phase 3 dusk palette (day palette above stays the default).
export const DUSK_SKY_TOP = new THREE.Color(0x3b3f78);
export const DUSK_SKY_BOTTOM = new THREE.Color(0xc98a78);

// Opaque glass proxy. Use the view angle and height for a sky reflection,
// with a recessed shadow under each slab. No sorting or reflection pass.
export function facadeGlassMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: { dusk: { value: 0 } },
    vertexShader: `
      varying vec3 tint;
      varying vec2 pane;
      void main() {
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.);
        vec3 n = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        vec3 eye = normalize(cameraPosition - world.xyz);
        float angle = 1. - abs(dot(eye, n));
        float sky = smoothstep(-0.15, 1.0, world.y / 230.);
        tint = instanceColor * (0.09 + 0.5 * sky + 0.72 * angle)
             * (0.58 + 0.42 * max(n.z, 0.));
        pane = uv;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float dusk;
      varying vec3 tint;
      varying vec2 pane;
      void main() {
        float shade = 1. - 0.65 * smoothstep(0.56, 1., pane.y);
        float curtain = 1. + 0.19 * smoothstep(0.73, 0.82, pane.x);
        gl_FragColor = vec4(tint * shade * curtain * mix(1., 0.19, dusk), 1.);
        #include <colorspace_fragment>
      }`,
  });
}

// Soft contact shadow with a small directional offset under the plinth.
export function shadowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 p;
      void main() {
        p = uv - 0.5;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      void main() {
        float d = length(max(abs(p - vec2(0.024, 0.042)) - 0.213, 0.));
        gl_FragColor = vec4(0.014, 0.028, 0.05, 0.46 * exp(-103. * d * d));
        #include <colorspace_fragment>
      }`,
  });
}
