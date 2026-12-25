// Storks. Small groups wheel over the castles, and one flock keeps travelling round the valley, past the ledge.
//
// Each flock follows a closed loop drawn smoothly through a few waypoints. Its birds trail along that loop, each
// a little behind, aside and above. How far a bird leans comes from the turn it is flying, and its wings bend in
// the vertex shader. All flocks share one draw call.

import * as THREE from '../../vendor/three/three.module.js';
import { withAir } from '../air.js';
import { CASTLES } from '../layout.js';
import { random, smooth } from '../world/noise.js';

const GRAVITY = 9.8;
const [NEAR, LAKE, HIGH] = CASTLES;

/** Waypoints in a rough circle beside a castle: `offset` is [x, height above its courtyard, z] of the middle. */
const circle = (castle, offset, radius, turn) =>
  Array.from({ length: 8 }, (_, i) => {
    const a = (turn * i * Math.PI) / 4;
    const r = radius * (1 + 0.1 * Math.sin(2 * a + castle.x));
    return [castle.x + offset[0] + Math.cos(a) * r, castle.y + offset[1] + 6 * Math.sin(a), castle.z + offset[2] + Math.sin(a) * r];
  });

/** loop: waypoints [x, y, z]. speed in metres per second. spread: how loose the flock is along, across and up. */
const FLOCKS = [
  {
    // Crosses in front of the ledge from right to left, glides out over the lake and comes back past the near castle.
    loop: [
      [385, 214, 1190], [225, 234, 1290], [30, 238, 1335], [-160, 226, 1285], [-315, 206, 1150], [-425, 190, 965], [-480, 182, 765],
      [-450, 178, 575], [-310, 179, 465], [-120, 186, 450], [60, 195, 520], [225, 205, 640], [365, 210, 800], [435, 210, 995],
    ],
    count: 17, speed: 11, spread: [64, 30, 9], start: 0.9,
  },
  // Three groups wheel upwards on warm air: over the near castle, beside the lake castle and over the high castle.
  { loop: circle(NEAR, [10, 92, 10], 58, 1), count: 10, speed: 9.5, spread: [290, 16, 26], start: 5 },
  { loop: circle(LAKE, [-150, 64, 70], 66, -1), count: 9, speed: 9.5, spread: [330, 16, 30], start: 2 },
  { loop: circle(HIGH, [-20, 138, 30], 66, 1), count: 9, speed: 9.5, spread: [330, 16, 30], start: 0 },
];

/** Point on a closed loop, `along` counted in waypoints. A cubic B-spline, so even the turning changes smoothly. */
function onLoop(loop, along, out) {
  const first = Math.floor(along);
  const t = along - first;
  const weights = [(1 - t) ** 3, 3 * t ** 3 - 6 * t * t + 4, 1 + 3 * t + 3 * t * t - 3 * t ** 3, t ** 3];
  out.set(0, 0, 0);
  for (let i = 0; i < 4; i++) {
    const [x, y, z] = loop[(((first + i - 1) % loop.length) + loop.length) % loop.length];
    out.x += (x * weights[i]) / 6;
    out.y += (y * weights[i]) / 6;
    out.z += (z * weights[i]) / 6;
  }
  return out;
}

/** One list of birds for all flocks, each with its place in its flock. */
function gather() {
  const rand = random(12);
  return FLOCKS.flatMap(({ loop, count, speed, spread, start }) => {
    const step = loop.reduce((sum, p, i) => sum + Math.hypot(...p.map((v, a) => v - loop[(i + 1) % loop.length][a])), 0) / loop.length;
    return Array.from({ length: count }, (_, i) => ({
      loop,
      pace: speed / step,
      start: start - ((i + 0.8 * rand()) / count) * (spread[0] / step),
      aside: (i % 2 ? 1 : -1) * (0.15 + 0.35 * ((i + rand()) / count)) * spread[1],
      lift: (rand() - 0.5) * spread[2],
      mood: rand() * 40, // seconds by which this bird's habits differ from the others
      size: 0.93 + 0.14 * rand(),
    }));
  });
}

const ahead = new THREE.Vector3();
/** Where a bird is at a given time. */
function whereIs(bird, time, out) {
  const along = bird.start + bird.pace * time;
  onLoop(bird.loop, along + 0.05, ahead);
  onLoop(bird.loop, along, out);
  const drift = bird.aside + 2.5 * Math.sin(0.21 * time + bird.mood);
  const dx = ahead.x - out.x;
  const dz = ahead.z - out.z;
  const length = Math.hypot(dx, dz);
  out.x -= (dz / length) * drift;
  out.z += (dx / length) * drift;
  out.y += bird.lift + 1.8 * Math.sin(0.33 * time + 2 * bird.mood);
  return out;
}

const WHITE = new THREE.Color(0xf4efe4);
const BLACK = new THREE.Color(0x26282e);
const RED = new THREE.Color(0xb4472c);
const SHOULDER = 0.1; // metres from the middle of the body
const FOREARM = 0.56; // from there to the bend in the wing

