// Small things along the ways, which stand on the ground as it comes: cold hearths, where people wake who have fallen, and
// little piles of flat stones, each for a warm stone on top.

import { lin } from '../config.js';
import { stone } from '../folk/stones.js';
import { WAYSIDE } from '../layout.js';
import { hearth, style as camp } from './camp.js';

/** The whole valley is its site. */
export const SITE = { id: 'wayside', x: 0, y: 0, z: 0, gate: [0, 1] };

export const style = { ...camp, seed: 91, deep: 0.5 };

/** How high the top of a pile is. */
export const PILE = 0.36;

const GREYS = [0x857d74, 0x9a9288, 0x7b736a].map(lin);

/** Three flat stones on top of each other. */
function pile(shape, seed) {
  for (const [i, [size, middle]] of [[[0.5, 0.18, 0.42], 0.07], [[0.36, 0.13, 0.32], 0.21], [[0.25, 0.1, 0.23], 0.31]].entries()) {
    const { position, color } = stone({ size, seed: seed * 7 + i, block: 1.45, cuts: 9 });
    const grey = GREYS[(i + seed) % 3];
    const corner = (k) => [position[k] + (i % 2 ? 0.03 : -0.02), position[k + 1] + middle, position[k + 2] + 0.02 * i];
    for (let k = 0; k < position.length; k += 9) shape.tri(corner(k), corner(k + 3), corner(k + 6), grey.map((v, c) => v * color[k + c]));
  }
  shape.solidRound(0, 0, 0.24, PILE);
}

/** `heightAt(x, z)` tells how high the ground is. */
export function draw(shape, heightAt) {
  const on = (x, z, turn, put) => shape.place([x, heightAt(x, z), z], turn, () => shape.upon(0, shape.deep, put));
  WAYSIDE.fires.forEach(({ x, z }, i) => on(x, z, 50 * i, () => hearth(shape)));
  WAYSIDE.cairns.forEach(([x, z], i) => on(x, z, 80 * i, () => pile(shape, i + 1)));
}
