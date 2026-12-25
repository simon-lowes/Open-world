// What swans, ducks and fish look like. Sizes are in metres, for an animal of size 1, and y = 0 is the surface of the water.
//
// They are built like the four-legged animals in beasts.js, from rings along the body, but have no legs. The shader in
// drawing.js moves a swan's neck and head as it moves a deer's. A fish has its tail half where others have a neck.
// Rings are [z, y, how far the ring leans back, half width, height above, height below, how far it follows its part,
// how much the back is that of a bird with two folded wings on it].

import { lin } from '../config.js';
import { blend, Body, halfRing, PART, ROUND, SLIM, uneven } from './body.js';

/** A back with two folded wings on it, and a furrow between them. */
const WINGED = [[0, 0.58], [0.46, 1], [0.97, 0.36], [0.8, -0.6], [0, -1]];

/** A skin over one part of the body. `paint(ring, side)` gives its colours, `male` says who has it; see body.js. */
function cover(body, part, rings, paint, { outline = ROUND, male = 0, ends = [true, true] } = {}) {
  const skin = rings.map(([z, y, lean, wide, top, low, follow = 1, wings = 0]) =>
    halfRing(wings ? outline.map((p, i) => blend(p, WINGED[i], wings)) : outline, [y, z], lean, wide, top, low, part, follow, male));
  body.skin(skin, false, paint);
  const back = Math.sign(rings.at(-1)[0] - rings[0][0]);
  if (ends[0]) body.cap(skin[0], [0, 0, -back], paint(0, 1));
  if (ends[1]) body.cap(skin.at(-1), [0, 0, back], paint(skin.length - 2, 1));
}

/** Joints for the parts it has, [y, z] each. The other parts are missing and never turn. */
function jointed(joints) {
  const all = Array.from({ length: 12 }, () => [0, 0]);
  for (const [part, at] of Object.entries(joints)) all[PART[part]] = at;
  return all;
}

const colors = (hexes) => Object.fromEntries(Object.entries(hexes).map(([name, hex]) => [name, lin(hex)]));

/** A mute swan with its wings arched over its back. */
function swan(shade) {
  const body = new Body(shade);
  const { white, shadow, bill, black } = colors({ white: 0xf6f3ea, shadow: 0xdcdcd8, bill: 0xd9803a, black: 0x26242a });
  cover(body, PART.body, [
    [-0.53, 0.12, 0, 0.05, 0.05, 0.08], [-0.46, 0.13, 0, 0.15, 0.14, 0.2], [-0.29, 0.15, 0, 0.23, 0.19, 0.26, 1, 0.1], [-0.12, 0.17, 0, 0.27, 0.27, 0.28, 1, 1],
    [0.13, 0.19, 0, 0.275, 0.31, 0.3, 1, 1], [0.38, 0.23, 0, 0.21, 0.26, 0.3, 1, 1], [0.57, 0.28, 0, 0.11, 0.15, 0.2, 1, 0.8], [0.72, 0.32, 0, 0.03, 0.04, 0.04],
  ], (k, side) => (side === 3 ? shadow : white));
  cover(body, PART.tail, [
    [0.42, 0.13, 0, 0.13, 0.05, 0.06, 0.2], [0.62, 0.17, 0, 0.09, 0.02, 0.02], [0.78, 0.22, 0, 0.02, 0.008, 0.008],
  ], () => white, { outline: SLIM });
  cover(body, PART.neck, [
    [-0.28, 0.17, 0.8, 0.12, 0.13, 0.15, 0.05], [-0.43, 0.28, 0.8, 0.078, 0.085, 0.09, 0.2], [-0.525, 0.41, 1.24, 0.056, 0.06, 0.062, 0.42], [-0.53, 0.54, 1.78, 0.046, 0.049, 0.049, 0.6],
    [-0.48, 0.67, 1.94, 0.041, 0.044, 0.044, 0.76], [-0.435, 0.8, 1.71, 0.04, 0.042, 0.042, 0.9], [-0.45, 0.91, 1.1, 0.041, 0.045, 0.045, 1], [-0.48, 0.945, 0.6, 0.04, 0.043, 0.043, 1],
  ], () => white, { ends: [false, false] });
  cover(body, PART.head, [
    [-0.45, 0.95, 0.1, 0.034, 0.034, 0.05], [-0.5, 0.955, -0.15, 0.049, 0.047, 0.052], [-0.565, 0.938, -0.3, 0.043, 0.041, 0.045],
    [-0.61, 0.92, -0.35, 0.029, 0.034, 0.03], [-0.64, 0.903, -0.35, 0.023, 0.026, 0.02], [-0.735, 0.86, -0.35, 0.022, 0.014, 0.012], [-0.76, 0.848, -0.35, 0.014, 0.008, 0.008],
  ], (ring) => (ring < 2 ? white : ring === 2 || ring === 5 ? black : bill));
  return { body, joints: jointed({ neck: [0.22, -0.34], head: [0.93, -0.475], tail: [0.13, 0.42] }) };
}

