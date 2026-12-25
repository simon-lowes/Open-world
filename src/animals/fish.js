// Fish that leap out of the lake and the river in front of the player, one here and one there. Nothing here needs a browser.

import { clamp, lerp, random } from '../world/noise.js';
import { ahead, FULL_TURN } from './ground.js';

const FISH = 3; // that can be in the air at the same time
const PAUSE = [3.5, 11]; // seconds between one leap and the next
const FAR = [7, 48]; // metres from the player
const SIDEWAYS = 0.75; // radians from the middle of the view
const DEEP = 0.65; // metres of water they need
const FALL = 6.5; // metres per second squared: a little lighter than life, so that there is time to see them
const UNDER = 0.16; // metres below the surface where a leap begins and ends

/**
 * @param splash called with (x, y, z, size) where a fish breaks the surface
 * @returns {{ fish: object[], step(dt: number, player: { x: number, z: number, gaze: number }): void }}
 */
export function createLeaps(world, seed, splash = () => {}) {
  const rand = random(seed);
  const between = ([from, to]) => lerp(from, to, rand());
  let wait = 1;

  const fish = Array.from({ length: FISH }, () => ({
    // src/animals/drawing.js shows these. One that is under water is gone.
    x: 0, y: 0, z: 0, yaw: 0, pitch: 0, size: 1, male: 0, tone: 1, phase: 0, swing: 0, run: 0, neck: 0, head: 0, look: 0, tail: 0, gone: 1,
    leap: null,
  }));

  const deep = (x, z) => world.waterAt(x, z) - world.heightAt(x, z) > DEEP;

  function begin(f, x, z) {
    const yaw = rand() * FULL_TURN;
    const high = between([0.55, 1.05]);
    const long = high * between([1.3, 2]);
    const [tx, tz] = ahead(x, z, yaw, long);
    if (!deep(x, z) || !deep(tx, tz)) return false;
    const takes = 2 * Math.sqrt((2 * (high + UNDER)) / FALL);
    f.leap = { x, z, yaw, high, long, takes, time: 0, out: false, again: rand() < 0.3 };
    Object.assign(f, { yaw, size: between([0.95, 1.5]), tone: between([0.92, 1.08]) });
    return true;
  }

  function fly(f, dt) {
    const { leap } = f;
    leap.time += dt;
    const t = leap.time / leap.takes;
    const rise = leap.high + UNDER;
    const above = 4 * rise * t * (1 - t) - UNDER;
    [f.x, f.z] = ahead(leap.x, leap.z, leap.yaw, leap.long * clamp(t, 0, 1));
    const level = world.waterAt(f.x, f.z);
    f.y = level + above;
    f.pitch = Math.atan2(4 * rise * (1 - 2 * t), leap.long);
    f.look = 1.3 * Math.sin(17 * leap.time);
    f.gone = t < 1 ? 0 : 1;
    const out = above > 0;
    if (out !== leap.out) splash(f.x, level, f.z, f.size * (out ? 0.7 : 1));
    leap.out = out;
    if (t < 1) return;
    f.leap = null;
    if (leap.again) begin(f, ...ahead(f.x, f.z, leap.yaw, 0.6));
  }

  return {
    fish,
    step(dt, player) {
      for (const f of fish) if (f.leap) fly(f, dt);
      wait -= dt;
      if (wait > 0) return;
      wait = between(PAUSE);
      const free = fish.find((f) => !f.leap);
      if (!free) return;
      for (let tries = 0; tries < 6; tries++) {
        const [x, z] = ahead(player.x, player.z, player.gaze + (rand() * 2 - 1) * SIDEWAYS, between(FAR));
        if (begin(free, x, z)) return;
      }
      wait = 1; // no water here: look again soon
    },
  };
}
