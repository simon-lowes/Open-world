// Birds that are always on the wing. Storks wheel over the castles, and one flock of them keeps travelling round the valley.
// Geese fly over the ledge and out along the valley in a V, eagles soar on their own, and ravens circle the castle towers.
//
// Each flock follows a closed loop drawn smoothly through a few waypoints. Its birds trail along that loop, each
// a little behind, aside and above. How far a bird leans comes from the turn it is flying. What each kind looks like,
// and how its wings bend, is in plumage.js.

import * as THREE from '../../vendor/three/three.module.js';
import { CASTLES, LEDGE, PEAK } from '../layout.js';
import { random, smooth } from '../world/noise.js';
import { createFlight } from './plumage.js';

const GRAVITY = 9.8;
const [NEAR, LAKE, HIGH] = CASTLES;

/** Waypoints in a rough circle beside a castle or another place: `offset` is [x, height above it, z] of the middle. */
const circle = (place, offset, radius, turn) =>
  Array.from({ length: 8 }, (_, i) => {
    const a = (turn * i * Math.PI) / 4;
    const r = radius * (1 + 0.1 * Math.sin(2 * a + place.x));
    return [place.x + offset[0] + Math.cos(a) * r, place.y + offset[1] + 6 * Math.sin(a), place.z + offset[2] + Math.sin(a) * r];
  });

/**
 * loop: waypoints [x, y, z]. speed in metres per second. spread: how loose the flock is along, across and up.
 * inV: metres between birds that fly in a V, behind and beside each other. start: where on the loop the first one is at first.
 */
const FLOCKS = [
  {
    // Crosses in front of the ledge from right to left, glides out over the lake and comes back past the near castle.
    kind: 'stork',
    loop: [
      [385, 214, 1190], [225, 234, 1290], [30, 238, 1335], [-160, 226, 1285], [-315, 206, 1150], [-425, 190, 965], [-480, 182, 765],
      [-450, 178, 575], [-310, 179, 465], [-120, 186, 450], [60, 195, 520], [225, 205, 640], [365, 210, 800], [435, 210, 995],
    ],
    count: 17, speed: 11, spread: [64, 30, 9], start: 0.9,
  },
  // Three groups wheel upwards on warm air: over the near castle, beside the lake castle and over the high castle.
  { kind: 'stork', loop: circle(NEAR, [10, 92, 10], 58, 1), count: 10, speed: 9.5, spread: [290, 16, 26], start: 5 },
  { kind: 'stork', loop: circle(LAKE, [-150, 64, 70], 66, -1), count: 9, speed: 9.5, spread: [330, 16, 30], start: 2 },
  { kind: 'stork', loop: circle(HIGH, [-20, 138, 30], 66, 1), count: 9, speed: 9.5, spread: [330, 16, 30], start: 0 },
  {
    // Swings in above the ledge and flies out over the valley, then returns along its east side.
    kind: 'goose',
    loop: [
      [-10, 285, 1390], [-35, 279, 1180], [-85, 274, 960], [-130, 270, 735], [-145, 268, 505], [-105, 268, 280], [-5, 271, 75], [155, 278, -85], [370, 287, -130],
      [570, 294, -30], [690, 299, 165], [725, 302, 395], [700, 304, 625], [640, 305, 850], [555, 306, 1065], [430, 306, 1255], [235, 298, 1385],
    ],
    count: 13, speed: 13, inV: [2.7, 2.1], start: -0.5,
  },
  // Eagles, each on its own: before the ledge, over the peak and above the woods in the west.
  { kind: 'eagle', loop: circle(LEDGE, [-46, 12, -128], 42, 1), count: 1, speed: 10.5, spread: [0, 0, 0], start: 6.6 },
  { kind: 'eagle', loop: circle(PEAK, [40, 46, 90], 95, -1), count: 2, speed: 11, spread: [300, 24, 16], start: 2 },
  { kind: 'eagle', loop: circle({ x: -560, y: 116, z: 900 }, [0, 88, 0], 88, 1), count: 1, speed: 11, spread: [0, 0, 0], start: 0 },
  // Ravens stream round the towers of each castle.
  { kind: 'raven', loop: circle(NEAR, [0, 46, 0], 86, -1), count: 11, speed: 10, spread: [110, 9, 14], start: 0 },
  { kind: 'raven', loop: circle(LAKE, [0, 50, 0], 84, 1), count: 11, speed: 10, spread: [110, 9, 14], start: 0 },
  { kind: 'raven', loop: circle(HIGH, [0, 62, 0], 97, -1), count: 11, speed: 10, spread: [110, 9, 14], start: 0 },
];

/**
 * How each kind moves. sway, bob: metres it drifts aside, and up and down, by itself. beat: wingbeats, in radians per second.
 * It glides with its wings held at `rest` and works when a slow tide rises between the two numbers of `works`.
 * swing: how far shoulder and wrist go in a beat, and by how much the wrist opens for it. All angles in radians.
 */