/** A mallard. The drake has a green head with a white collar, a brown breast and pale flanks; the duck is all in browns. */
function duck(shade) {
  const body = new Body(shade);
  const drake = colors({ head: 0x24583c, collar: 0xeeeadd, breast: 0x5b3a2b, flank: 0xc3beb2, back: 0x82766a, stern: 0x27262c, tail: 0xe2ddd0, bill: 0xcfae3c });
  const hen = colors({ head: 0x97774f, collar: 0x8b6b48, breast: 0x8a6643, flank: 0xa07d55, back: 0x6a5038, stern: 0x7c5f42, tail: 0xb59a74, bill: 0xb27038 });
  for (const [wears, male] of [[drake, 1], [hen, -1]]) {
    cover(body, PART.body, [
      [-0.235, 0.05, 0, 0.02, 0.025, 0.04], [-0.2, 0.055, 0, 0.075, 0.065, 0.09], [-0.1, 0.065, 0, 0.108, 0.088, 0.12, 1, 0.2], [0.03, 0.07, 0, 0.12, 0.108, 0.125, 1, 1],
      [0.14, 0.08, 0, 0.1, 0.095, 0.12, 1, 1], [0.22, 0.095, 0, 0.062, 0.057, 0.08, 1, 0.8], [0.285, 0.107, 0, 0.02, 0.02, 0.03],
    ], (k, side) => (k < 2 ? wears.breast : k === 5 ? wears.stern : side < 2 ? blend(wears.back, wears.flank, 0.3 * side) : wears.flank), { male });
    cover(body, PART.tail, [
      [0.2, 0.07, 0, 0.05, 0.03, 0.035, 0.2], [0.29, 0.1, 0, 0.045, 0.012, 0.012], [0.36, 0.135, 0, 0.012, 0.005, 0.005],
    ], (k, side) => (side === 0 ? blend(wears.stern, wears.tail, 0.5) : wears.tail), { outline: SLIM, male });
    cover(body, PART.neck, [
      [-0.13, 0.08, 0.8, 0.07, 0.07, 0.08, 0.1], [-0.19, 0.155, 1.15, 0.046, 0.046, 0.048, 0.6], [-0.203, 0.185, 1.35, 0.041, 0.042, 0.042, 0.85], [-0.205, 0.235, 1.45, 0.038, 0.04, 0.04, 1],
    ], (k) => [wears.breast, wears.collar, wears.head][k], { male, ends: [false, false] });
    cover(body, PART.head, [
      [-0.155, 0.255, 0, 0.026, 0.026, 0.03], [-0.195, 0.265, -0.1, 0.047, 0.043, 0.046], [-0.245, 0.256, -0.15, 0.042, 0.037, 0.038],
      [-0.27, 0.247, -0.15, 0.024, 0.02, 0.02], [-0.33, 0.232, -0.1, 0.024, 0.009, 0.01], [-0.352, 0.228, -0.1, 0.014, 0.005, 0.005],
    ], (ring) => (ring < 3 ? wears.head : wears.bill), { male });
  }
  return { body, joints: jointed({ neck: [0.11, -0.16], head: [0.245, -0.205], tail: [0.08, 0.22] }) };
}

/** A trout. Its tail half swings from side to side. */
function fish(shade) {
  const body = new Body(shade);
  const { back, side, blush, belly, fin } = colors({ back: 0x6d7a62, side: 0xc9c9ba, blush: 0xd19a86, belly: 0xf4efe4, fin: 0x86785c });
  const scales = (k, i) => [back, blend(side, blush, k === 2 ? 0.35 : 0.1), belly][i];
  cover(body, PART.body, [
    [-0.27, 0, 0, 0.006, 0.01, 0.012], [-0.23, 0, 0, 0.028, 0.038, 0.04], [-0.12, 0, 0, 0.042, 0.066, 0.068], [0, 0, 0, 0.041, 0.066, 0.064],
  ], scales, { outline: SLIM, ends: [true, false] });
  cover(body, PART.neck, [
    [0, 0, 0, 0.041, 0.066, 0.064, 0], [0.1, 0, 0, 0.028, 0.046, 0.043, 0.6], [0.2, 0, 0, 0.012, 0.022, 0.021, 1],
  ], scales, { outline: SLIM, ends: [false, true] });
  const flat = (part, corners) => {
    for (const x of [0.004, -0.004]) body.facet(...corners.map(([z, y]) => [x, y, z, part]), [x, 0, 0], fin, true);
  };
  flat(PART.head, [[0.17, 0], [0.295, 0.08], [0.262, 0]]);
  flat(PART.head, [[0.17, 0], [0.262, 0], [0.295, -0.08]]);
  flat(PART.body, [[-0.05, 0.062], [0.015, 0.1], [0.03, 0.055]]);
  for (const up of [1, -1]) body.facet([0.034, -0.034, -0.15, PART.body], [0.095, -0.066, -0.08, PART.body], [0.034, -0.05, -0.1, PART.body], [0.2, up, 0], fin);
  return { body, joints: jointed({ neck: [0, 0], head: [0, 0.2] }) };
}

const SWIMMERS = { swan, duck, fish };

/** @returns { body, joints }, like fourLegs() in body.js */
export const swimmer = (kind) => SWIMMERS[kind](uneven(kind.length + 40));
