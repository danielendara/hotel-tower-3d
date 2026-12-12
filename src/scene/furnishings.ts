import * as THREE from 'three';
import type { FloorSpec } from '../data/tower-manifest';
import { setInteriorLight } from './heroInterior';
import { furnishFloor, type DrawPart } from './interiorPlan';

export interface Furnishings {
  group: THREE.Group;
  setDusk: (dusk: boolean) => void;
  show: (floor: FloorSpec) => void;
}

// A single reusable pool per finish/shape. Only the selected floor is resident.
export function createFurnishings(): Furnishings {
  const group = new THREE.Group();
  group.name = 'furnishings';
  const solid = new THREE.MeshStandardMaterial({ roughness: 0.72, metalness: 0.05, vertexColors: true });
  const brass = new THREE.MeshStandardMaterial({ color: 0xffcc78, metalness: 0.28, roughness: 0.36 });
  const light = new THREE.MeshBasicMaterial({ color: 0xffdb87 });
  // Contact shadows and warm pools under lamps share one radial falloff.
  const shade = new THREE.ShaderMaterial({
    uniforms: { lampStrength: { value: 0.1 } },
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 p;
      varying float lamp;
      void main() {
        lamp = instanceColor.r;
        p = 2. * uv - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      varying float lamp;
      uniform float lampStrength;
      void main() {
        vec4 tint = lamp > 0. ? vec4(1., .48, .095, lampStrength) : vec4(.025, .012, .006, .36);
        tint.a *= 1. - smoothstep(.08, 1., dot(p,p));
        gl_FragColor = tint;
        #include <colorspace_fragment>
      }`,
  });

  // Static ripples and lane markings, evaluated only on the three water surfaces.
  const water = new THREE.ShaderMaterial({
    uniforms: { brightness: { value: 1 } },
    vertexShader: `
      varying vec2 p;
      varying vec2 size;
      void main() {
        p = uv - 0.5;
        size = vec2(instanceMatrix[0].x, instanceMatrix[2].z);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      varying vec2 size;
      uniform float brightness;
      void main() {
        bool spa = size.x == size.y;
        float edge = spa ? length(p) : max(abs(p.x), abs(p.y));
        if (edge > .5) discard;
        vec2 m = p * size;
        float wave = sin(6. * m.y + 1.4 * sin(3. * m.x + m.y)) + sin(4. * m.x - 5. * m.y);
        vec3 color = mix(vec3(.015,.22,.27), vec3(.09,.64,.67), .55 + .21 * wave);
        color += .23 * smoothstep(1.1, 2., wave);
        color *= 1. - .42 * smoothstep(.4, .5, edge);
        if (!spa) color += .52 * (1. - smoothstep(.03, .09, abs(abs(m.x) - 1.25)));
        gl_FragColor = vec4(color * brightness, 1.);
        #include <colorspace_fragment>
      }`,
  });

  // Bake a darker toe into reusable geometry for depth without shadow maps.
  function tinted(geometry: THREE.BufferGeometry) {
    const positions = geometry.getAttribute('position');
    const colors = new Float32Array(positions.count * 3);
    for (let i = 0; i < positions.count; i++) {
      colors.fill(0.78 + 0.44 * positions.getY(i), i * 3, i * 3 + 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    return geometry;
  }

  function batch(geo: THREE.BufferGeometry, material: THREE.Material, capacity: number) {
    const mesh = new THREE.InstancedMesh(geo, material, capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  }
  const cube = tinted(new THREE.BoxGeometry());
  const pools = {
    box: batch(cube, solid, 1024),
    round: batch(tinted(new THREE.CylinderGeometry(0.5, 0.5, 1, 16)), solid, 256),
    leaf: batch(tinted(new THREE.IcosahedronGeometry(0.5, 0)), solid, 256),
    gold: batch(cube, brass, 384),
    glow: batch(cube, light, 128),
    water: batch(new THREE.PlaneGeometry().rotateX(-Math.PI / 2), water, 3),
    shadow: batch(new THREE.PlaneGeometry().rotateX(-Math.PI / 2), shade, 160),
  };
  const matrix = new THREE.Matrix4();
  const size = new THREE.Vector3();
  const color = new THREE.Color();
  const draw: DrawPart = (kind, tint, x, z, w, d, height, bottom = 0, angle = 0) => {
    const mesh = pools[kind];
    if (mesh.count >= mesh.instanceMatrix.count) throw new Error('Interior pool exhausted: ' + kind);
    matrix.makeRotationY(angle).scale(size.set(w, height, d)).setPosition(x, bottom + height / 2, z);
    mesh.setMatrixAt(mesh.count, matrix);
    if (mesh.material === solid || mesh.material === shade) mesh.setColorAt(mesh.count, color.setHex(tint));
    mesh.count++;
  };

  function show(floor: FloorSpec) {
    for (const mesh of Object.values(pools)) mesh.count = 0;
    furnishFloor(floor, draw);
    for (const mesh of Object.values(pools)) {
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingBox();
    }
  }
  function setDusk(dusk: boolean) {
    setInteriorLight(solid, dusk);
    shade.uniforms.lampStrength!.value = dusk ? 0.56 : 0.1;
    water.uniforms.brightness!.value = dusk ? 0.58 : 1;
    brass.color.setHex(dusk ? 0xffe4ab : 0xffcc78);
    light.color.setHex(dusk ? 0xffc474 : 0xffdb87);
  }
  return { group, show, setDusk };
}
