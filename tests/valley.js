// Scenes with the stone folk in the finished valley. Not a test by itself.

import { inCastle, CASTLES, FINDS } from '../src/layout.js';
import { createPlayer, stepPlayer } from '../src/player.js';
import { createFolk } from '../src/quest/folk.js';
import { dryFor, placesIn } from '../src/quest/places.js';
import { createWorld } from '../src/world/index.js';
import { random } from '../src/world/noise.js';
import { createBot } from './bots.js';
import { keys } from './yard.js';

export const DT = 1 / 60;
export const world = await createWorld();
export const places = placesIn(world);
export const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const site = (id) => [...CASTLES, ...FINDS].find((s) => s.id === id);

/** A spot of a castle or a find, `up` metres above its ground, or on the land. */
export function spot(id, right, front, up = null) {
  const [x, z] = inCastle(site(id), right, front);
  return { x, z, y: up === null ? world.heightAt(x, z) : site(id).y + up };
}

/** The player stands `from` a spot, with a sword and so many stones, and everybody is at home. */
export function visit(from, { stones = 0, seed = 1, minds = () => true, only } = {}) {
  const player = Object.assign(createPlayer(world, from), from);
  const homes = only ? places.homes.filter((h) => h.group === only) : places.homes;
  const folk = createFolk(dryFor(world), { homes, laid: places.roads, rand: random(seed), minds });
  folk.fight.stones = stones;
  folk.me.armed = true;
  const all = [];
  const play = {
    player, folk, me: folk.me, all, now: 0,
    of: (what) => all.filter((e) => e.what === what),
    group: (name) => folk.all.filter((f) => f.group === name),
    /** One tick. `hands` as for the scenes in the fight's own checks. */
    tick({ strike = false, guard = false, yaw = player.yaw, input } = {}) {
      player.yaw = yaw;
      stepPlayer(player, folk.feet(input ?? keys({})), DT, world);
      for (const e of folk.step(DT, player, { strike, guard, walk: Boolean(input?.walk) })) all.push({ ...e, now: play.now });
      play.now += DT;
    },
    wait(seconds, each = () => {}) {
      for (let t = 0; t < seconds; t += DT) {
        play.tick();
        if (each() === false) break;
      }
      return play;
    },
    /** Goes through all these spots at a run. */
    walk(points, each = () => {}, pressed = {}) {
      for (const goal of points) {
        for (let t = 0; apart(player, goal) > 0.5; t += DT) {
          if (t > 60) throw new Error(`stuck at ${player.x.toFixed(1)}, ${player.y.toFixed(1)}, ${player.z.toFixed(1)}, ${apart(player, goal).toFixed(1)} m from the next spot`);
          play.tick({ yaw: Math.atan2(player.x - goal.x, player.z - goal.z), input: keys({ forward: 1, ...pressed }) });
          if (each() === false) return play;
        }
      }
      return play;
    },
    /** Fights on until everybody of this group is beaten, or the player is cold. */
    battle(who, group, { seconds = 150, each = () => {} } = {}) {
      const bot = createBot(who, random(1000 + seed));
      for (let t = 0; t < seconds; t += DT) {
        const { yaw, input, hands } = bot.step(folk.fight, player, DT);
        play.tick({ ...hands, yaw, input: keys(input) });
        if (each() === false || play.me.hp <= 0 || play.group(group).every((f) => f.act === 'heap')) break;
      }
      return play;
    },
  };
  return play;
}
