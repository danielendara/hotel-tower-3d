import * as THREE from 'three';

// The horizontal finishes all use local metres. They stay fixed to the floor
// as it slides and need neither image downloads nor a second rendering pass.
const surfaceVertex = `
  varying vec2 p;
  varying vec2 size;
  void main() {
    size = vec2(instanceMatrix[0].x, instanceMatrix[2].z);
    p = (uv - .5) * size;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
  }`;

export function floorFinish() {
  return new THREE.ShaderMaterial({
    uniforms: { dusk: { value: false }, timber: { value: false }, plant: { value: false } },
    vertexShader: surfaceVertex,
    fragmentShader: `
      varying vec2 p;
      varying vec2 size;
      uniform bool dusk, timber, plant;
      void main() {
        // Stagger the teak boards. Limestone squares meet at the centreline.
        vec2 pitch = timber ? vec2(3.2, .32) : vec2(1.5);
        vec2 q = p / pitch;
        if (timber) q.x += .5 * mod(floor(q.y), 2.);
        vec2 id = floor(q);
        float variation = fract(dot(id, vec2(.413, .737)) + .182 * id.x * id.y);
        vec2 seam = abs(fract(q + .5) - .5) * pitch;
        vec2 pixel = max(vec2(.001), fwidth(p));
        vec2 joint = (.012 - seam) / pixel + .5;
        float line = clamp(max(joint.x, joint.y), 0., min(1., .035 / max(pixel.x, pixel.y)));
        float vein = sin(3. * p.y + (timber ? .4 : 1.7) * p.x + sin(p.x + variation * 6.));
        vec3 stone = vec3(.83, .72, .56) * (.86 + .12 * variation + .048 * vein);
        vec3 teak = vec3(.42, .19, .082) * (.7 + .42 * variation + .09 * vein);
        vec3 finish = plant ? vec3(.28,.34,.35) : timber ? teak : stone;
        vec2 edge = .5 * size - abs(p);
        float wall = min(edge.x, edge.y);
        float core = max(abs(p.x), abs(p.y)) - 3.58;
        float ao = .52 + .48 * smoothstep(.0, 1.25, min(wall, core));
        finish *= ao * (1. - .43 * line);
        if (dusk) finish *= vec3(.78,.54,.49);
        gl_FragColor = vec4(finish, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

export function waterFinish() {
  return new THREE.ShaderMaterial({
    uniforms: { dusk: { value: false } },
    vertexShader: surfaceVertex,
    fragmentShader: `
      varying vec2 p;
      varying vec2 size;
      uniform bool dusk;
      void main() {
        bool fountain = size.x == size.y;
        vec2 edge = .5 * size - abs(p);
        float rim = fountain ? size.x * .5 - length(p) : min(edge.x, edge.y);
        if (rim < 0.) discard;
        // Refract the mosaic, lap markings and end bars together.
        vec2 wave = sin(p * vec2(5., 7.) + 1.7 * cos(p.yx * vec2(3., 4.)));
        vec2 m = p + .044 * wave;
        vec2 cell = abs(fract(m * 4.) - .5);
        float glint = max(0., .5 * (wave.x + wave.y));
        vec3 color = mix(vec3(.008,.18,.24), vec3(.045,.44,.54), .5 + .25 * (wave.x + wave.y));
        color += .042 * smoothstep(.43, .5, max(cell.x, cell.y));
        if (!fountain) {
          float lane = abs(abs(m.x) - size.x * .25);
          float end = abs(m.y) - size.y * .5 + 1.2;
          if ((lane < .09 && end < 0.) || (lane < .55 && abs(end) < .1)) color *= .32;
        }
        color += .19 * glint * glint * glint * glint;
        color *= .4 + .6 * smoothstep(0., .48, rim);
        if (dusk) color = .57 * color + vec3(.02,.34,.43) * (1. - smoothstep(0., .65, rim));
        gl_FragColor = vec4(color, 1.);
        #include <colorspace_fragment>
      }`,
  });
}

// One emissive batch for art displays and touch panels. No video, clock or idle frames.
export function displayFinish() {
  return new THREE.ShaderMaterial({
    uniforms: { dusk: { value: false } },
    vertexShader: `
      varying vec2 p;
      varying vec3 glass;
      varying float panel;
      void main() {
        p = uv;
        glass = instanceColor;
        panel = step(length(instanceMatrix[0].xyz), 1.5);
        gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 p;
      varying vec3 glass;
      varying float panel;
      uniform bool dusk;
      void main() {
        vec3 color = mix(vec3(.94,.52,.22), glass, smoothstep(.25, 1., p.y));
        float sun = length((p - vec2(.67,.62)) * vec2(1.8,1.));
        color = mix(vec3(1.,.91,.63), color, smoothstep(.12,.15,sun));
        float ridge = .32 + .13 * sin(p.x * 6.) + .04 * sin(p.x * 21.);
        if (p.y < ridge) color = glass * .7;
        if (p.y < .23 - .09 * sin(8. * p.x)) color = glass * .24;
        if (panel > .5) {
          // Illuminated control dial and three setting indicators.
          float dial = length((p - vec2(.29,.5)) * vec2(1.8,1.));
          vec3 readout = vec3(.26,.91,.84);
          color = glass * .33;
          if (abs(dial - .29) < .05) color = readout;
          if (p.x > .56 && p.x < .88 && abs(p.y - .5) < .3 &&
              abs(fract(p.y * 5.) - .5) < .19) color = vec3(.96,.75,.4);
        }
        gl_FragColor = vec4(color * (dusk ? .72 : 1.), 1.);
        #include <colorspace_fragment>
      }`,
  });
}

// Shared bevelled upholstery. Outer rows form the curved edge, the large
// central faces remain flat. Smooth across the duplicated box seams.
export function cushionGeometry() {
  const geometry = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3);
  const pos = geometry.getAttribute('position');
  const normal = geometry.getAttribute('normal');
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    n.set(Math.abs(x) > .4 ? x : 0, Math.abs(y) > .4 ? y : 0, Math.abs(z) > .4 ? z : 0).normalize();
    pos.setXYZ(i, Math.sign(x) * .435 + n.x * .065, Math.sign(y) * .36 + n.y * .14, Math.sign(z) * .435 + n.z * .065);
    normal.setXYZ(i, n.x, n.y, n.z);
  }
  return geometry;
}

// A tapered, arched leaf with a raised midrib. The base sits in the centre
// of the pot, the tip points along +X. Separate rotations fan the fronds out.
export function frondGeometry() {
  const geometry = new THREE.BufferGeometry();
  const vertices = [];
  const indices = [];
  for (let row = 0; row <= 5; row++) {
    const t = row / 5;
    const width = .48 * Math.sin(Math.PI * t) + .015;
    const rise = .88 * Math.sin(t * 2.15) - .48;
    const x = t - .5;
    vertices.push(x, rise, -width, x, rise + width * .18, 0, x, rise, width);
    if (row === 0) continue;
    const i = row * 3;
    for (const k of [i, i + 1]) indices.push(k - 3, k - 2, k, k, k - 2, k + 1);
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}
