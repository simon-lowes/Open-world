// The small stuff that flies about: warm chips off a blow, dust off the ground, drops off the water, and the ring of stones
// that jumps up where a wave runs through the ground. Nothing here needs a browser.

import { hash, smooth } from '../world/noise.js';

const MOST = 72; // at once: new ones take the place of the oldest
const FALL = 9; // metres per second, faster every second

/**
 * What can be thrown: how many, how fast up and to the sides, how big, for how many seconds, and how `heavy` they are.
 * `paint` is their colour, and `warm` ones shine.
 */
const KINDS = {
  chips: { count: [8, 12], up: [0.8, 2.6], out: 1.9, size: [0.018, 0.05], life: [0.3, 0.55], heavy: 1, paint: [0.62, 0.28, 0.1], warm: 1 },
  sparks: { count: [18, 24], up: [1.6, 4], out: 1.1, size: [0.012, 0.03], life: [0.5, 1.1], heavy: 0.35, paint: [0.7, 0.34, 0.12], warm: 1 },
  glints: { count: [5, 7], up: [0.7, 1.5], out: 0.5, size: [0.012, 0.024], life: [0.4, 0.8], heavy: 0.2, paint: [0.7, 0.4, 0.16], warm: 1 },
  dust: { count: [9, 12], up: [0.3, 1.1], out: 1.5, size: [0.05, 0.14], life: [0.4, 0.8], heavy: 0.25, paint: [0.33, 0.27, 0.19], warm: 0 },
  drops: { count: [12, 16], up: [1.6, 3.4], out: 1.3, size: [0.03, 0.07], life: [0.5, 0.9], heavy: 1, paint: [0.6, 0.72, 0.76], warm: 0 },
};

/** `rand()` gives numbers from 0 to 1. Every bit is { x, y, z, size, turn, paint, warm, left }, and is there while `left` > 0. */
export function createBits(rand) {
  const all = Array.from({ length: MOST }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, turn: 0, spin: 0, heavy: 1, paint: [0, 0, 0], warm: 0, left: 0, life: 1 }));
  const between = ([a, b]) => a + (b - a) * rand();
  let next = 0;
  return {
    all,
    throw(kind, { x, y, z }) {
      const { count, up, out, size, life, heavy, paint, warm } = KINDS[kind];
      for (let i = Math.round(between(count)); i > 0; i--) {
        const [angle, speed, stays, shade] = [rand() * 2 * Math.PI, out * Math.sqrt(rand()), between(life), 0.8 + 0.4 * rand()];
        Object.assign(all[next], {
          x, y, z, vx: Math.cos(angle) * speed, vy: between(up), vz: Math.sin(angle) * speed,
          size: between(size), turn: rand() * 6, spin: (rand() - 0.5) * 24, heavy, paint: paint.map((v) => v * shade), warm, left: stays, life: stays,
        });
        next = (next + 1) % MOST;
      }
    },
    step(dt) {
      for (const b of all) {
        if (b.left <= 0) continue;
        b.left -= dt;
        b.vy -= FALL * b.heavy * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.z += b.vz * dt;
        b.turn += b.spin * dt;
      }
    },
  };
}

const AROUND = 44; // stones in the ring of a wave

/** The stones that jump up where a wave of a big one is now: { x, y, z, size, turn }. `wave` is one of the fight's. */
export function ringStones({ x, z, r, to }, world) {
  const high = 1 - smooth(0.55 * to, to, r); // it runs out of strength
  const stones = [];
  for (let i = 0; i < AROUND; i++) {
    const chance = hash(i, 7);
    const angle = ((i + 0.6 * chance) / AROUND) * 2 * Math.PI;
    const far = r + 0.5 * (hash(i, 3) - 0.5);
    const [sx, sz] = [x + Math.cos(angle) * far, z + Math.sin(angle) * far];
    const ground = world.heightAt(sx, sz);
    if (world.waterAt(sx, sz) > ground + 0.2) continue;
    const size = (0.16 + 0.16 * chance) * high;
    stones.push({ x: sx, y: ground + (0.05 + 0.3 * hash(i, 11)) * high, z: sz, size, turn: i * 2.4 + 5 * r });
  }
  return stones;
}
