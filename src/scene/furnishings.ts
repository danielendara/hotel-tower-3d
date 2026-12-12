import * as THREE from 'three';
import type { FloorSpec } from '../data/tower-manifest';
import { setInteriorLight } from './heroInterior';
import { cushionGeometry, displayFinish, floorFinish, frondGeometry, waterFinish } from './interiorFinishes';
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
  const foliage = solid.clone();
  foliage.side = THREE.DoubleSide;
  const brass = new THREE.MeshStandardMaterial({ color: 0xffcc78, metalness: 0.28, roughness: 0.36 });
  const light = new THREE.MeshBasicMaterial({ color: 0xffdb87 });
  // Contact shadows and warm pools under lamps share one radial falloff.
  const shade = new THREE.ShaderMaterial({
    uniforms: { lampStrength: { value: 0.1 } },
    transparent: true, depthWrite: false,
    vertexShader: `
      varying vec2 p;
      varying vec2 kind;
      void main() {
        kind = instanceColor.rb;
        p = 2. * uv - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      varying vec2 kind;
      uniform float lampStrength;
      void main() {
        vec4 tint = kind.x > 0. ? vec4(1., .48, .095, lampStrength) : vec4(.025, .012, .006, .36);
        float r = kind.y > .9 ? max(abs(p.x), abs(p.y)) : dot(p,p);
        tint.a *= 1. - smoothstep(kind.y > .9 ? .52 : .08, 1., r);
        gl_FragColor = tint;
        #include <colorspace_fragment>
      }`,
  });

  const water = waterFinish();
  const flooring = floorFinish();
  const display = displayFinish();
  const glazing = new THREE.MeshBasicMaterial({
    color: 0x87c6cc, opacity: 0.23, transparent: true, depthWrite: false, side: THREE.DoubleSide,
  });
  glazing.forceSinglePass = true;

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
    mesh.boundingBox = new THREE.Box3();
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.count = 0;
    group.add(mesh);
    return mesh;
  }
  const cube = tinted(new THREE.BoxGeometry());
  const horizontal = new THREE.PlaneGeometry().rotateX(-Math.PI / 2);
  const vertical = new THREE.PlaneGeometry();
  const pools = {
    floor: batch(horizontal, flooring, 1),
    cushion: batch(tinted(cushionGeometry()), solid, 128),
    screen: batch(vertical, display, 64),
    glass: batch(vertical, glazing, 10),
    box: batch(cube, solid, 1024),
    round: batch(tinted(new THREE.CylinderGeometry(0.5, 0.5, 1, 16)), solid, 256),
    leaf: batch(tinted(frondGeometry()), foliage, 256),
    gold: batch(cube, brass, 384),
    glow: batch(cube, light, 128),
    water: batch(horizontal, water, 2),
    shadow: batch(horizontal, shade, 256),
  };
  const batches = Object.values(pools);
  for (const [name, mesh] of Object.entries(pools)) mesh.name = name;
  const matrix = new THREE.Matrix4();
  const size = new THREE.Vector3();
  const color = new THREE.Color();
  const draw: DrawPart = (kind, tint, x, z, w, d, height, bottom = 0, angle = 0) => {
    const mesh = pools[kind];
    if (mesh.count >= mesh.instanceMatrix.count) throw new Error('Interior pool exhausted: ' + kind);
    matrix.makeRotationY(angle).scale(size.set(w, height, d)).setPosition(x, bottom + height / 2, z);
    mesh.setMatrixAt(mesh.count, matrix);
    if (mesh.material === solid || mesh.material === foliage || mesh.material === shade || mesh.material === display) {
      mesh.setColorAt(mesh.count, color.setHex(tint));
    }
    // Compute the rotated extents in the same pass as the instance data.
    // All geometries fit their unit box. Planar batches have no thickness.
    const m = matrix.elements;
    const dx = (Math.abs(m[0]) + Math.abs(m[8])) / 2;
    const dz = (Math.abs(m[2]) + Math.abs(m[10])) / 2;
    const bounds = mesh.boundingBox!;
    bounds.min.min(size.set(x - dx, bottom, z - dz));
    bounds.max.max(size.set(x + dx, bottom + height, z + dz));
    mesh.count++;
  };

  function show(floor: FloorSpec) {
    flooring.uniforms.timber!.value = floor.archetype === 'rooftop';
    flooring.uniforms.plant!.value = floor.archetype === 'mechanical';
    for (const mesh of batches) {
      mesh.count = 0;
      mesh.boundingBox!.makeEmpty();
    }
    furnishFloor(floor, draw);
    for (const mesh of batches) {
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) continue;
      for (const attr of [mesh.instanceMatrix, mesh.instanceColor]) {
        if (!attr) continue;
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, mesh.count * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
  }
  function setDusk(dusk: boolean) {
    setInteriorLight(solid, dusk);
    setInteriorLight(foliage, dusk);
    shade.uniforms.lampStrength!.value = dusk ? 0.56 : 0.1;
    flooring.uniforms.dusk!.value = dusk;
    water.uniforms.dusk!.value = dusk;
    display.uniforms.dusk!.value = dusk;
    brass.color.setHex(dusk ? 0xffe4ab : 0xffcc78);
    light.color.setHex(dusk ? 0xffc474 : 0xffdb87);
  }
  return { group, show, setDusk };
}
