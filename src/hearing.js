// What there is to hear in the valley apart from the adventure: fires, falling water, wind in high places, and the player's
// own feet. How each of them sounds is in src/sounds.js.

import { FINDS, inCastle, LEDGE, PEAK } from './layout.js';

/** Every place with a sound that goes on: { name, x, y, z, reach }, for createSounds(). */
export function soundPlaces(world) {
  const fires = [...world.castles, ...world.finds].flatMap((b) => b.fires)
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
