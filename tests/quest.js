// Plays the adventure in the finished valley: a scene of it, or everything from the ledge to the end. Not a test by itself.

import { LEDGE, PLACES, TRAILS } from '../src/layout.js';
import { createPlayer, stepPlayer } from '../src/player.js';
import { createAdventure } from '../src/quest/adventure.js';
import { awake } from '../src/quest/fight.js';
import { towards } from '../src/quest/places.js';
import { clamp, lerp, random } from '../src/world/noise.js';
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
export function start({ from = null, at, seed = 1, who = 'average' } = {}) {
  const adventure = createAdventure(world, from, { places, seed });
  const spotNow = at ?? adventure.start ?? LEDGE;
  const player = Object.assign(createPlayer(world, spotNow), spotNow);
  const all = [];
  const bot = createBot(who, random(1000 + seed));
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
     * Goes through all these spots at a run, and fights whoever comes near on the way. In front of a wall it tries further
     * along, first on one side and then on the other. Returns false when the player has gone cold and is somewhere else now.
     */
    go(points, { fights = true, each = () => {}, seconds = 900, ...pressed } = {}) {
      let next = 0;
      let still = 0;
      let aside = 0; // seconds that it still walks sideways
      let side = 1;
      let walls = 0;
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
          aside -= DT;
          game.tick({ yaw: towards(player, goal), forward: aside > 0 ? -0.3 : 1, right: aside > 0 ? side : 0, ...pressed });
          still = player.speed < 0.6 ? still + DT : 0;
          if (still > 1.5) {
            if (++walls > 24) break;
            [still, side, aside] = [0, -side, 1 + 0.4 * walls];
          }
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

const trails = TRAILS.map(({ id, points }) => ({ id, corners: points.map(([x, z]) => ({ x, z, on: [] })) }));
const join = (a, b) => {
  a.on.push(b);
  b.on.push(a);
};
/** How far a spot is from the straight line between two others. */
const beside = (p, a, b) => {
  const t = clamp(((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / apart(a, b) ** 2, 0, 1);
  return Math.hypot(p.x - lerp(a.x, b.x, t), p.z - lerp(a.z, b.z, t));
};
for (const { corners } of trails) {
  for (let i = 1; i < corners.length; i++) join(corners[i - 1], corners[i]);
  // Every trail but the first begins somewhere on another one.
  for (const other of trails) {
    for (let i = 1; other.corners !== corners && i < other.corners.length; i++) {
      const [a, b] = [other.corners[i - 1], other.corners[i]];
      if (beside(corners[0], a, b) < 3) [a, b].forEach((c) => join(corners[0], c));
    }
  }
}

/** The shortest way along the trails from one spot to another. */
function along(from, to) {
  const all = trails.flatMap((t) => t.corners);
  const [first, last] = [from, to].map((spot) => all.reduce((a, b) => (apart(b, spot) < apart(a, spot) ? b : a)));
  const far = new Map([[first, 0]]);
  const before = new Map();
  const open = new Set([first]);
  for (let here; open.size && here !== last;) {
    here = [...open].reduce((a, b) => (far.get(b) < far.get(a) ? b : a));
    open.delete(here);
    for (const next of here.on) {
      const d = far.get(here) + apart(here, next);
      if (d >= (far.get(next) ?? Infinity)) continue;
      far.set(next, d);
      before.set(next, here);
      open.add(next);
    }
  }
  const list = [];
  for (let corner = last; corner; corner = before.get(corner)) list.unshift({ x: corner.x, z: corner.z });
  return list;
}

const inside = (id, list, up = 0) => list.map(([right, front]) => spot(id, right, front, up));
/** Inside the hall and up the broken wall to the window, from the front of the doorway. */
export const upTheWall = inside('ruins', [[0, 18], [0, 13.6], [0, 6], [4.2, 1.8], [5.6, 1.2], [5.6, -4], [5.6, -8], [5.6, -12.5], [3, -12.6], [1.9, -12.9]]);
export const upTheTower = places.roads.find((r) => r.id === 'the tower').points;
const intoRiver = [spot('bridge', 14, 32), spot('bridge', 13, 26), stone('bridge')];
const behindWater = trails.find((t) => t.id === 'to the waterfall').corners.slice(3, 8);

/** From where the menu puts the player to the thing itself. */
export const SHORT = {
  ledge: [LEDGE],
  camp: [guest],
  bridge: intoRiver,
  ruins: upTheWall,
  waterfall: behindWater,
  high: [spot('high', 0, 40), spot('high', 0, 28), ...upTheTower],
  fen: [[0, 46], [0, 32], [0, 12], [-6.6, 8], [-6.6, 5], [-6.6, 1], [-8.5, -5], [-9.0, -11.3], [-10.0, -17.6]].map(([r, f]) => spot('lake', r, f)),
  hollow: [{ x: 141, z: 1050 }, { x: 126, z: 1026 }],
  gorge: [{ x: 296, z: -91 }, { x: 243, z: -115 }, { x: 228, z: -116 }],
  crags: [{ x: 225, z: -790 }, { x: 320, z: -830 }, { x: 356, z: -948 }],
};
const MENU_FOR = { fen: 'lake', hollow: 'near', gorge: 'ruins', crags: 'high' };
/** On foot from one of these places to another, the whole way. */
export function way(from, to) {
  const out = [...SHORT[from]].reverse();
  return [...out, ...along(out.at(-1), SHORT[to][0]), ...SHORT[to]];
}
export const menu = (id) => PLACES.find((p) => p.id === (MENU_FOR[id] ?? id));

// All of it

/** The spot in front of the keeper on the tower, from which one looks at the lamp and not at the keeper. */
const beforePerch = { ...places.perch };

/**
 * Plays from the start to the end, and fetches the stones in this order. `onFoot` walks all the way, otherwise the menu
 * takes the player to the places. `reload` saves after every step and goes on with a new page, and `falls` lets the player
 * go cold once with the first stone. `who` is one of the players in bots.js, and `tell` hears how it goes.
 */
export function journey(order, { onFoot = false, reload = false, falls = false, seed = 1, who, tell = () => {} } = {}) {
  let game = start({ seed, who });
  let minutes = 0;
  const report = (what) => tell(`${((minutes + game.now) / 60).toFixed(1)} min  ${what}`, game);
  const again = () => {
    if (!reload) return;
    const data = JSON.parse(JSON.stringify(game.adventure.save(game.player)));
    minutes += game.now;
    game = start({ from: data, seed: ++seed, who });
  };
  const meet = () => game.go([guest], { fights: false }) && game.wait(0.4, { yaw: guest.yaw }).use();
  const talking = () => game.adventure.signs.talk;

  if (onFoot) game.go(way('ledge', 'camp'));
  else game.jump(guest);
  report('at the fire');
  meet();
  game.read();
  again();
  if (!game.fight()) throw new Error('nobody goes cold at the campfire');
  report('the first fight is over');
  again();
  if (!onFoot) game.jump(guest);
  meet();
  if (!talking()) throw new Error('the keeper has nothing more to say');
  game.read();
  again();

  let here = 'camp';
  for (const id of order) {
    for (let tries = 1; !game.adventure.things.stones.includes(id); tries++) {
      if (tries > 8) throw new Error(`${id} is out of reach`);
      if (!onFoot) game.jump(menu(id));
      if (!game.go(onFoot && tries === 1 ? way(here, id) : SHORT[id])) {
        report(`cold on the way to the ${id}`);
        continue;
      }
      game.wait(0.2);
      if (game.adventure.signs.prompt) game.use();
    }
    report(`has the stone of the ${id}`);
    here = id;
    again();
    if (falls && id === order[0]) {
      game.chill().wait(5);
      again();
    }
    if (!game.fight(40)) report(`cold after the ${id}`);
    again();
  }

  const { lamp, perch } = places;
  const upThere = () => game.player.y > lamp.y - 1;
  for (let tries = 1; !upThere(); tries++) {
    if (tries > 8) throw new Error('the tower is out of reach');
    if (!onFoot) game.jump(menu('high'));
    if (!game.go(onFoot && tries === 1 ? way(here, 'high') : SHORT.high)) report('cold on the way to the tower');
  }
  report('on top of the tower');
  const beside = spot('high', -44 + 2, -11 + 1.6, 43);
  const away = towards(beside, perch) + Math.PI;
  game.go([beside]);
  game.wait(0.3, { yaw: away }).use();
  if (game.adventure.things.lamp !== 'set') throw new Error('the stones cannot be set');
  if (reload) {
    again();
    if (!upThere()) throw new Error('not on the tower any more'); // nobody was after the player
    game.go([beside]);
    game.wait(0.3, { yaw: away });
  }
  game.use();
  report('the lamp has been lit');
  game.wait(90, { yaw: away }, () => game.adventure.things.keeper !== 'tower');
  if (reload) {
    again();
    game.tick();
  }
  game.go([beforePerch], { fights: false, each: () => apart(game.player, perch) > 2.4 });
  game.wait(0.3, { yaw: towards(game.player, perch) }).use();
  if (!talking()) throw new Error('the keeper does not talk on the tower');
  game.read();
  again();
  report('the end');
  return Object.assign(game, { minutes: (minutes + game.now) / 60 });
}

/**
 * Plays the post-lamp task from `stage === 'done'` to `'peace'`, clearing the deep hollows in `order`.
 */
export function deepJourney(order, { game: given = null, from = null, onFoot = false, reload = false, seed = 1, who = 'average', tell = () => {} } = {}) {
  let game = given ?? start({ from, seed, who });
  let minutes = given?.minutes ? given.minutes * 60 : 0;
  const report = (what) => tell(`${((minutes + game.now) / 60).toFixed(1)} min  ${what}`, game);
  const again = () => {
    if (!reload) return;
    const data = JSON.parse(JSON.stringify(game.adventure.save(game.player)));
    minutes += game.now;
    game = start({ from: data, seed: ++seed, who });
  };
  const fen = places.people.find((p) => p.id === 'fen').lit;
  const talkToFen = (answerFirst = false) => {
    game.wait(0.3, { yaw: towards(game.player, fen) }).use();
    if (!game.adventure.signs.talk) throw new Error('Fen does not talk');
    if (answerFirst) {
      game.read((t) => t.answers.length);
      game.wait(0.7).answer(1);
    }
    game.read();
  };

  if (onFoot) game.go(way('high', 'fen'), { fights: false });
  else {
    game.jump(menu('fen'));
    game.go(SHORT.fen, { fights: false });
  }
  talkToFen(true);
  if (game.adventure.save(game.player).stage !== 'deep') throw new Error('Fen did not start the second task');
  report('accepted the deep hollows task');
  again();

  let here = 'fen';
  for (const id of order) {
    const alive = () => game.adventure.folk.all.some((f) => f.group === id && f.act !== 'heap');
    for (let tries = 1; alive(); tries++) {
      if (tries > 10) throw new Error(`${id} could not be cleared`);
      if (!onFoot) game.jump(menu(id));
      const route = onFoot && tries === 1 ? way(here, id) : SHORT[id];
      if (!game.go(route, { each: () => alive() && !game.adventure.folk.all.some((f) => f.group === id && awake(f) && apart(f, game.player) < 10) })) {
        report(`cold on the way to ${id}`);
        continue;
      }
      if (!game.fight(180)) {
        report(`cold at ${id}`);
        continue;
      }
      if (alive()) {
        // Walk onto the remaining foe in the group so it wakes.
        const foe = game.adventure.folk.all.find((f) => f.group === id && f.act !== 'heap');
        game.go([{ x: foe.x, z: foe.z }], { each: () => !awake(foe) });
        if (!game.fight(180)) report(`cold finishing ${id}`);
      }
    }
    report(`cleared ${id}`);
    here = id;
    again();
  }

  if (onFoot) game.go(way(here, 'fen'), { fights: false });
  else {
    game.jump(menu('fen'));
    game.go(SHORT.fen, { fights: false });
  }
  talkToFen(false);
  report('the roads are clear');
  again();
  return Object.assign(game, { minutes: (minutes + game.now) / 60 });
}