/** One stork facing -z, wings spread 2.6 m, as flat coloured facets. */
function stork() {
  const position = [];
  const color = [];
  const face = (shade, ...points) => {
    for (let i = 1; i + 1 < points.length; i++) {
      for (const p of [points[0], points[i], points[i + 1]]) {
        position.push(...p);
        color.push(shade.r, shade.g, shade.b);
      }
    }
  };
  for (const s of [1, -1]) {
    // Wing, front to back: root, wrist and tip.
    const root = [[SHOULDER * s, 0.06, -0.36], [SHOULDER * s, 0.07, 0.22], [SHOULDER * s, 0.05, 0.36]];
    const wrist = [[0.66 * s, 0.06, -0.5], [0.66 * s, 0.07, 0.08], [0.66 * s, 0.05, 0.26]];
    const tip = [[1.26 * s, 0.06, -0.3], [1.3 * s, 0.06, -0.1], [1.18 * s, 0.05, 0.1]];
    face(WHITE, root[0], root[1], wrist[1], wrist[0]);
    face(BLACK, root[1], root[2], wrist[2], wrist[1]);
    face(WHITE, wrist[0], wrist[1], tip[1], tip[0]);
    face(BLACK, wrist[1], wrist[2], tip[2], tip[1]);
    // Half the body, neck, bill and legs.
    face(WHITE, [0, 0.02, -0.5], [0, 0.16, -0.05], [0.13 * s, 0.02, -0.08]);
    face(WHITE, [0, 0.02, -0.5], [0.13 * s, 0.02, -0.08], [0, -0.13, -0.08]);
    face(WHITE, [0, 0.16, -0.05], [0, 0.04, 0.62], [0.13 * s, 0.02, -0.08]);
    face(WHITE, [0, -0.13, -0.08], [0.13 * s, 0.02, -0.08], [0, 0.04, 0.62]);
    face(WHITE, [0, 0.07, -0.42], [0.05 * s, 0, -0.42], [0, 0.05, -0.98]);
    face(WHITE, [0, -0.04, -0.42], [0.05 * s, 0, -0.42], [0, 0.02, -0.98]);
    face(RED, [0, 0.05, -0.96], [0.03 * s, 0.02, -0.96], [0, 0, -1.25]);
    face(RED, [0, 0, 0.45], [0.05 * s, 0, 0.45], [0.03 * s, 0.01, 1], [0, 0.01, 1]);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return geometry;
}

const bendWings = /* glsl */ `
  #include <begin_vertex>
  // aWings: how far the wing is raised at the shoulder, and how much more beyond the wrist, in radians.
  float reach = max( abs( position.x ) - ${SHOULDER.toFixed(2)}, 0.0 );
  float inner = min( reach, ${FOREARM.toFixed(2)} );
  float outer = reach - inner;
  float raised = aWings.x + aWings.y;
  transformed.x = sign( position.x ) * ( abs( position.x ) - reach + inner * cos( aWings.x ) + outer * cos( raised ) );
  transformed.y += inner * sin( aWings.x ) + outer * sin( raised );
`;

export function buildBirds() {
  const birds = gather();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = `attribute vec2 aWings;\n${shader.vertexShader.replace('#include <begin_vertex>', bendWings)}`;
    // Feathers let light through, so a bird is never just a dark shape from below.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance += vColor.rgb * vec3( 0.5, 0.52, 0.56 );',
    );
  };
  const mesh = new THREE.InstancedMesh(stork(), withAir(material), birds.length);
  const wings = new THREE.InstancedBufferAttribute(new Float32Array(birds.length * 2), 2);
  mesh.geometry.setAttribute('aWings', wings);
  mesh.name = 'birds';
  mesh.frustumCulled = false; // they are spread over the whole valley

  const [here, before, after, forward, right, up] = Array.from({ length: 6 }, () => new THREE.Vector3());
  const matrix = new THREE.Matrix4();
  const update = (time, eye) => {
    const step = 0.5; // seconds to look back and ahead for the turn a bird is flying
    birds.forEach((bird, i) => {
      whereIs(bird, time, here);
      whereIs(bird, time - step, before);
      whereIs(bird, time + step, after);
      forward.subVectors(after, before).normalize();
      // A bird leans until its wings carry both its weight and the pull of the turn, which is exaggerated to show from afar.
      up.addVectors(before, after).addScaledVector(here, -2).multiplyScalar(1.6 / (step * step));
      up.y += GRAVITY;
      right.crossVectors(forward, up).normalize();
      up.crossVectors(right, forward);
      // Far birds are drawn a little too large, or they would be lost against the valley.
      const size = bird.size * (1 + 0.9 * smooth(120, 450, here.distanceTo(eye)));
      matrix.makeBasis(right, up, forward.negate()).scale(forward.setScalar(size)).setPosition(here);
      mesh.setMatrixAt(i, matrix);
      // Long glides with a few slow wingbeats in between, which ripple through the flock from front to back.
      const effort = smooth(-0.1, 0.5, Math.sin(0.55 * time + 7 * bird.start + 0.05 * bird.mood));
      const beat = 13 * time + bird.mood * 9;
      wings.setXY(i, 0.26 + effort * 0.6 * Math.sin(beat), -0.3 + effort * (0.3 + 0.55 * Math.sin(beat - 1.1)));
    });
    mesh.instanceMatrix.needsUpdate = true;
    wings.needsUpdate = true;
  };
  return { mesh, update };
}
