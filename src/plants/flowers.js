// Finds the flowers around the player, for butterflies to sit on. Flowers are looked up in the same lists of numbers that
// the graphics card draws them from, and grow and bend here just as they do in the shader in material.js.

import { smooth } from '../world/noise.js';
import { NUMBERS_PER_TRIANGLE } from './shape.js';
import { NUMBERS_PER_PLANT } from './standing.js';
import { UNDERGROWTH } from './undergrowth.js';

const CLOSE = 0.4; // the share of looks that go to the thick carpet right around the player

/** The highest corner of a packed shape: x, y, z, and how far the wind moves it. */
function topOf(shape) {
  let top = [0, -1, 0, 0];
  for (let i = 0; i < shape.length; i += NUMBERS_PER_TRIANGLE) {
    for (let k = i; k < i + 12; k += 4) if (shape[k + 1] > top[1]) top = shape.slice(k, k + 4);
  }
  return top;
}

/** How hard the wind blows at a spot: wind() in material.js. */
function gustAt(x, z, time) {
  const gust = 0.5 + 0.5 * Math.sin(0.034 * x + 0.021 * z - 0.55 * time + 2 * Math.sin(0.019 * z - 0.012 * x));
  const rock = Math.sin(1.7 * time + 0.71 * x + 1.13 * z);
  return 0.75 * gust * gust + 0.25 * rock * (0.35 + gust);
}

/**
 * @param carpets a function that gives the carpets as they are now, each { numbers, count, level, from }; see cover.js
 * @param shapes the shapes of undergrowth.js, and `first` the number of the first one in the carpets' lists
 */
export function createFlowers(carpets, shapes, first) {
  const tops = shapes.map((levels, shape) => {
    const blooms = [UNDERGROWTH.daisy, UNDERGROWTH.bell].some((kind) => shape >= kind.first && shape < kind.first + kind.count);
    return blooms ? levels.map(topOf) : null;
  });

  /** How much of its full size a plant shows at this distance. */
  function grown({ numbers, from }, o, eye) {
    const far = Math.hypot(numbers[o] - eye.x, numbers[o + 1] - eye.y, numbers[o + 2] - eye.z);
    const reach = numbers[o + 6];
    return (1 - smooth(0.7 * reach, reach, far)) * smooth(0.7 * from, from, far);
  }

  return {
    /** Look at one plant around the player, picked by chance. If it is a flower in bloom, it is returned, and otherwise null. */
    look(rand, eye) {
      const carpet = carpets()[rand() < CLOSE ? 0 : 1];
      const { numbers } = carpet;
      const o = Math.floor(rand() * carpet.count) * NUMBERS_PER_PLANT;
      if (!(numbers[o + 3] > 0) || !tops[numbers[o + 5] - first] || grown(carpet, o, eye) < 0.9) return null;
      return { carpet, o, x: numbers[o], z: numbers[o + 2] };
    },

    /** Puts x, y and z of the top of a flower into `out`. Returns false when that flower is no longer there. */
    topAt({ carpet, o, x, z }, eye, time, out) {
      const { numbers, level } = carpet;
      if (carpets()[level] !== carpet || numbers[o] !== x || numbers[o + 2] !== z) return false;
      const share = grown(carpet, o, eye);
      if (share < 0.6) return false;
      const size = numbers[o + 3] * share;
      const [right, up, back, sway] = tops[numbers[o + 5] - first][level];
      const [c, s] = [Math.cos(numbers[o + 4]) * size, Math.sin(numbers[o + 4]) * size];
      const [dx, dz] = [c * right + s * back, c * back - s * right];
      const push = gustAt(x, z, time) * sway * size;
      out.x = x + dx + 0.86 * push;
      out.y = numbers[o + 1] + up * size - numbers[o + 10] * dx - numbers[o + 11] * dz;
      out.z = z + dz + 0.5 * push;
      return true;
    },
  };
}
