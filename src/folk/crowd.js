// All the stone folk at once: who of them can be seen, what each of them looks like at this moment, and how their boulders
// lie on the ground under them. Nothing here needs a browser.

import { STONE } from './bodies.js';
import { settle } from './motion.js';
import { createMoves, SIZE } from './moves.js';

/** Metres from which they can be seen. */
export const REACH = { small: 200, man: 350, ward: 400, big: 600, elder: 650 };
const COLOURS = { bridge: STONE.river, ruins: STONE.hall, waterfall: STONE.wet, high: STONE.pale }; // whoever is not named here lay on a slope
const OWN_STONE = { ward: STONE.ward, elder: STONE.deep };
const WARMS = 8; // metres from a fire at which its warmth is gone
const STOREY = 3; // metres above or below a fire at which it is
const LEVEL = 0.35; // metres: with the land further than this from their feet they are on a floor

/** `foes` are the stone folk as the fight knows them. */
export function createCrowd(world, foes) {
  const all = foes.map((foe) => ({ foe, moves: createMoves(foe), being: { size: SIZE[foe.k.size], color: COLOURS[foe.group] ?? OWN_STONE[foe.k.size] ?? STONE.slope }, near: 0 }));
  const shown = { small: [], man: [], ward: [], big: [], elder: [] };

  function lay(one) {
    const { foe: { k, x, y, z, yaw }, moves, being } = one;
    if (moves.still && being.boulders && being.x === x && being.y === y && being.z === z && being.yaw === yaw) return;
    Object.assign(being, { x, y, z, yaw });
    const onLand = Math.abs(world.heightAt(x, z) - y) < LEVEL;
    being.boulders = settle(moves.boulders, { x, y, z, yaw, kind: k.size, large: being.size }, onLand ? world.heightAt : () => y);
  }

  return {
    /**
     * Once in every frame. `eye` is where they are seen from, `player` who they look at, and `fires` whatever burns:
     * { x, y, z }. Returns for each size those that can be seen, as drawing.js wants them.
     */
    step(dt, { eye, player, fires }) {
      for (const size of Object.keys(shown)) shown[size].length = 0;
      for (const one of all) {
        const { foe, moves, being } = one;
        const { size } = foe.k;
        const far = Math.hypot(foe.x - eye.x, foe.y - eye.y, foe.z - eye.z);
        if (far > REACH[size]) continue;
        let warm = 0;
        for (const fire of fires) if (Math.abs(fire.y - foe.y) < STOREY) warm = Math.max(warm, 1 - Math.hypot(fire.x - foe.x, fire.z - foe.z) / WARMS);
        moves.step(dt, { near: Math.hypot(foe.x - player.x, foe.y - player.y, foe.z - player.z), warm });
        lay(one);
        being.cold = moves.cold;
        being.light = moves.light;
        being.far = far;
        shown[size].push(being);
      }
      return shown;
    },
  };
}
