// What grows around the player's feet: grass, meadow, ferns, reeds and flowers.
//
// The land is ruled into square cells. What grows in a cell depends only on where the cell is, so it looks the same
// whenever the player comes back. A carpet keeps the cells around the player planted: when one falls behind, its place
// in the list goes to a new one in front. This file only fills lists of numbers; src/plants.js draws them.

import { GROUND, lin, PALETTE } from '../config.js';
import { hash, noise, random } from '../world/noise.js';
import { mix } from './shape.js';
import { NUMBERS_PER_PLANT } from './standing.js';
import { UNDERGROWTH } from './undergrowth.js';

/** Carpets lie on top of each other: a thick one close by and thinner, simpler ones that reach further. */
export const CARPETS = [
  { level: 0, reach: 14, cell: 4, each: 60, size: 1 },
  { level: 1, reach: 34, cell: 8, each: 64, size: 1.15 },
  { level: 2, reach: 76, cell: 16, each: 72, size: 1.5 },
];

const straw = lin(PALETTE.dryGrass);
const fernGreen = lin(0x5f8a3a);
const reedGreen = lin(0x8c9a4a);
const PETALS = [lin(0xf4efe2), lin(0xe8bf3a), lin(0x9a7bc4)];

/**
 * Decide what grows at a spot. Fills `plant` with { kind, size, color } and returns false where nothing does.
 */
function choose(world, x, z, ground, rand, plant) {
  const patch = 0.5 + 0.5 * noise(x / 13, z / 13); // thick and thin patches
  plant.color[0] = ground.color[0];
  plant.color[1] = ground.color[1];
  plant.color[2] = ground.color[2];
  plant.size = 0.75 + rand() * 0.55;
  const tint = (color, t) => {
    for (let i = 0; i < 3; i++) plant.color[i] = mix(plant.color[i], color[i], t);
  };

  if (ground.kind === GROUND.shore) {
    const above = ground.y - world.waterAt(x, z);
    if (above < -0.45 || above > 0.5 || noise(x / 9, z / 9 + 40) < 0.05) return false;
    plant.kind = UNDERGROWTH.reeds;
    tint(reedGreen, 0.8);
    return true;
  }
  if (ground.kind === GROUND.forest) {
    if (rand() < 0.22 * patch) {
      plant.kind = UNDERGROWTH.fern;
      plant.size *= 1.1;
      tint(fernGreen, 0.7);
      return true;
    }
    plant.kind = UNDERGROWTH.grass;
    plant.size *= 0.8;
    return rand() < 0.35 * patch;
  }
  if (ground.kind !== GROUND.grass && ground.kind !== GROUND.meadow) return false;

  // Flowers grow in drifts of one colour.
  const drift = noise(x / 11 + 70, z / 11);
  if (drift > 0.32 && rand() < 0.3) {
    const color = Math.floor(hash(Math.floor(x / 26), Math.floor(z / 26)) * PETALS.length);
    plant.kind = color === 2 ? UNDERGROWTH.bell : UNDERGROWTH.daisy;
    tint(PETALS[color], 1);
    return true;
  }
  if (ground.kind === GROUND.meadow && rand() < 0.3 + 0.6 * patch) {
    plant.kind = UNDERGROWTH.tallGrass;
    tint(straw, 0.25 + 0.35 * rand());
    return true;
  }
  plant.kind = UNDERGROWTH.grass;
  return rand() < 0.35 + 0.65 * patch;
}

/**
 * One carpet of plants around the player.
 * `firstShape` is where the ground plants begin in the list of all shapes.
 * `plant(x, z, cells)` plants up to so many missing cells, nearest first, and calls `onChange(first, count)` for each
 * stretch of `numbers` it has rewritten.
 */
export function createCarpet(world, { reach, cell, each, size }, firstShape, onChange) {
  const across = Math.ceil((2 * reach) / cell) + 1;
  const numbers = new Float32Array(across * across * each * NUMBERS_PER_PLANT);
  const planted = new Int32Array(across * across * 2).fill(2 ** 30); // which cell lies in each place of the list
  const order = Array.from({ length: across * across }, (_, i) => [(i % across) - (across >> 1), Math.floor(i / across) - (across >> 1)]);
  order.sort((a, b) => a[0] ** 2 + a[1] ** 2 - b[0] ** 2 - b[1] ** 2);
  const wrap = (i) => ((i % across) + across) % across;
  const ground = { y: 0, normal: [0, 1, 0], color: [0, 0, 0], kind: 0 };
  const plant = { kind: null, size: 1, color: [0, 0, 0] };

  function fill(place, i, j) {
    const rand = random(Math.floor(hash(i, j) * 1e9) + cell);
    for (let k = 0; k < each; k++) {
      const o = (place * each + k) * NUMBERS_PER_PLANT;
      const x = (i + rand()) * cell;
      const z = (j + rand()) * cell;
      numbers[o + 3] = 0;
      world.groundAt(x, z, ground);
      if (!choose(world, x, z, ground, rand, plant)) continue;
      const [nx, ny, nz] = ground.normal;
      const shade = 0.94 + rand() * 0.12;
      numbers[o] = x;
      numbers[o + 1] = ground.y;
      numbers[o + 2] = z;
      numbers[o + 3] = plant.size * size;
      numbers[o + 4] = rand() * Math.PI * 2;
      numbers[o + 5] = firstShape + plant.kind.first + Math.floor(rand() * plant.kind.count);
      numbers[o + 6] = reach * (0.55 + 0.45 * rand());
      for (let c = 0; c < 3; c++) numbers[o + 7 + c] = plant.color[c] * shade;
      numbers[o + 10] = nx / ny;
      numbers[o + 11] = nz / ny;
    }
    onChange(place * each * NUMBERS_PER_PLANT, each * NUMBERS_PER_PLANT);
  }

  return {
    numbers,
    count: across * across * each,
    plant(x, z, cells) {
      const middleX = Math.floor(x / cell + (across % 2 ? 0 : 0.5));
      const middleZ = Math.floor(z / cell + (across % 2 ? 0 : 0.5));
      let left = cells;
      for (let n = 0; n < order.length && left > 0; n++) {
        const i = middleX + order[n][0];
        const j = middleZ + order[n][1];
        const place = wrap(i) + wrap(j) * across;
        if (planted[place * 2] === i && planted[place * 2 + 1] === j) continue;
        planted[place * 2] = i;
        planted[place * 2 + 1] = j;
        fill(place, i, j);
        left--;
      }
    },
  };
}
