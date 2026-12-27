// Plays the adventure in the finished valley: a scene of it, or everything from the ledge to the end. Not a test by itself.

import { LEDGE, PLACES, TRAILS } from '../src/layout.js';
import { createPlayer, stepPlayer } from '../src/player.js';
import { createAdventure } from '../src/quest/adventure.js';
import { awake } from '../src/quest/fight.js';
import { towards } from '../src/quest/places.js';
import { random } from '../src/world/noise.js';
import { createBot } from './bots.js';
import { apart, DT, places, spot, world } from './valley.js';
import { keys } from './yard.js';

export const stone = (id) => places.stones.find((s) => s.id === id);
export const fire = (id) => places.fires.find((f) => f.id === id);
/** Beside the campfire, in front of the keeper. */
export const guest = { ...spot('camp', -0.75, 1.6), yaw: towards(spot('camp', -0.75, 1.6), places.keeper) };

/** A saved game that is so far along. */
export const saved = (more = {}) => ({
  version: 1, stage: 'fetch', stones: [], pebbles: [], beaten: ['camp-1'], fires: ['camp'], places: ['camp'], asked: [], said: [],
  counts: {}, fire: 'camp', place: null, ...more,
});

/** Begins a game, or goes on with a saved one. The player stands `at` a spot, or where the game says. */
export function start({ from = null, at, seed = 1 } = {}) {
  const adventure = createAdventure(world, from, { places, seed });
  const spotNow = at ?? adventure.start ?? LEDGE;
  const player = Object.assign(createPlayer(world, spotNow), spotNow);
  const all = [];
  const bot = createBot('average', random(1000 + seed));
  const game = {
    adventure, player, all, now: 0,
    of: (what) => all.filter((e) => e.what === what),
    /** Every line that has been said, in order. */
    get lines() {
      return game.of('say').map((e) => e.line);
    },
    /** One tick, with these keys pressed. */
    tick({ yaw = player.yaw, ...pressed } = {}) {
      player.yaw = yaw;
      const input = keys(pressed);
      stepPlayer(player, adventure.feet(input), DT, world);
      for (const e of adventure.step(DT, player, input)) all.push({ ...e, now: game.now });
      game.now += DT;
      return game;
    },
    wait(seconds, pressed = {}, each = () => {}) {
      for (let t = 0; t < seconds; t += DT) {
        game.tick(pressed);
        if (each() === false) break;
      }
      return game;
    },
    /** Presses the key E once, and lets go. */
    use: () => game.tick({ use: true }).wait(0.4),
    answer: (n) => game.tick({ choice: n }).wait(0.4),
    /** Puts the player somewhere, as the menu does. */
    jump(place) {
      Object.assign(player, createPlayer(world, place), { yaw: place.yaw ?? 0 });
      if (place.y !== undefined) Object.assign(player, { x: place.x, y: place.y, z: place.z });
      adventure.jumped();
      return game.tick();
    },
    /**
     * Reads on, box by box, until `stop(talk)` holds or the talk is over. Where there is a choice it gives the last answer,
     * which is to leave. Returns the boxes that were read.
     */
    read(stop = () => false) {
      const heard = [];
      for (let i = 0; i < 40; i++) {
        const { talk } = adventure.signs;
        if (!talk || stop(talk)) return heard;
        heard.push(talk.text);
        game.wait(0.7);
        if (talk.answers.length) game.answer(talk.answers.length);
        else game.use();
      }
      throw new Error(`the talk does not go on: ${adventure.signs.talk?.text}`);
    },
    /** Says this, or fails when that is not among the answers. */
    ask(words) {
      game.read((talk) => talk.answers.length);
      game.wait(0.7);
      const n = (adventure.signs.talk?.answers ?? []).indexOf(words) + 1;
      if (!n) throw new Error(`"${words}" cannot be said here`);
      game.answer(n);
      return adventure.signs.talk?.text;
    },
    /** All warmth is gone at one blow. */
    chill() {
      Object.assign(adventure.folk.me, { hp: 0, sinceHurt: 0 });
      return game;
    },
    /**
     * Goes through all these spots at a run, and fights whoever comes near on the way. Returns false when the player has
     * gone cold and is somewhere else now.
     */
    go(points, { fights = true, each = () => {}, seconds = 900, ...pressed } = {}) {
      let next = 0;
      let still = 0;
      const falls = game.of('falls').length;
      for (let t = 0; t < seconds; t += DT) {
        while (next < points.length && apart(player, points[next]) < 0.7) next++;
        if (next === points.length) return true;
        if (game.of('falls').length > falls) {
          game.wait(5);
          return false;
        }
        const near = fights && adventure.folk.me.armed && adventure.folk.all.some((f) => awake(f) && apart(f, player) < 8 && Math.abs(f.y - player.y) < 2.5);
        if (near) {
          const { yaw, input, hands } = bot.step(adventure.folk.fight, player, DT);
          game.tick({ yaw, ...input, ...hands });
          still = 0;
        } else {
          const goal = points[next];
          game.tick({ yaw: towards(player, goal), forward: 1, ...pressed });
          still = player.speed < 0.6 ? still + DT : 0;
          if (still > 2 && next > 0) [next, still] = [next - 1, 0];
          else if (still > 8) break;
        }
        if (each() === false) return true;
      }
      throw new Error(`stuck at ${player.x.toFixed(1)}, ${player.y.toFixed(1)}, ${player.z.toFixed(1)} on the way to ${JSON.stringify(points[next])}`);
    },
    /** Fights until nobody near is up any more, or the player has gone cold. */
    fight(seconds = 120) {
      const falls = game.of('falls').length;
      for (let t = 0, quiet = 0; t < seconds && quiet < 1.5; t += DT) {
        if (game.of('falls').length > falls) {
          game.wait(5);
          return false;
        }
        const near = adventure.folk.all.some((f) => awake(f) && apart(f, player) < 14 && Math.abs(f.y - player.y) < 6);
        quiet = near ? 0 : quiet + DT;
        const { yaw, input, hands } = bot.step(adventure.folk.fight, player, DT);
        game.tick(near ? { yaw, ...input, ...hands } : {});
      }
      return true;
    },
  };
  return game;
}

