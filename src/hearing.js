// What there is to hear in the valley apart from the adventure: fires, falling water, wind in high places, rain, the player's
// own feet, and those of the stone folk. How each of them sounds is in src/sounds.js.

import { GROUND, MOVE } from './config.js';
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
    { x: 555, y: 268, z: -1555, reach: 95 }, // the northern pass saddle at the arch
    ...world.castles.filter((c) => c.site.open).map((c) => ({ x: c.site.x, y: c.site.y + 60, z: c.site.z, reach: 75 })), // up on its walls and towers
  ].map((place) => ({ name: 'wind', ...place }));
  return [...fires, ...falls, ...high];
}

const EARS = 1.6; // metres above the feet
const ROUND = [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]]; // metres around the player

/** How sheltered the player is from overhead sky (0 open, 1 covered), sampled around the player's ears from `world.tops`. */
export function enclosure({ tops }, { x, y, z }) {
  if (!tops) return 0;
  return ROUND.reduce((sum, [dx, dz]) => sum + smooth(0.4, 3, tops.at(x + dx, z + dz) - y - EARS), 0) / ROUND.length;
}

/** How loud the rain is where the player stands: all around in the open, and on whatever is over their head. For `sounds.around`. */
export function soundsOfRain(world, player, falling) {
  if (!falling) return { rain: 0, roof: 0 };
  const covered = enclosure(world, player);
  return { rain: falling * (1 - 0.7 * covered), roof: falling * covered };
}

/** Ambient sounds all around the player: rain, roof drumming, daytime birdsong in the lower valley, and dusk/night wind. */
export function soundsAround(world, player, { falling = 0, time = 'afternoon' } = {}) {
  const rain = soundsOfRain(world, player, falling);
  const covered = enclosure(world, player);
  const song = time === 'morning' ? 0.72 : time === 'afternoon' ? 0.28 : 0;
  const birds = song * (1 - falling) * (1 - 0.8 * covered) * smooth(320, 230, player.y);
  const wind = (time === 'evening' ? 0.18 : time === 'night' ? 0.12 : 0) * (1 - 0.85 * covered);
  return { ...rain, birds, wind };
}

/** The player's own feet: call follow(player) once in every frame. */
export function createFeet(sounds, world) {
  let stride = 0;
  let falling = 0; // how fast, in the frame before
  let grounded = true;
  const ground = {};
  const onWood = (x, y, z) => {
    if (!world.collidersNear) return false;
    return world.collidersNear(x, z).some((c) => {
      if (c.surface !== 'wood' || Math.abs(c.y1 - y) >= 0.06) return false;
      const [dx, dz] = [x - c.x, z - c.z];
      if (c.kind === 'cyl') return Math.hypot(dx, dz) - c.r < MOVE.radius;
      return Math.abs(dx * c.cos + dz * c.sin) - c.hx < MOVE.radius && Math.abs(dz * c.cos - dx * c.sin) - c.hz < MOVE.radius;
    });
  };
  return {
    follow(player) {
      const landed = player.grounded && !grounded && falling > 2;
      const stepped = player.grounded && player.speed > 0.4 && stride < 0.5 && player.stride >= 0.5;
      if (landed || stepped) {
        const loud = landed ? 0.5 : 0.06 + 0.05 * player.speed;
        if (player.wading) sounds.play('splash', { loud, pitch: 1 });
        else if (onWood(player.x, player.y, player.z)) sounds.play('plank', { loud, pitch: 1.05 });
        else if (player.y > world.heightAt(player.x, player.z) + 0.05) sounds.play('flags', { loud, pitch: 1.6 });
        else {
          world.groundAt?.(player.x, player.z, ground);
          if (ground.kind === GROUND.rock) sounds.play('flags', { loud, pitch: 1.35 });
          else sounds.play('tread', { loud, pitch: ground.kind === GROUND.path ? 1.12 : 1 });
        }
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