const MANNERS = {
  stork: { sway: 2.5, bob: 1.8, beat: 13, rest: [0.26, -0.3], swing: [0.6, 0.55, 0.3], works: [-0.1, 0.5], tide: 0.55 },
  goose: { sway: 0.35, bob: 0.35, beat: 21, rest: [0.1, -0.16], swing: [0.55, 0.5, 0.1], works: [-3, -2], tide: 0.1 },
  eagle: { sway: 6, bob: 4, beat: 10, rest: [0.13, 0.04], swing: [0.45, 0.45, 0], works: [0.86, 0.97], tide: 0.31 },
  raven: { sway: 3.5, bob: 3.5, beat: 18, rest: [0.14, -0.2], swing: [0.6, 0.5, 0.15], works: [-0.4, 0.1], tide: 0.9 },
};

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

/** Every bird of one kind, each with its place in its flock. */
function gather(kind) {
  const rand = random(12);
  return FLOCKS.filter((flock) => flock.kind === kind).flatMap(({ loop, count, speed, spread, inV, start }) => {
    const step = loop.reduce((sum, p, i) => sum + Math.hypot(...p.map((v, a) => v - loop[(i + 1) % loop.length][a])), 0) / loop.length;
    return Array.from({ length: count }, (_, i) => {
      const side = i % 2 ? 1 : -1;
      const rank = Math.ceil(i / 2); // in a V: 0 for the one in front, then in pairs
      return {
        loop,
        pace: speed / step,
        start: start - (inV ? inV[0] * rank : ((i + 0.8 * rand()) / count) * spread[0]) / step,
        aside: side * (inV ? inV[1] * rank : (0.15 + 0.35 * ((i + rand()) / count)) * spread[1]),
        lift: inV ? 0 : (rand() - 0.5) * spread[2],
        mood: rand() * 40, // seconds by which this bird's habits differ from the others
        size: 0.93 + 0.14 * rand(),
      };
    });
  });
}

const ahead = new THREE.Vector3();
/** Where a bird is at a given time. */
function whereIs(bird, { sway, bob }, time, out) {
  const along = bird.start + bird.pace * time;
  onLoop(bird.loop, along + 0.05, ahead);
  onLoop(bird.loop, along, out);
  const drift = bird.aside + sway * Math.sin(0.21 * time + bird.mood);
  const dx = ahead.x - out.x;
  const dz = ahead.z - out.z;
  const length = Math.hypot(dx, dz);
  out.x -= (dz / length) * drift;
  out.z += (dx / length) * drift;
  out.y += bird.lift + bob * Math.sin(0.33 * time + 2 * bird.mood);
  return out;
}

/** All birds of one kind. */
function buildKind(kind) {
  const manner = MANNERS[kind];
  const birds = gather(kind);
  const flight = createFlight(kind, birds.length);
  const [here, before, after, forward, right, up] = Array.from({ length: 6 }, () => new THREE.Vector3());
  const matrix = new THREE.Matrix4();
  const update = (time, eye) => {
    const step = 0.5; // seconds to look back and ahead for the turn a bird is flying
    birds.forEach((bird, i) => {
      whereIs(bird, manner, time, here);
      whereIs(bird, manner, time - step, before);
      whereIs(bird, manner, time + step, after);
      forward.subVectors(after, before).normalize();
      // A bird leans until its wings carry both its weight and the pull of the turn, which is exaggerated to show from afar.
      up.addVectors(before, after).addScaledVector(here, -2).multiplyScalar(1.6 / (step * step));
      up.y += GRAVITY;
      right.crossVectors(forward, up).normalize();
      up.crossVectors(right, forward);
      // Far birds are drawn a little too large, or they would be lost against the valley.
      const size = bird.size * (1 + 0.9 * smooth(120, 450, here.distanceTo(eye)));
      matrix.makeBasis(right, up, forward.negate()).scale(forward.setScalar(size)).setPosition(here);
      // The tide ripples through the flock from front to back.
      const effort = smooth(...manner.works, Math.sin(manner.tide * time + 7 * bird.start + 0.05 * bird.mood));
      const beat = manner.beat * time + bird.mood * 9;
      const [shoulder, wrist, open] = manner.swing;
      flight.place(i, matrix, manner.rest[0] + effort * shoulder * Math.sin(beat), manner.rest[1] + effort * (open + wrist * Math.sin(beat - 1.1)));
    });
    flight.done();
  };
  return { mesh: flight.mesh, update };
}

export function buildBirds() {
  const kinds = Object.keys(MANNERS).map(buildKind);
  return { meshes: kinds.map((k) => k.mesh), update: (time, eye) => kinds.forEach((k) => k.update(time, eye)) };
}