// The ways through the valley, from place to place

const trail = (id) => TRAILS.find((t) => t.id === id).points.map(([x, z]) => ({ x, z }));
const part = (points, from, to) => points.slice(from, to === undefined ? undefined : to);
const [down, toCamp, toLake, toHigh, toRuins, toFall] = ['ledge to near castle', 'to the camp', 'near castle to lake castle', 'lake castle to high castle', 'to the ruins', 'to the waterfall'].map(trail);

const inside = (id, list, up = 0) => list.map(([right, front]) => spot(id, right, front, up));
/** Inside the hall and up the broken wall to the window, from the front of the doorway. */
export const upTheWall = inside('ruins', [[0, 18], [0, 13.6], [0, 6], [4.2, 1.8], [5.6, 1.2], [5.6, -4], [5.6, -8], [5.6, -12.5], [3, -12.6], [1.9, -12.9]]);
export const upTheTower = places.roads.find((r) => r.id === 'the tower').points;
const intoRiver = [spot('bridge', 14, 32), spot('bridge', 13, 26), stone('bridge')];
const behindWater = part(toFall, 3, 8);

/** From the ledge to the keeper. */
export const WAYS = {
  camp: [...part(down, 1, 7), ...part(toCamp, 0, 4), guest],
  bridge: [...part(toCamp, 0, 3).reverse(), ...part(down, 7, 11), ...part(toLake, 1, 7), ...intoRiver],
  ruins: [spot('bridge', 14, 32), ...part(toLake, 6, 15), ...part(toHigh, 1, 4), ...part(toRuins, 0, 5), ...upTheWall],
  waterfall: [...[...upTheWall].reverse(), ...part(toHigh, 4, 6), ...part(toFall, 0, 3), ...behindWater],
  high: [...[...behindWater].reverse(), ...part(toHigh, 6, 14), spot('high', 0, 40), spot('high', 0, 28), ...upTheTower],
};

/** From where the menu puts the player to the thing itself. */
export const SHORT = {
  bridge: intoRiver,
  ruins: upTheWall,
  waterfall: behindWater,
  high: [spot('high', 0, 40), spot('high', 0, 28), ...upTheTower],
};
export const menu = (id) => PLACES.find((p) => p.id === id);
