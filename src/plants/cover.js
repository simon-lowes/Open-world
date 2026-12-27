// What grows around the player's feet: grass, meadow, ferns, reeds and flowers.
//
// The land is ruled into square cells. What grows in a cell depends only on where the cell is, so it looks the same
// whenever the player comes back. A carpet keeps the cells around the player planted: when one falls behind, its place
// in the list goes to a new one in front. This file only fills lists of numbers; src/plants.js draws them.

import { GROUND, lin, PALETTE } from '../config.js';
import { HERDS, OPEN } from '../layout.js';
import { hash, lerp, noise, random, smooth } from '../world/noise.js';
import { NUMBERS_PER_PLANT } from './standing.js';
import { UNDERGROWTH } from './undergrowth.js';

/**
 * A thick carpet lies close by, and thinner, simpler ones around it. Each begins `from` so many metres on and ends at
 * its `reach`. `density` is plants per square metre.
 */
export const CARPETS = [
  { level: 0, from: 0.01, reach: 13, density: 6, size: 1 },
  { level: 1, from: 8, reach: 31, density: 1.4, size: 1.15 },
  { level: 2, from: 21, reach: 78, density: 0.28, size: 1.4 },
];
const ACROSS = 13; // cells from one side of a carpet to the other: twelve to fill its width, and one to spare

const straw = lin(PALETTE.dryGrass);
const fernGreen = lin(0x5f8a3a);
const reedGreen = lin(0x8c9a4a);
const PETALS = [lin(0xf4efe2), lin(0xe8bf3a), lin(0x9a7bc4)];

function tint(plant, color, t) {
  for (let i = 0; i < 3; i++) plant.color[i] = lerp(plant.color[i], color[i], t);
}

const WARRENS = HERDS.filter((herd) => herd.kind === 'rabbit');

/** How short rabbits and people keep the grass: 1 around burrows and on trodden spots, 0 where there are none. */
export function cropped(x, z) {
  let most = 0;
  for (const w of WARRENS) {
    const far = Math.hypot(x - w.x, z - w.z);
    if (far < 13) most = Math.max(most, 1 - smooth(5, 10, far + 2.5 * noise(x / 5, z / 5)));
  }
  for (const [ox, oz, radius] of OPEN) most = Math.max(most, 1 - smooth(radius - 1, radius + 1, Math.hypot(x - ox, z - oz)));
  return most;
}

/** Decide what grows at a spot. Fills in `plant`, or returns false where nothing does. */
function choose(world, x, z, ground, rand, plant) {
  const patch = 0.5 + 0.5 * noise(x / 13, z / 13); // thick and thin patches
  for (let i = 0; i < 3; i++) plant.color[i] = ground.color[i];
  plant.size = 0.75 + rand() * 0.55;
  plant.kind = UNDERGROWTH.grass;

  switch (ground.kind) {
    case GROUND.shore: {
      const above = ground.y - world.waterAt(x, z);
      if (above > 0.5) {
        tint(plant, straw, 0.4);
        return rand() < 0.16 * patch;
      }
      if (above < -0.45 || noise(x / 9, z / 9 + 40) < 0.05 || cropped(x, z) > 0.5) return false;
      plant.kind = UNDERGROWTH.reeds;
      tint(plant, reedGreen, 0.8);
      return true;
    }
    case GROUND.forest: {
      if (rand() > 0.22 * patch) {
        plant.size *= 0.8;
        return rand() < 0.35 * patch;
      }
      plant.kind = UNDERGROWTH.fern;
      plant.size *= 1.1;
      tint(plant, fernGreen, 0.7);
      return true;
    }
    case GROUND.grass:
    case GROUND.meadow: {
      const short = cropped(x, z);
      if (short > 0) {
        plant.size *= lerp(1, 0.38, short);
        if (rand() < short) return rand() < 0.5 + 0.5 * patch; // nothing but grass
      }
      // Flowers grow in drifts of one colour.
      if (noise(x / 11 + 70, z / 11) > 0.32 && rand() < 0.3) {
        const color = Math.floor(hash(Math.floor(x / 26), Math.floor(z / 26)) * PETALS.length);
        plant.kind = color === 2 ? UNDERGROWTH.bell : UNDERGROWTH.daisy;
        tint(plant, PETALS[color], 1);
        return true;
      }
      if (ground.kind === GROUND.grass || rand() > 0.3 + 0.6 * patch) return rand() < 0.35 + 0.65 * patch;
      plant.kind = UNDERGROWTH.tallGrass;
      tint(plant, straw, 0.25 + 0.35 * rand());
      return true;
    }
    default:
      return false;
  }
}

