// The keeper's camp: a ring of stones with a small fire, a kettle, and what one old person can carry. Its front looks to the
// path. The hearths beside the other ways are built like this one, but they are cold.

import { box } from '../castles/parts.js';
import { paint } from '../castles/shape.js';
import { pole, seat } from '../castles/things.js';
import { ring, round, sweep } from '../castles/walls.js';
import { style as hall } from './ruins.js';

export const style = { ...hall, seed: 57, paints: { ...hall.paints, stone: paint(0x857d74, 0x746d66, 0.08), iron: paint(0x3a393c), ash: paint(0x6b645c, 0x57504a, 0.1), canvas: paint(0x8d8266, 0x776d55, 0.06) } };

/** How high a flame is that burns in the hearth, and how far above the ground it begins. */
export const FLAME = { size: 0.62, up: 0.08 };

/** A ring of stones around ashes and charred sticks. Nobody steps into it. */
export function hearth(shape) {
  const { stone, char, ash } = shape.paints;
  for (let i = 0; i < 9; i++) {
    shape.place([0, 0, 0], i * 40 + 6 * shape.random(), () => {
      const [w, h] = [0.12 + 0.04 * shape.random(), 0.13 + 0.08 * shape.random()];
      box(shape, [-w, w], [-0.25, h], [0.42, 0.64], stone, { slope: 0.05, light: 1.05 });
    });
  }
  sweep(shape, ring(round(9, 0.48)), [[-0.25, 0], [0.04, 0], [0.04, -0.52]], { paint: ash, fine: 0.4 });
  for (const turn of [15, 100, 190, 290]) shape.place([0, 0, 0], turn, () => pole(shape, [0.05, 0.02, 0.4], [-0.03, 0.36, 0.02], 0.045, 5, char, char));
  shape.solidRound(0, 0, 0.7, 1.6);
}

export function draw(shape) {
  const { wood, cut, cloth, iron, canvas } = shape.paints;
  hearth(shape);
  shape.fire([0, FLAME.up, 0], FLAME.size);
  shape.place([-0.15, 0, -1.38], 6, () => seat(shape));
  // A few split logs, a rolled blanket and a pack, within reach of it.
  shape.place([-1.35, 0, -1.35], 40, () => {
    for (const [x, y] of [[-0.17, 0.08], [0, 0.08], [0.17, 0.08], [-0.08, 0.23], [0.09, 0.23]]) pole(shape, [x, y, -0.28], [x + 0.02, y, 0.28], 0.085, 6, wood, cut);
  });
  shape.place([1.3, 0, -1.5], -25, () => {
    box(shape, [-0.2, 0.2], [-0.03, 0.46], [-0.14, 0.14], canvas, { slope: 0.08 });
    pole(shape, [-0.27, 0.52, 0], [0.27, 0.52, 0], 0.09, 7, cloth, cloth);
  });
  // The kettle stands on a flat stone by the embers.
  shape.place([0.72, 0, 0.35], 20, () => {
    sweep(shape, ring(round(7, 0.11)), [[-0.02, 0], [0.09, 0.03], [0.19, 0], [0.21, -0.06], [0.24, -0.09], [0.24, -0.1]], { paint: iron, fine: 2 });
  });
}
