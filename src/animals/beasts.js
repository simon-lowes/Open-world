// What the four-legged animals look like. Sizes are in metres, for an animal of size 1.
//
// Every list runs along the body: [z, y, half width, height above, height below] for the torso, and for neck, head and
// tail also how far a ring leans back. The lists for legs run down from the hip: [y, z, half width, half depth, x, follow].

import { lin } from '../config.js';
import { hash, lerp } from '../world/noise.js';
import { fourLegs } from './body.js';

const blend = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));
/** Neighbouring facets differ by a few per cent. */
const uneven = (seed) => {
  let n = 0;
  return () => 0.96 + 0.08 * hash(seed, n++);
};

function deer() {
  const coat = lin(0x8f6a4c);
  const back = lin(0x6f4f39);
  const belly = lin(0xb89c7a);
  const pale = lin(0xe2d3b8);
  const leg = lin(0x66503f);
  const dark = lin(0x2a2422);
  const antler = lin(0xb8a78c);
  const sides = [back, coat, blend(coat, belly, 0.3), belly];
  return {
    torso: [
      [-0.57, 0.94, 0.05, 0.07, 0.1],
      [-0.51, 0.925, 0.12, 0.14, 0.19],
      [-0.34, 0.905, 0.165, 0.205, 0.245],
      [-0.06, 0.895, 0.18, 0.18, 0.24],
      [0.2, 0.915, 0.162, 0.17, 0.185],
      [0.4, 0.935, 0.17, 0.19, 0.185],
      [0.55, 0.925, 0.14, 0.165, 0.165],
      [0.635, 0.92, 0.075, 0.1, 0.12],
      [0.655, 0.92, 0.02, 0.03, 0.04],
    ],
    neckJoint: [0.98, -0.42],
    neck: [
      [-0.36, 0.95, 0.88, 0.12, 0.19, 0.2, 0.1],
      [-0.52, 1.13, 0.86, 0.082, 0.12, 0.135, 0.75],
      [-0.66, 1.32, 0.8, 0.06, 0.085, 0.09, 1],
      [-0.745, 1.46, 0.7, 0.055, 0.07, 0.07, 1],
    ],
    mane: [
      [-0.38, 0.95, 0.88, 0.14, 0.2, 0.25, 0.15],
      [-0.52, 1.12, 0.86, 0.12, 0.145, 0.225, 0.75],
      [-0.68, 1.33, 0.8, 0.075, 0.095, 0.12, 1],
    ],
    headJoint: [1.47, -0.75],
    head: [
      [-0.715, 1.5, -0.3, 0.045, 0.045, 0.07],
      [-0.785, 1.495, -0.3, 0.064, 0.062, 0.092],
      [-0.835, 1.478, -0.3, 0.066, 0.058, 0.09],
      [-0.868, 1.465, -0.3, 0.061, 0.052, 0.084],
      [-0.96, 1.425, -0.3, 0.043, 0.041, 0.054],
      [-1.045, 1.39, -0.3, 0.037, 0.035, 0.04],
      [-1.09, 1.372, -0.3, 0.024, 0.02, 0.026],
    ],
    flaps: [{ points: [[0.045, 1.53, -0.745], [0.135, 1.535, -0.76], [0.2, 1.615, -0.7], [0.105, 1.62, -0.72]], color: [blend(pale, coat, 0.35), back] }],
    horns: [
      { male: 1, sides: 4, color: antler, path: [[0.035, 1.53, -0.78, 0.022], [0.09, 1.66, -0.72, 0.02], [0.19, 1.83, -0.67, 0.018], [0.245, 2.02, -0.7, 0.015], [0.235, 2.18, -0.78, 0.011], [0.2, 2.3, -0.86, 0]] },
      { male: 1, color: antler, path: [[0.05, 1.575, -0.765, 0.014], [0.07, 1.62, -0.88, 0.012], [0.075, 1.74, -0.97, 0]] },
      { male: 1, color: antler, path: [[0.14, 1.74, -0.695, 0.013], [0.175, 1.79, -0.8, 0.011], [0.185, 1.9, -0.87, 0]] },
      { male: 1, color: antler, path: [[0.245, 2.02, -0.7, 0.012], [0.3, 2.12, -0.66, 0.009], [0.32, 2.25, -0.66, 0]] },
    ],
    fore: {
      hip: [0.86, -0.36],
      knee: [0.43, -0.365],
      rings: [
        [0.96, -0.35, 0.05, 0.1, 0.075, 0.1],
        [0.82, -0.355, 0.055, 0.12, 0.11, 0.4],
        [0.68, -0.365, 0.047, 0.085, 0.108, 0.9],
        [0.52, -0.36, 0.031, 0.046, 0.1],
        [0.43, -0.368, 0.032, 0.042, 0.1],
        [0.36, -0.362, 0.023, 0.028, 0.1],
        [0.11, -0.36, 0.021, 0.026, 0.1],
        [0.075, -0.372, 0.028, 0.034, 0.1],
        [0, -0.39, 0.036, 0.048, 0.1],
      ],
    },
    hind: {
      hip: [0.92, 0.42],
      knee: [0.47, 0.57],
      rings: [
        [1.01, 0.4, 0.05, 0.12, 0.075, 0.1],
        [0.86, 0.42, 0.058, 0.17, 0.115, 0.4],
        [0.73, 0.445, 0.055, 0.15, 0.115, 0.85],
        [0.6, 0.505, 0.036, 0.085, 0.11],
        [0.47, 0.578, 0.028, 0.044, 0.105],
        [0.39, 0.565, 0.024, 0.032, 0.105],
        [0.11, 0.53, 0.022, 0.027, 0.105],
        [0.075, 0.52, 0.028, 0.034, 0.105],
        [0, 0.505, 0.036, 0.048, 0.105],
      ],
    },
    tailJoint: [1.0, 0.63],
    tail: [
      [0.62, 1.0, 0.9, 0.035, 0.035, 0.03, 0.3],
      [0.69, 0.95, 0.5, 0.038, 0.03, 0.03, 1],
      [0.72, 0.83, 0.2, 0.012, 0.01, 0.01, 1],
    ],
    paint: {
      torso: (t, side) => (t > 0.8 ? pale : t > 0.7 && side > 0 ? blend(sides[side], pale, 0.3) : sides[side]),
      neck: (t, side) => (side === 3 && t > 0.3 ? pale : blend(sides[side], coat, 0.4)),
      mane: (t, side) => blend(lin(0x6a4c38), back, side === 0 ? 0.6 : 0.2),
      head: (ring, side) => {
        if (ring >= 5 || (ring === 2 && side === 1)) return dark; // the nose, the eyes
        if (side === 3) return pale;
        return side === 2 || ring === 4 ? blend(coat, belly, 0.35) : coat;
      },
      leg: (t) => (t > 0.95 ? dark : t < 0.15 ? sides[2] : blend(coat, leg, Math.min(1, t * 1.8))),
      tail: (t, side) => (side === 0 ? blend(coat, pale, 0.2) : pale),
    },
  };
}

const BEASTS = { deer };

/**
 * How they move. `walk` and `run` say when each foot comes down as a share of a stride: left hind, left fore, right hind,
 * right fore. The rest is for running: how far the knees bend, in radians, how high the feet lift, how far the body rocks,
 * in radians, and how high it bounces.
 */
export const GAITS = {
  deer: { walk: [0, 0.25, 0.5, 0.75], run: [0, 0.5, 0.1, 0.62], bend: 1.35, lift: 0.16, rock: 0.13, bounce: 0.16 },
};

export const shapeOf = (kind) => fourLegs(BEASTS[kind](), uneven(kind.length));
