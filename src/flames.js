// The flames of every fire in the world, in one mesh. Each fire is a handful of pointed tongues, made of flat pieces like
// everything else, that lick upwards at their own pace.

import * as THREE from '../vendor/three/three.module.js';
import { withAir } from './air.js';

const SIDES = 5; // of a tongue
// Rings of a tongue from its foot to its tip: height, thickness, and the colour of the pieces above it. Fire gives light of
// its own, so its colours are brighter than any paint.
const RINGS = [
  [0, 0.5, [2.6, 1.5, 0.5]],
  [0.24, 1, [2.3, 0.98, 0.2]],
  [0.55, 0.62, [1.7, 0.5, 0.08]],
  [1, 0, [1.7, 0.5, 0.08]],
];

const LICK_INPUT = /* glsl */ `
#include <common>
uniform float uTime;
attribute vec3 burn; // how far up the tongue, from 0 to 1; its place in the rhythm; its height in metres
`;

// The foot of a tongue stays where it is. Its tip sways, stretches and leans away from the wind.
const LICK = /* glsl */ `
vec3 transformed = position;
float beat = uTime * ( 5.0 + 1.5 * fract( burn.y ) ) + burn.y;
float loose = burn.x * burn.x * burn.z;
transformed.x += loose * ( 0.1 + 0.13 * sin( beat ) + 0.06 * sin( beat * 2.3 + 1.0 ) );
transformed.z += loose * ( 0.06 + 0.13 * sin( beat * 1.13 + 2.0 ) + 0.06 * sin( beat * 2.1 ) );
transformed.y += burn.x * burn.z * ( 0.16 * sin( beat * 1.7 + 4.0 ) - 0.08 );
`;

/** Where the tongues of a fire stand, as shares of its size: one tall one in the middle and shorter ones around it. */
const TONGUES = [
  { turn: 0, out: 0, thick: 0.24, high: 1 },
  ...[0, 1, 2, 3, 4].map((i) => ({ turn: i * 1.2566 + 0.4, out: 0.21, thick: 0.15 + 0.02 * (i % 3), high: 0.5 + 0.13 * ((i * 2) % 3) })),
];

/** `fires` is a list of { x, y, z, size }: where each one burns, and how high in metres. */
export function makeFlames(fires) {
  const [position, color, burn] = [[], [], []];
  fires.forEach((fire, f) => {
    TONGUES.forEach((tongue, t) => {
      const [x, z] = [Math.cos(tongue.turn), Math.sin(tongue.turn)].map((v) => v * tongue.out * fire.size);
      const phase = f * 2.37 + t * 1.71;
      const high = tongue.high * fire.size;
      const corner = ([ring, side]) => {
        const [up, thick] = RINGS[ring];
        const turn = ((side + 0.5 * (ring % 2)) / SIDES) * 2 * Math.PI + t;
        const r = thick * tongue.thick * fire.size;
        position.push(fire.x + x + r * Math.cos(turn), fire.y + up * high, fire.z + z + r * Math.sin(turn));
        burn.push(up, phase, high);
      };
      const piece = (ring, side, ...corners) => {
        const light = 0.9 + 0.2 * (((side * 2 + ring) % SIDES) / (SIDES - 1));
        corners.forEach((c) => {
          corner(c);
          color.push(...RINGS[ring][2].map((v) => v * light));
        });
      };
      for (let ring = 0; ring + 1 < RINGS.length; ring++) {
        for (let side = 0; side < SIDES; side++) {
          const over = side + (ring % 2); // the rings are turned against each other by half a side
          piece(ring, side, [ring, side], [ring + 1, over], [ring, side + 1]);
          if (RINGS[ring + 1][1] > 0) piece(ring, side + 1, [ring, side + 1], [ring + 1, over], [ring + 1, over + 1]);
        }
      }
    });
  });

  const geometry = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries({ position, color, burn })) geometry.setAttribute(name, new THREE.Float32BufferAttribute(values, 3));
  const fire = new THREE.MeshBasicMaterial({ vertexColors: true });
  fire.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', LICK_INPUT).replace('#include <begin_vertex>', LICK);
  };
  return new THREE.Mesh(geometry, withAir(fire));
}