/** Is there a wall, a floor, a trunk or a boulder on this spot? */
function built(world, x, y, z) {
  for (const c of world.collidersNear(x, z)) {
    if (c.y1 < y + 0.05 || c.y0 > y + 1) continue;
    const dx = x - c.x;
    const dz = z - c.z;
    if (c.kind === 'cyl' ? Math.hypot(dx, dz) < c.r : Math.abs(dx * c.cos + dz * c.sin) < c.hx && Math.abs(dz * c.cos - dx * c.sin) < c.hz) return true;
  }
  return false;
}

/**
 * One carpet of plants around the player, as an entry of CARPETS describes it.
 * `firstShape` is where the ground plants begin in the list of all shapes, and `onChange(first, count)` is called for
 * every stretch of `numbers` that has been rewritten.
 */
export function createCarpet(world, { reach, density, size }, firstShape, onChange) {
  const cell = (2 * reach) / (ACROSS - 1);
  const each = Math.round(density * cell * cell); // plants in a cell
  const cells = ACROSS * ACROSS;
  const numbers = new Float32Array(cells * each * NUMBERS_PER_PLANT);
  const planted = new Int32Array(cells * 2).fill(2 ** 30); // which cell lies in each place of the list
  const half = (ACROSS - 1) / 2;
  const nearestFirst = Array.from({ length: cells }, (_, i) => [(i % ACROSS) - half, Math.floor(i / ACROSS) - half]);
  nearestFirst.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
  const wrap = (i) => ((i % ACROSS) + ACROSS) % ACROSS;
  const ground = {};
  const plant = { color: [0, 0, 0] };

  function fill(place, i, j) {
    const rand = random(hash(i, j) * 2 ** 32 + ACROSS * reach);
    for (let k = 0; k < each; k++) {
      const o = (place * each + k) * NUMBERS_PER_PLANT;
      const x = (i + rand()) * cell;
      const z = (j + rand()) * cell;
      numbers[o + 3] = 0;
      world.groundAt(x, z, ground);
      if (!choose(world, x, z, ground, rand, plant) || built(world, x, ground.y, z)) continue;
      const shade = 0.94 + rand() * 0.12;
      numbers[o] = x;
      numbers[o + 1] = ground.y;
      numbers[o + 2] = z;
      numbers[o + 3] = plant.size * size;
      numbers[o + 4] = rand() * Math.PI * 2;
      numbers[o + 5] = firstShape + plant.kind.first + Math.floor(rand() * plant.kind.count);
      numbers[o + 6] = reach * (0.55 + 0.45 * rand()); // thinning out towards the edge
      for (let c = 0; c < 3; c++) numbers[o + 7 + c] = plant.color[c] * shade;
      numbers[o + 10] = ground.normal[0] / ground.normal[1];
      numbers[o + 11] = ground.normal[2] / ground.normal[1];
    }
    onChange(place * each * NUMBERS_PER_PLANT, each * NUMBERS_PER_PLANT);
  }

  return {
    numbers,
    count: cells * each,
    /** Plant up to `most` of the cells that are still missing around a point, nearest first. */
    plant(x, z, most) {
      const middleX = Math.floor(x / cell);
      const middleZ = Math.floor(z / cell);
      let left = most;
      for (let n = 0; n < cells && left > 0; n++) {
        const i = middleX + nearestFirst[n][0];
        const j = middleZ + nearestFirst[n][1];
        const place = wrap(i) + wrap(j) * ACROSS;
        if (planted[place * 2] === i && planted[place * 2 + 1] === j) continue;
        planted[place * 2] = i;
        planted[place * 2 + 1] = j;
        fill(place, i, j);
        left--;
      }
    },
  };
}
