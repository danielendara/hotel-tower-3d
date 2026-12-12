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
      varying vec3 reflection;
      void main() {
        vec4 world = modelMatrix * instanceMatrix * vec4(position, 1.);
        vec3 n = normalize(mat3(modelMatrix * instanceMatrix) * normal);
        vec3 eye = normalize(cameraPosition - world.xyz);
        float grazing = 1. - abs(dot(eye, n));
        float sky = smoothstep(-.15, 1., world.y / 230.);
        tint = instanceColor * (.1 + .5 * sky + .8 * grazing) * (.62 + .38 * max(n.z, 0.));
        reflection = reflect(-eye, n);
        pane = uv;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `
      uniform float dusk;
      varying vec3 tint;
      varying vec2 pane;
      varying vec3 reflection;
      void main() {
        // A continuous reflected skyline across bays. As the eye moves,
        // the horizon slips behind the stationary window reveals.
        float bearing = dot(reflection.xz, vec2(1., 1.43));
        float skyline = fract(floor(bearing * 46.) * .317) * .14;
        float sky = smoothstep(-.19, -.17, reflection.y - skyline);
        float haze = 1. - smoothstep(.0, .16, abs(reflection.y + .06));
        vec3 light = mix(vec3(.26,.41,.46), vec3(.56,.24,.16), dusk);
        vec3 glass = tint * mix(1., .19, dusk) * (.68 + .32 * sky);
        glass += light * haze * (.12 + .24 * sky);
        vec2 edge = min(pane, 1. - pane);
        float reveal = .54 + .46 * smoothstep(0., .14, min(edge.x, edge.y));
        float blind = smoothstep(.78, .82, pane.x) + 1. - smoothstep(.08,.13,pane.x);
        glass += blind * vec3(.055,.05,.04) * (1. - .74 * dusk);
        glass *= reveal * (1. - .57 * smoothstep(.58, 1., pane.y));
        gl_FragColor = vec4(glass, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

// The lights use the same instanced planes as the glass. A deep sill,
// curtain folds and a recessed pool of light give the rooms some depth.
export function windowLightMaterial() {
  return new THREE.ShaderMaterial({
    vertexShader: `
      varying vec2 p;
      varying vec3 light;
      void main() {
        p = uv;
        light = instanceColor;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      varying vec3 light;
      void main() {
        float edge = min(p.x, 1. - p.x);
        float lamp = 1. - smoothstep(.05,.66, length((p - vec2(.46,.54)) * vec2(1.,1.18)));
        float drape = mix(.55, 1., smoothstep(.0, .18, edge));
        float sill = .41 + .59 * smoothstep(.08,.26,p.y);
        gl_FragColor = vec4(light * (.36 + .83 * lamp) * drape * sill, 1.);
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
