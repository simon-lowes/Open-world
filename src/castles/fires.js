// The fires that light the castles where the sun does not reach. Each is drawn at the origin of the current part.

import { box } from './parts.js';
import { rect, ring, round, sweep } from './walls.js';

/** A great bowl of fire on three broad steps, for the middle of a court. */
export function firebowl(shape) {
  const { trim, stone, iron, dark } = shape.paints;
  sweep(shape, ring(round(8, 2.3)), [[-0.3, 0], [0.42, 0, stone], [0.42, -0.62, trim], [0.84, -0.62, stone], [0.84, -1.24, trim], [1.5, -1.4, stone], [1.5, -2.12, trim]], { fine: 1.4 });
  sweep(shape, ring(round(8, 1.3)), [[1.5, -0.72], [2.05, -0.02, iron], [2.2, 0, iron], [2.2, -0.12, iron], [2, -0.3, dark], [2, -1.2, dark]], { fine: 0.6 });
  shape.solidRound(0, 0, 2.2, 0.42);
  shape.solidRound(0, 0, 1.6, 0.84);
  shape.solidRound(0, 0, 1.25, 3.4); // nobody climbs into the flames
  shape.fire([0, 2, 0], 2.1);
}

/** A small basket of fire on an iron stand. */
export function brazier(shape) {
  const { iron, dark } = shape.paints;
  for (const turn of [0, 120, 240]) {
    shape.place([0, 0, 0], turn, () => box(shape, [-0.035, 0.035], [-0.1, 0.95], [0, 0.07], iron, { at: (x, y, z) => [x, y, z + 0.34 - 0.2 * Math.min(1, y / 0.95)] }));
  }
  sweep(shape, ring(round(7, 0.4)), [[0.85, -0.22], [1.25, 0, iron], [1.32, 0, iron], [1.32, -0.06, iron], [1.22, -0.1, dark], [1.22, -0.36, dark]], { paint: iron, fine: 0.8 });
  shape.solidRound(0, 0, 0.42, 2.2);
  shape.fire([0, 1.2, 0], 0.85);
}

/** A torch on the wall behind it, too high up to bump into. */
export function torch(shape) {
  const { iron, wood, dark } = shape.paints;
  const lean = (x, y, z) => [x, y, z + 0.1 + 0.16 * (y + 0.5)]; // away from the wall
  box(shape, [-0.09, 0.09], [-0.42, -0.2], [-0.1, 0.05], iron, { under: true });
  box(shape, [-0.045, 0.045], [-0.5, 0], [-0.045, 0.045], wood, { at: lean, under: true });
  shape.place([0, 0, 0.18], 0, () => {
    sweep(shape, ring(round(6, 0.14)), [[-0.08, -0.08], [0.1, 0, iron], [0.14, 0, iron], [0.14, -0.04, iron], [0.08, -0.06, dark], [0.08, -0.13, dark]], { paint: iron, fine: 1.5 });
    shape.fire([0, 0.06, 0], 0.55, 0.5);
  });
}

/** A smith's hearth against the wall behind it: a bed of coals under a hood that leads the smoke up the wall. */
export function forge(shape) {
  const { stone, trim, iron, dark } = shape.paints;
  shape.place([0, 0, 0.75], 0, () => {
    sweep(shape, ring(rect(2.3, 1.5)), [[-0.2, 0], [0.78, 0], [0.78, 0.07, trim], [0.92, 0.07, trim], [0.92, -0.28, trim], [0.74, -0.28, dark], [0.74, -0.75, dark]], { paint: stone, fine: 1.8 });
    shape.solidBox(0, 0, 2.44, 1.64, 3); // nobody climbs into the coals
  });
  // The hood stands on two iron posts in front and leans back against the wall.
  for (const x of [-1.05, 1.05]) box(shape, [x - 0.05, x + 0.05], [0.9, 2.2], [1.3, 1.4], iron);
  shape.place([0, 0, 0.7], 0, () => {
    sweep(shape, ring(rect(2.4, 1.6)), [[2.1, -0.3, dark], [2.1, 0, stone], [2.4, 0, trim], [4.3, -0.62, stone], [6.4, -0.66, stone], [6.4, -0.56, trim], [6.7, -0.56, trim], [6.7, -0.8, dark]], { paint: stone, fine: 1.4 });
  });
  shape.fire([0, 0.78, 0.75], 0.75, 0.9);
}
