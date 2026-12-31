// What there is to hear in the valley apart from the adventure: fires, falling water, wind in high places, rain, the player's
// own feet, and those of the stone folk. How each of them sounds is in src/sounds.js.

import { FINDS, inCastle, LEDGE, PEAK } from './layout.js';
import { smooth } from './world/noise.js';

/** Every place with a sound that goes on: { name, x, y, z, reach }, for createSounds(). `lit` are the fires that do not always burn: { x, y, z, size }. */
export function soundPlaces(world, lit = []) {
  const fires = [...[...world.castles, ...world.finds].flatMap((b) => b.fires), ...lit]
    .map(({ x, y, z, size }) => ({ name: 'fire', x, y, z, reach: 6 + 14 * size }));
  const falls = FINDS.filter((f) => f.drop).map((f) => {
    const [x, z] = inCastle(f, 0, 2); // where the water lands
    return { name: 'falls', x, y: f.y, z, reach: 95 };
  });
  const high = [
    { x: LEDGE.x, y: LEDGE.y, z: LEDGE.z, reach: 90 },
    { x: PEAK.x, y: world.heightAt(PEAK.x, PEAK.z), z: PEAK.z, reach: 160 },
    ...world.castles.filter((c) => c.site.open).map((c) => ({ x: c.site.x, y: c.site.y + 60, z: c.site.z, reach: 75 })), // up on its walls and towers
  ].map((place) => ({ name: 'wind', ...place }));
  return [...fires, ...falls, ...high];
}

const EARS = 1.6; // metres above the feet
const ROUND = [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]]; // metres around the player

/** How loud the rain is where the player stands: all around in the open, and on whatever is over their head. For `sounds.around`. */
export function soundsOfRain({ tops }, { x, y, z }, falling) {
  if (!falling) return { rain: 0, roof: 0 };
  const covered = ROUND.reduce((sum, [dx, dz]) => sum + smooth(0.4, 3, tops.at(x + dx, z + dz) - y - EARS), 0) / ROUND.length;
  return { rain: falling * (1 - 0.7 * covered), roof: falling * covered };
}

/** The player's own feet: call follow(player) once in every frame. */
export function createFeet(sounds, world) {
  let stride = 0;
  let falling = 0; // how fast, in the frame before
  let grounded = true;
  return {
    follow(player) {
      const landed = player.grounded && !grounded && falling > 2;
      const stepped = player.grounded && player.speed > 0.4 && stride < 0.5 && player.stride >= 0.5;
      if (landed || stepped) {
        const hard = player.y > world.heightAt(player.x, player.z) + 0.05; // on a floor, not on the ground
        const loud = landed ? 0.5 : 0.06 + 0.05 * player.speed;
        sounds.play(player.wading ? 'splash' : 'tread', { loud, pitch: hard ? 1.6 : 1 });
      }
      stride = player.stride;
      falling = -player.vy;
      grounded = player.grounded;
    },
  };
}

/** How the stone folk sound, by their size: how high, how loud, and how many metres they make in a step while they walk. */
export const FOLK = {
  small: { pitch: 1.45, loud: 0.45, step: 0.95 },
  man: { pitch: 1, loud: 0.7, step: 1.45 },
  ward: { pitch: 0.84, loud: 0.9, step: 1.75 },
  big: { pitch: 0.62, loud: 1.2, step: 2.3 },
  elder: { pitch: 0.5, loud: 1.35, step: 2.75 },
};
const HEARD = 25; // metres
const PUT = 1; // metres: whoever moves further in one frame has not walked

/** The feet of the stone folk: call follow(folk, player) once in every frame. */
export function createFolkFeet(sounds) {
  const known = new Map(); // where each of them was, and how far it has come since its last step
  return {
    follow(folk, player) {
      for (const { id, k, x, z } of folk) {
        const was = known.get(id);
        if (!was) {
          known.set(id, { x, z, way: 0 });
          continue;
        }
        const moved = Math.hypot(x - was.x, z - was.z);
        if (moved > PUT) was.way = 0;
        else was.way += moved;
        Object.assign(was, { x, z });
        const { pitch, loud, step } = FOLK[k.size];
        if (was.way < step) continue;
        was.way -= step;
        if (Math.hypot(x - player.x, z - player.z) < HEARD) sounds.play('step', { x, z, pitch, loud });
      }
    },
  };
}
