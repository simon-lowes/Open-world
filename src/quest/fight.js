// The rules of the fight: who may strike when, what a blow does, and what each of the stone folk wants. Runs in Node.
// Metres and seconds. Angles like the player's: 0 looks along -z, and turning left counts up.
//
// stepFight() goes on by one tick and returns what happened, for sounds and sparks. It moves nobody: each foe says how it
// wants to move, and src/quest/folk.js walks it there over the land and round the walls. That is `vx, vz`, or `pace` along
// the way to the player. In return folk.js tells each foe where it is (x, y, z), whether it knows a `way` to the player
// and how many metres that is (`behind`), and for how long it has been `blocked`.

import { bearing, turnBetween } from '../angles.js';
import { MOVE } from '../config.js';
import { clamp } from '../world/noise.js';

const rad = Math.PI / 180;

/** The sword. `up` until it hits, `cut` while it still hits, `next` when the next blow can begin; `reach` to the skin of a foe. */
const SWORD = {
  bite: [1, 1.5, 2, 3], // times this for 0, 1, 2, 3 stones carried
  blows: [
    { up: 0.16, cut: 0.1, next: 0.48, reach: 2.2, arc: 55 * rad, bite: 1, shove: 2.6, stop: 0.05 }, // from the right
    { up: 0.14, cut: 0.1, next: 0.46, reach: 2.2, arc: 55 * rad, bite: 1, shove: 2.6, stop: 0.05 }, // back from the left
    { up: 0.28, cut: 0.1, next: 0.82, reach: 2.5, arc: 35 * rad, bite: 2, shove: 3.2, stop: 0.08, heavy: true }, // down from above
  ],
  others: 0.6, // metres that everyone else in the arc is pushed aside; only the one nearest to the middle of the view is hurt
  early: 0.25, // seconds before `next` in which a click is remembered
  chain: 0.45, // seconds after `next` in which the following blow still belongs to the three
  lunge: { near: 0.9, speed: 3.6 }, // a blow carries the player a short step towards a foe that is just out of reach
  last: 0.11, // seconds that everything stands still at the blow that beats a foe
  surprise: 2, // times this on one that has not noticed the player
  answer: 3, // bite of the first blow after a timed guard: enough for any small one
  sharp: 1.2, // seconds in which it must come
};

/** When the blows hit and end, for the hand that is seen (src/things/hand.js). */
export const BLOWS = SWORD.blows;

const GUARD = {
  arc: 70 * rad,
  timed: 0.25, // raised no longer ago than this: a timed guard
  flutter: 0.35, // it must have been down for this long, or it cannot count as timed
  pace: 0.45,
};

/** The player's warmth. After `rest` seconds without a blow it comes `back`, so much in a second. */
export const HEALTH = { most: 100, rest: 5, back: 7, safe: 0.7, low: 35 };

/** Who may strike. */
const TURNS = {
  most: 2, // foes that raise their arms or strike at the same time
  between: 0.5, // seconds between two that begin
  mercy: 1.0, // seconds after a blow on the player in which nobody begins
  view: 40 * rad, // only those this near to the middle of the view may begin ...
  unseen: 6, // ... unless they have waited out of sight for this long
  hidden: 0.25, // an arm that is out of sight goes up at this share of its speed
  low: { most: 1, between: 1.2, slower: 1.2, rest: 1.5 }, // when the player is low: one at a time, longer signs, longer pauses
};

/** How wide (from the middle) and how tall the stone folk are, for bumping into things. */
const SIZES = {
  small: { radius: 0.4, height: 1.1 },
  man: { radius: 0.55, height: 1.9 },
  ward: { radius: 0.68, height: 2.15 },
  big: { radius: 1.15, height: 3.3 },
  elder: { radius: 1.3, height: 3.7 },
};

/**
 * `room` is how near the player gets, from middle to middle, before one of them gives way: enough to see it, and near enough
 * for the sword. `press` is how fast the player can walk into it all the same.
 */
export const KINDS = {
  small: {
    ...SIZES.small, size: 'small', hp: 3, walk: 1.3, run: 4.6, circle: 2.2, turn: 400 * rad, ring: 4.0, feels: 14, leash: 45,
    glow: 0.35, flinch: 0.4, scurry: 0.8, reel: 1.6, wake: 1.0, again: [0.8, 1.5], stayed: 0, // `stayed`: the share of a blow that comes through a guard
    moves: [{ id: 'leap', from: 4.4, up: 0.8, lock: 0.2, time: 0.4, far: 3.6, lead: 0.7, harm: 14, rest: 0.75, push: 0.35 }],
  },
  man: {
    ...SIZES.man, size: 'man', hp: 9, walk: 1.1, run: 3.2, circle: 1.4, turn: 150 * rad, ring: 3.0, feels: 16, leash: 45,
    flinch: 0.6, reel: 1.6, wake: 1.8, again: [1.6, 2.6], stayed: 0.25, steady: true, // only a heavy blow makes it flinch
    room: 1.4, press: 1.5,
    moves: [{ id: 'fists', from: 3.1, up: 1.0, lock: 0.3, time: 0.16, reach: 2.35, arc: 28 * rad, step: 0.5, lead: 0.4, harm: 22, rest: 1.25, push: 0.8 }],
  },
  ward: {
    ...SIZES.ward, size: 'ward', hp: 22, more: 6,
    walk: 1.0, run: 2.9, circle: 1.25, turn: 120 * rad, ring: 3.2, feels: 15, leash: 40,
    flinch: 0.45, reel: 1.7, wake: 2.0, again: [1.1, 1.8], stayed: 0.45, steady: true,
    slab: 0.15, flank: 80 * rad, // shrugs off light frontal slashes until cracked by heavy blow, riposte, or flank
    room: 1.65, press: 0.8,
    moves: [
      { id: 'crush', from: 3.3, up: 1.05, lock: 0.28, time: 0.2, reach: 2.55, arc: 36 * rad, step: 0.6, lead: 0.35, harm: 28, rest: 1.35, push: 1.2 },
      { id: 'sweep', from: 3.0, up: 0.9, lock: 0.22, time: 0.26, reach: 2.45, arc: 90 * rad, harm: 22, rest: 1.25, push: 1.5 },
    ],
  },
  big: {
    ...SIZES.big, size: 'big', hp: 36, more: 16, // and this much more for each stone carried
    walk: 2.2, run: 2.6, circle: 1.6, turn: 75 * rad, ring: 3.6, feels: 13, leash: 24,
    flinch: 0, reel: 2.8, wake: 2.6, again: [1.6, 2.6], stayed: 0.3, steady: true, firm: true,
    room: 3, press: 0.3,
    hard: 0.1, // the share of a blow that it feels while it is not weak
    kneel: 2.0, // seconds, once, at half its health; from then on it is `quicker` and may make two moves in a row, with this chance
    twice: 0.6,
    moves: [
      { id: 'slam', from: 4.6, up: 1.3, lock: 0.3, time: 0.18, spot: 1.35, ahead: [1.7, 3.6], harm: 28, rest: 1.9, push: 1.2 },
      { id: 'sweep', from: 4.4, up: 1.1, lock: 0.2, time: 0.3, reach: 3.7, arc: 105 * rad, harm: 20, rest: 1.6, push: 1.6 },
      { id: 'wave', from: 9, up: 1.4, lock: 0.2, time: 0.2, wave: [1.6, 9.5, 9], harm: 16, rest: 1.8, push: 0.4 },
    ],
  },
  elder: {
    ...SIZES.elder, size: 'elder', hp: 42, more: 14,
    walk: 2.3, run: 2.8, circle: 1.75, turn: 82 * rad, ring: 3.9, feels: 15, leash: 28,
    flinch: 0, reel: 2.6, wake: 2.9, again: [1.55, 2.5], stayed: 0.35, steady: true, firm: true, rime: true,
    room: 3.3, press: 0.25,
    hard: 0.1,
    kneel: 1.8, quicker: 0.82, chain: 0.35, twice: 0.7,
    moves: [
      { id: 'slam', from: 4.9, up: 1.2, lock: 0.28, time: 0.18, spot: 1.45, ahead: [1.8, 3.9], harm: 26, rest: 1.9, push: 1.3 },
      { id: 'sweep', from: 4.7, up: 1.05, lock: 0.2, time: 0.28, reach: 4.0, arc: 110 * rad, harm: 20, rest: 1.65, push: 1.7 },
      { id: 'wave', from: 10, up: 1.35, lock: 0.2, time: 0.2, wave: [1.8, 10.5, 9], echo: 0.55, harm: 16, rest: 1.8, push: 0.4 },
    ],
  },
};
const LEAP = KINDS.small.moves[0];
// The one at the keeper's fire: it waits until it has been struck, shows its arms for long, and hurts little. Nobody goes
// cold here, and it cannot be beaten until a guard has stopped it once, or it has raised its arms `lesson` times.
KINDS.first = { ...KINDS.small, hp: 5, glow: 0, shy: 6, lesson: 2, floor: 40, again: [1.4, 2.0], moves: [{ ...LEAP, up: 1.3, lead: 0.3, harm: 6, rest: 1.0, push: 0.2 }] };
// Those who follow the player up the tower, whatever they were before.
const after = { follows: true, floor: 15, room: undefined, press: undefined, moves: [{ ...LEAP, from: 3, far: 2.4, up: 1.1, harm: 8, push: 0 }] };
export const FOLLOWS = {
  small: { ...KINDS.small, ...after },
  man: { ...KINDS.man, ...after, stayed: 0 },
  ward: { ...KINDS.ward, ...after, slab: undefined, stayed: 0 },
};

/** Following up the stairs: `behind` the player and `apart` from each other, `nearer` for every second the player stands still. */
const STAIRS = { behind: 4.5, nearer: 0.9, nearest: 1.9, apart: 1.25, fastest: 7.5, still: 1.2, patient: 3, between: 2.2, lie: 2.5, eye: 55 * rad, below: 3, off: 2.7 };
const ROLLS = 0.8; // seconds that one rolls down when it has been struck on the stairs, ...
export const LIES = ROLLS + STAIRS.lie; // ... and that pass before it is up again
// Up there they come this near, at this speed, and do nothing. Whoever is further off than `late` hurries as far as that.
const TOP = { near: 2.2, apart: 0.6, slow: 1.2, late: 10 };

/** Giving up: at so many times the distance at which they feel the player, `after` seconds; and after `shore` seconds without a way. */
const LOST = { far: 1.5, after: 3, shore: 8, bank: 1.0, back: 3.4 };
const QUICKER = 0.88; // the big one after it has knelt: times this on everything it waits for
const AFAR = 5.5; // ... and whoever keeps this far away from it gets a ring of pebbles
const FLOOR = 1.5; // metres of height across which nobody strikes
const HEARS = 4; // metres of height across which nobody feels the player either

/** The stone folk that lie, sit or stand about, and do not care about the player. */
const quiet = (f) => f.act === 'sleep' || f.act === 'idle' || f.act === 'sit';
/** Those who take part in the fight. */
export const awake = (f) => !quiet(f) && !['heap', 'home', 'climb', 'tumble', 'walk'].includes(f.act);
/** Those who have struck or been stopped, and are open to blows. */
export const weak = (f) => f.act === 'rest' || f.act === 'reel' || f.act === 'kneel';

/**
 * `homes` are the stone folk at rest: [{ id, group, kind, act, x, y, z, yaw, late, stays }]; `late` is how many seconds one
 * needs to notice the player, and one that `stays` does not leave its floor. `minds(foe)` says whether one cares about the
 * player at all. `free(from, to)` says whether there is firm ground, and `wet(x, y, z)` whether there is water.
 */
export function createFight({ homes, rand, minds = () => true, free = () => true, wet = () => false }) {
  return {
    rand, minds, free, wet,
    stones: 0, // how many the player carries: the sword bites harder, and the folk feel the player from further off
    top: false, // the player stands on top of the tower
    foes: homes.map((home, n) => {
      const k = KINDS[home.kind];
      return {
        n, id: home.id, group: home.group, home, k,
        x: home.x, y: home.y, z: home.z, yaw: home.yaw,
        act: home.act, t: 0, // what it does, and for how many seconds
        hp: k.hp, full: k.hp,
        move: null, long: 0, count: 0, // the blow it makes, how long its arms stay up, and how many blows it has begun
        wait: 0.5 * rand(), // seconds until it wants to strike
        late: home.late ?? 0, stays: home.stays ?? false, felt: 0,
        unseen: 0, lost: 0, baulked: 0, half: false, hits: 0, waited: 0,
        ease: 1, // times this on the harm it does: less after the player has gone cold in this fight
        rank: 0, // its place in the row on the stairs
        vx: 0, vz: 0, pace: 0, now: false, // how it wants to move; `now` without picking up speed first
        px: 0, pz: 0, // the push of a blow, in metres per second
        sx: 0, sz: 0, // metres that it steps aside for others at once
        goal: null, gait: 0, // where to and how fast, while it only walks somewhere
        way: false, behind: 0, blocked: 0,
      };
    }),
    me: {
      armed: false, // has the sword
      hp: HEALTH.most, most: HEALTH.most,
      act: 'ready', t: 0, // ready, strike or guard, and for how many seconds
      blow: 0, // which of the three
      pace: 1, // how fast the feet are, as a share of what the keys ask for
      asked: false, answers: false, struck: new Set(), timely: false, sharp: 0,
      sinceHurt: 99, safe: 0, reel: 0, down: 9,
    },
    time: 0, still: 0, sinceTurn: 9, stop: 0, learnt: false, waves: [], events: [],
  };
}

/** From how far off one feels the player: less when the player treads softly or stands still, and hardly at all behind its back. */
const feels = (fight, f, { speed }, looks = true) => (f.k.feels + 4 * fight.stones) * (fight.softly || speed < 0.3 ? (looks ? 0.45 : 0.12) : speed > 6 ? 1.2 : 1);

const level = (f, player) => Math.abs(f.y - player.y) < FLOOR;
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const direction = (a, b) => bearing(a.x, a.z, b.x, b.z);

export function begin(f, act) {
  f.act = act;
  f.t = 0;
}

/** One tick. `hands` is { strike, guard, walk }: a click, the guard held, and whether the player treads softly. */
export function stepFight(fight, player, hands, dt) {
  const { me, events } = fight;
  events.length = 0;
  fight.time += dt;
  fight.softly = hands.walk;
  me.sinceHurt += dt;
  me.safe -= dt;
  me.sharp -= dt;
  fight.still = player.speed < STAIRS.still ? fight.still + dt : Math.max(0, fight.still - 2 * dt);
  if (me.sinceHurt > HEALTH.rest) me.hp = Math.min(me.most, me.hp + HEALTH.back * dt);
  if (fight.stop > 0) { // the blade and the foes stand still for a moment; the feet and the view never do
    fight.stop -= dt;
    if (hands.strike) me.asked = true;
    return events;
  }
  if (me.armed) wield(fight, player, hands, dt);
  if (fight.stop > 0) return events;
  giveTurns(fight, player, dt);
  for (const f of fight.foes) if (f.act !== 'heap') stepFoe(fight, f, player, dt);
  makeRoom(fight, player);
  spreadWaves(fight, player, dt);
  return events;
}

// The player's side

function wield(fight, player, hands, dt) {
  const { me } = fight;
  me.t += dt;
  me.reel -= dt;
  if (hands.strike) me.asked = true;

  // Guard: at once from rest, or as soon as a blow has passed.
  const passed = me.act !== 'strike' || me.t > SWORD.blows[me.blow].up + SWORD.blows[me.blow].cut;
  if (hands.guard && passed && me.reel <= 0) {
    if (me.act !== 'guard') {
      me.act = 'guard';
      me.t = 0;
      me.timely = me.down > GUARD.flutter;
      me.asked = false;
    }
    me.down = 0;
  } else {
    me.down += dt;
    if (me.act === 'guard') {
      me.act = 'ready';
      me.t = 0;
    }
  }

  if (me.act === 'strike') {
    const blow = SWORD.blows[me.blow];
    if (me.t >= blow.up && me.t <= blow.up + blow.cut) cut(fight, player, blow);
    if (me.t >= blow.next) {
      if (me.asked) strike(fight, player, me.sharp > 0 ? 2 : (me.blow + 1) % 3);
      else if (me.t >= blow.next + SWORD.chain) me.act = 'ready';
    }
  } else if (me.act === 'ready' && me.asked && me.reel <= 0) {
    strike(fight, player, me.sharp > 0 ? 2 : 0); // after a timed guard the first blow is the heavy one
  }
  if (me.act === 'strike' && me.t < SWORD.blows[me.blow].next - SWORD.early) me.asked = false;
  me.pace = me.act === 'guard' ? GUARD.pace : me.act === 'strike' && me.t < SWORD.blows[me.blow].next ? 0.75 : 1;
}

function strike(fight, player, blow) {
  const { me } = fight;
  Object.assign(me, { act: 'strike', t: 0, blow, asked: false, answers: me.sharp > 0, sharp: 0 });
  me.struck.clear();
  fight.events.push({ what: 'swing', blow });
  // A short step towards the nearest foe in view that is just out of reach.
  let best = null;
  let near = SWORD.lunge.near;
  for (const f of fight.foes) {
    if (f.act === 'heap' || !level(f, player)) continue;
    const gap = distance(f, player) - f.k.radius - SWORD.blows[blow].reach;
    if (gap > -0.3 && gap < near && Math.abs(turnBetween(player.yaw, direction(player, f))) < 0.7) [best, near] = [f, gap];
  }
  if (!best) return;
  const d = distance(best, player);
  const [ux, uz] = [(best.x - player.x) / d, (best.z - player.z) / d];
  if (!fight.free(player, { x: player.x + ux, z: player.z + uz })) return; // never over an edge
  player.vx += ux * SWORD.lunge.speed;
  player.vz += uz * SWORD.lunge.speed;
}

/** The blade finds everyone in its arc, each of them once. How high or low the player looks makes no difference. */
function cut(fight, player, blow) {
  const { me } = fight;
  const found = [];
  for (const f of fight.foes) {
    if (f.act === 'heap' || me.struck.has(f) || !level(f, player)) continue;
    const d = distance(f, player);
    if (d - f.k.radius > blow.reach) continue;
    const off = Math.abs(turnBetween(player.yaw, direction(player, f)));
    if (off - Math.asin(Math.min(1, f.k.radius / Math.max(d, f.k.radius))) > blow.arc) continue;
    found.push({ f, off, ux: (f.x - player.x) / (d || 1), uz: (f.z - player.z) / (d || 1) });
  }
  found.sort((a, b) => a.off - b.off);
  for (const { f, ux, uz } of found) {
    if (!me.struck.size) hit(fight, f, blow, ux, uz);
    else if (!f.k.steady && !quiet(f)) push(f, ux, uz, SWORD.others);
    me.struck.add(f);
  }
}

/** Send one flying for so many metres. The push dies away within a few tenths of a second. */
function push(f, ux, uz, metres) {
  f.px = ux * metres * 9;
  f.pz = uz * metres * 9;
}

function hit(fight, f, blow, ux, uz) {
  const { me } = fight;
  if (f.k.follows) return rollDown(fight, f, blow);
  if ((quiet(f) || f.act === 'walk') && !fight.minds(f)) {
    fight.events.push({ what: 'touch', foe: f.id, x: f.x, z: f.z });
    return;
  }
  const surprised = quiet(f) && !f.felt;
  const flanked = f.k.flank ? Math.abs(turnBetween(f.yaw, Math.atan2(ux, uz))) > f.k.flank : false;
  const guarded = Boolean(f.k.slab) && !weak(f) && !surprised && !flanked && !me.answers && !blow.heavy;
  const soft = (!f.k.hard || weak(f)) && !guarded;
  const share = guarded ? f.k.slab : !f.k.hard || weak(f) ? 1 : f.k.hard;
  const bite = (me.answers ? SWORD.answer : blow.bite) * SWORD.bite[fight.stones] * (surprised ? SWORD.surprise : 1) * share;
  for (const o of fight.foes) if (distance(o, f) < 8) o.felt ||= 0.01; // the others hear it
  if (quiet(f)) grow(fight, f);
  f.hits++;
  f.hp -= bite;
  if (f.k.lesson && !fight.learnt && f.count < f.k.lesson) f.hp = Math.max(f.hp, 1);
  fight.stop = Math.max(fight.stop, blow.stop);
  fight.events.push({ what: 'hit', foe: f.id, bite, soft, x: f.x, z: f.z });
  if (f.hp <= 1e-6) {
    begin(f, 'heap');
    fight.stop = SWORD.last;
    fight.events.push({ what: 'crumble', foe: f.id, x: f.x, z: f.z });
    return;
  }
  if (f.k.firm) {
    if (!f.half && f.hp <= f.full / 2) {
      f.half = true;
      begin(f, 'kneel');
      fight.events.push({ what: 'breaks', foe: f.id, x: f.x, z: f.z });
    }
    return;
  }
  if (f.k.slab) {
    if (guarded) return;
    if (!weak(f) && (me.answers || blow.heavy)) {
      f.move = null;
      push(f, ux, uz, blow.shove * 0.45);
      begin(f, 'reel');
      fight.events.push({ what: 'breaks', foe: f.id, x: f.x, z: f.z });
      return;
    }
  }
  // Once it glows, only a heavy blow or a timed guard stops it.
  if (!blow.heavy && (f.k.steady || (f.act === 'up' && f.t >= f.k.glow))) return;
  push(f, ux, uz, blow.shove * (f.k.steady ? 0.25 : 1));
  f.wait = Math.max(f.wait, 0.5);
  if (f.act !== 'reel') begin(f, 'flinch');
}

/** On the stairs nobody stays down: whoever is hit rolls down, takes the next ones along, and gets up again. */
function rollDown(fight, f, blow) {
  fight.stop = Math.max(fight.stop, blow.stop);
  fight.events.push({ what: 'hit', foe: f.id, bite: 0, soft: true, x: f.x, z: f.z });
  for (const o of fight.foes) if (o === f || (o.k.follows && o.act !== 'heap' && distance(o, f) < 1.8 && level(o, f))) begin(o, 'tumble');
}

/** The blow of a foe reaches the player. */
function harm(fight, f, player, move) {
  const { me } = fight;
  if (me.safe > 0 || !level(f, player)) return 'safe';
  const from = direction(player, f);
  const off = Math.abs(turnBetween(player.yaw, from));
  const shield = me.act === 'guard' && off < GUARD.arc;
  if (shield) fight.learnt = true;
  const d = distance(f, player) || 1;
  const [ux, uz] = [(player.x - f.x) / d, (player.z - f.z) / d];
  if (shield && me.timely && me.t <= GUARD.timed && !move.wave) {
    begin(f, 'reel');
    f.move = null;
    me.sharp = SWORD.sharp;
    if (!f.k.firm) push(f, -ux, -uz, 1.2);
    fight.stop = 0.09;
    fight.events.push({ what: 'timed', foe: f.id, x: f.x, z: f.z });
    return 'timed';
  }
  const parriedWave = Boolean(move.wave) && me.timely && me.t <= GUARD.timed;
  const lost = move.harm * f.ease * (shield ? (move.wave ? (parriedWave ? 0 : 0.5) : f.k.stayed) : 1);
  const shove = move.push * (shield ? 0.6 : 1);
  if (shove && fight.free(player, { x: player.x + ux * shove, z: player.z + uz * shove })) {
    player.vx += ux * shove * 10;
    player.vz += uz * shove * 10;
  }
  if (lost > 0) {
    me.hp = Math.max(Math.min(me.hp, f.k.floor ?? 0), me.hp - lost);
    me.sinceHurt = 0;
    me.safe = HEALTH.safe;
    if (!shield && move.harm >= 18) me.reel = 0.25;
  } else me.safe = 0.15;
  fight.events.push({ what: shield ? 'stopped' : 'hurt', foe: f.id, lost, move: move.id, from, x: f.x, z: f.z });
  return shield ? 'stopped' : 'hurt';
}

// The stone folk

function giveTurns(fight, player, dt) {
  const { me } = fight;
  fight.sinceTurn += dt;
  const low = me.hp < HEALTH.low;
  const { most, between } = low ? TURNS.low : TURNS;
  let busy = 0;
  let next = null;
  for (const f of fight.foes) {
    if (!awake(f)) continue;
    if (f.act === 'up' || f.act === 'strike') busy++;
    const seen = Math.abs(turnBetween(player.yaw, direction(player, f))) < TURNS.view;
    f.unseen = seen ? 0 : f.unseen + dt;
    if (f.act !== 'ring' && !(f.half && f.act === 'come')) continue; // once it has knelt, the big one strikes from afar, too
    f.wait -= dt;
    if (f.wait > 0 || (!seen && f.unseen < TURNS.unseen)) continue;
    if (f.k.shy && !f.hits && (f.waited += dt) < f.k.shy) continue;
    if (player.wading || !level(f, player)) continue; // nobody strikes at someone who stands in water, or on another floor
    const d = distance(f, player);
    if (!f.next || (f.half && d > AFAR)) f.next = pick(fight, f, player);
    if (d > f.next.from) continue;
    if (!next || f.wait < next.wait) next = f;
  }
  if (!next || busy >= most || fight.sinceTurn < between || me.sinceHurt < TURNS.mercy) return;
  const { next: move } = next;
  next.next = null;
  raise(fight, next, move, move.up * (next.half ? (next.k.quicker ?? QUICKER) : 1) * (low ? TURNS.low.slower : 1));
}

/** Its arms go up, and in `long` seconds they come down. */
function raise(fight, f, move, long) {
  fight.sinceTurn = 0;
  f.move = move;
  f.long = long;
  f.count++;
  f.done = false;
  begin(f, 'up');
  fight.events.push({ what: 'up', foe: f.id, move: move.id, long, x: f.x, z: f.z });
}

/** Which of its moves a foe makes next. Only the big one has a choice. */
function pick(fight, f, player) {
  const [first, sweep, wave] = f.k.moves;
  if (!sweep) return first;
  const d = distance(f, player);
  const off = Math.abs(turnBetween(f.yaw, direction(f, player)));
  let move = f.last === first ? sweep : f.last === sweep || fight.rand() > 0.3 ? first : sweep;
  if (off > 0.7) move = sweep;
  if (f.half && (d > AFAR || (f.last !== wave && fight.rand() < 0.4))) move = wave;
  f.last = move;
  return move;
}

/** Is its blow on the way, past recall? */
const falling = (f) => f.act === 'strike' || (f.act === 'up' && f.t >= f.long - f.move.lock);

/** Its first look at the player: the more stones the player carries, the more the big one can bear. */
function grow(fight, f) {
  if (f.hp !== f.full) return;
  f.hp = f.full = f.k.hp + (f.k.more ?? 0) * fight.stones;
}

function stepFoe(fight, f, player, dt) {
  const { k } = f;
  f.vx = f.vz = f.pace = 0;
  f.now = false;
  const raising = f.act === 'up' && f.t < f.long - f.move.lock;
  // One after the other: it waits with its arms up until the blow of another has landed.
  if (!raising || f.t + dt < f.long - f.move.lock || !fight.foes.some((o) => o !== f && falling(o))) {
    f.t += dt * (raising && f.unseen > 0 ? TURNS.hidden : 1); // out of sight an arm goes up at a quarter of the speed
  }
  const d = distance(f, player) || 1e-6;
  const [ux, uz] = [(player.x - f.x) / d, (player.z - f.z) / d];
  let towards = direction(f, player);
  if (f.act === 'up' && f.move.lead) { // it aims a little ahead of someone who runs
    const soon = f.move.lead * (f.move.lock + 0.17);
    towards = bearing(f.x, f.z, player.x + player.vx * soon, player.z + player.vz * soon);
  }
  const go = (x, z, speed) => {
    f.vx = x * speed;
    f.vz = z * speed;
  };
  const above = f.stays && player.y > f.y + FLOOR; // the player is up where it does not go
  let turn = 0;
  if (awake(f) && !fight.minds(f) && f.act !== 'wake') begin(f, 'home');

  switch (f.act) {
    case 'sleep': case 'idle': case 'sit': {
      const looks = f.act === 'sleep' || Math.abs(turnBetween(f.yaw, towards)) < 1.3;
      if (f.felt || (d < feels(fight, f, player, looks) && Math.abs(f.y - player.y) < HEARS && !above && fight.minds(f))) {
        f.felt += dt;
        if (f.felt < f.late) break;
        const up = f.act === 'sleep' ? 'wake' : 'notice';
        grow(fight, f);
        begin(f, up);
        fight.events.push({ what: up, foe: f.id, x: f.x, z: f.z });
      }
      break;
    }
    case 'wake':
      if (f.t <= k.wake) break;
      if (!fight.minds(f)) f.felt = 0;
      begin(f, fight.minds(f) ? 'notice' : 'idle');
      break;
    case 'notice':
      turn = k.turn * 0.5;
      if (f.t > 0.6) begin(f, 'come');
      break;
    case 'come':
      turn = k.turn;
      if (d < k.ring + 0.5 && level(f, player) && !player.wading) {
        f.baulked = 0;
        begin(f, 'ring');
        break;
      }
      f.lost = d > LOST.far * feels(fight, f, player) ? f.lost + dt : 0;
      if (f.lost > LOST.after || distance(f, f.home) > k.leash) begin(f, 'home');
      else if (!f.way || above || f.blocked > 0.5 || (player.wading && shore(fight, f, ux, uz))) begin(f, 'held');
      else f.pace = k.run;
      break;
    case 'held': // at the edge of the water, or below a ledge: it stares, and steps back if the player comes near
      turn = k.turn;
      f.baulked += dt;
      if (f.baulked > LOST.shore) begin(f, 'home');
      else if (f.t > 0.7 && f.way && !above && !player.wading) begin(f, 'come');
      else if (d < LOST.back) go(-ux, -uz, k.circle);
      break;
    case 'home': { // back to its place, with its cracks; if the player comes near after all, it turns round again
      const far = distance(f, f.home);
      turn = k.turn * 0.5;
      towards = far > 0.4 ? direction(f, f.home) : f.home.yaw;
      if (far > 0.4 && f.blocked < 1) go((f.home.x - f.x) / far, (f.home.z - f.z) / far, k.walk * 1.5);
      else if (far > 0.4 || Math.abs(turnBetween(f.yaw, f.home.yaw)) < 0.1) lieDown(f);
      if (f.t > LOST.after && fight.minds(f) && !player.wading && !above && level(f, player) && d < 0.6 * feels(fight, f, player)) begin(f, 'notice');
      break;
    }
    case 'walk': { // to its goal, and to nothing else
      const far = distance(f, f.goal);
      turn = k.turn;
      towards = far > 0.3 ? direction(f, f.goal) : f.goal.yaw ?? f.yaw;
      if (far > 0.12) go((f.goal.x - f.x) / far, (f.goal.z - f.z) / far, Math.min(f.gait, 3 * far + 0.3));
      break;
    }
    case 'climb': // up the stairs behind the player: always near, never past, and slowly nearer to one who stands still
      turn = k.turn;
      if (fight.top) f.pace = clamp(1.5 * (f.behind - TOP.near - TOP.apart * f.rank), 0, clamp(f.behind - TOP.late, TOP.slow, STAIRS.fastest));
      else climb(fight, f, player);
      break;
    case 'tumble':
      f.pace = -12 * Math.exp(-1.85 * f.t);
      f.now = true;
      if (f.t > ROLLS) f.pace = 0;
      if (f.t > LIES) begin(f, 'climb');
      break;
    case 'ring': {
      turn = k.turn;
      if (d > k.ring + 2) {
        begin(f, 'come');
        break;
      }
      if (player.wading || (!level(f, player) && player.grounded)) {
        begin(f, 'held');
        break;
      }
      const near = f.next ? Math.min(k.ring, f.next.from - 0.25) : k.ring;
      const inward = d > near ? Math.min(k.circle, 3 * (d - near)) : d < k.radius + MOVE.radius + 0.35 ? -k.circle : 0;
      const side = spread(fight, f, player) * (f.unseen > 0 ? 0.8 * k.run : k.circle); // out of sight they hurry round into view
      f.vx = ux * inward + uz * side;
      f.vz = uz * inward - ux * side;
      break;
    }
    case 'up':
      if (f.t < f.long - f.move.lock) {
        turn = k.turn * (k.firm ? 0.7 : 0.8);
        if (f.move.spot) f.aim = clamp(d, ...f.move.ahead); // the spot is where the player stands when it stops turning
      }
      if (f.t >= f.long) begin(f, 'strike');
      break;
    case 'strike':
      strikeOut(fight, f, player, d, towards);
      if (f.act !== 'strike' || f.t < f.move.time) break;
      const double = f.half ? k.twice : k.chain;
      if (double && !f.second && d < 6.5 && fight.rand() < double) { // straight into another one
        f.second = true;
        const move = pick(fight, f, player);
        raise(fight, f, move, move.up * (f.half ? (k.quicker ?? 0.8) : 0.85));
        break;
      }
      f.second = false;
      begin(f, 'rest');
      break;
    case 'rest':
      if (f.t >= f.move.rest) again(fight, f);
      break;
    case 'flinch':
      if (f.t >= k.flinch) begin(f, k.scurry ? 'scurry' : 'ring');
      break;
    case 'scurry': { // off to where the sword does not reach, aslant, and then it comes again
      turn = k.turn;
      if (f.t >= k.scurry || d > k.ring + 2.2) {
        f.wait = 0.2 + 0.6 * fight.rand();
        begin(f, 'ring');
        break;
      }
      const side = k.circle * (f.n % 2 ? 1 : -1);
      f.vx = -ux * k.run + uz * side;
      f.vz = -uz * k.run - ux * side;
      break;
    }
    case 'reel':
      if (f.t >= k.reel) again(fight, f);
      break;
    case 'kneel':
      if (f.t >= k.kneel) again(fight, f);
      break;
  }

  if (turn) f.yaw += clamp(turnBetween(f.yaw, towards), -turn * dt, turn * dt);
  if (Math.abs(f.px) + Math.abs(f.pz) > 0.5) f.now = true;
  f.vx += f.px;
  f.vz += f.pz;
  const fade = Math.exp(-9 * dt);
  f.px *= fade;
  f.pz *= fade;
}

/** Home again, or as near as it can get: it lies down, sits or stands as before. */
export function lieDown(f) {
  begin(f, f.home.act === 'sit' && distance(f, f.home) > 0.4 ? 'idle' : f.home.act);
  f.felt = f.lost = f.baulked = 0;
}

/** Is there water a step ahead? */
const shore = (fight, f, ux, uz) => fight.wet(f.x + ux * (f.k.radius + LOST.bank), f.y, f.z + uz * (f.k.radius + LOST.bank));

function climb(fight, f, player) {
  const place = STAIRS.apart * f.rank;
  const watched = Math.abs(f.y - player.y) < STAIRS.below && Math.abs(turnBetween(player.yaw, direction(player, f))) < STAIRS.eye;
  // Whoever is looked at stands as still as a stone, and backs away from someone who comes at it.
  if (watched) f.pace = -clamp(2.5 * (STAIRS.off + place - f.behind), 0, 4);
  else f.pace = clamp(player.speed + 1.5 * (f.behind - place - Math.max(STAIRS.nearest, STAIRS.behind - STAIRS.nearer * fight.still)), -1, STAIRS.fastest);
  const patient = fight.sinceTurn > STAIRS.between && fight.me.sinceHurt > STAIRS.between;
  if (!watched && patient && fight.still > STAIRS.patient && f.rank === 0 && f.behind < 3 && level(f, player)) raise(fight, f, f.k.moves[0], f.k.moves[0].up);
}

function again(fight, f) {
  if (f.k.follows) return begin(f, 'climb');
  const [a, b] = f.k.again;
  f.wait = (a + (b - a) * fight.rand()) * (f.half ? (f.k.quicker ?? QUICKER) : 1) * (fight.me.hp < HEALTH.low ? TURNS.low.rest : 1);
  begin(f, 'ring');
}

function strikeOut(fight, f, player, d, towards) {
  const { move, k } = f;
  const [fx, fz] = [-Math.sin(f.yaw), -Math.cos(f.yaw)];
  if (move.far) { // a leap: whoever it touches on the way
    f.vx = (fx * move.far) / move.time;
    f.vz = (fz * move.far) / move.time;
    f.now = true;
    if (f.done || d >= k.radius + MOVE.radius + 0.12) return;
    f.done = true;
    const end = harm(fight, f, player, move);
    if (end === 'safe') return;
    f.vx = f.vz = 0;
    if (end === 'timed') return;
    push(f, -fx, -fz, 0.8);
    begin(f, 'rest');
    return;
  }
  if (move.step) {
    f.vx = (fx * move.step) / move.time;
    f.vz = (fz * move.step) / move.time;
  }
  if (f.done || f.t < move.time * 0.6) return;
  f.done = true;
  fight.events.push({ what: 'lands', foe: f.id, move: move.id, x: f.x + fx * (f.aim ?? 0), z: f.z + fz * (f.aim ?? 0) });
  if (move.spot) {
    if (Math.hypot(f.x + fx * f.aim - player.x, f.z + fz * f.aim - player.z) < move.spot + MOVE.radius) harm(fight, f, player, move);
  } else if (move.wave) {
    fight.waves.push({ x: f.x, y: f.y, z: f.z, r: move.wave[0], to: move.wave[1], v: move.wave[2], wait: 0, foe: f, move, past: false });
    if (move.echo) fight.waves.push({ x: f.x, y: f.y, z: f.z, r: move.wave[0], to: move.wave[1], v: move.wave[2], wait: move.echo, foe: f, move, past: false });
  } else if (d - MOVE.radius < move.reach && Math.abs(turnBetween(f.yaw, towards)) < move.arc) harm(fight, f, player, move);
}

/** Rings of pebbles that run outwards over the ground. Whoever is in the air when one passes is not touched. */
function spreadWaves(fight, player, dt) {
  if (!fight.waves.length) return;
  for (const w of fight.waves) {
    if (w.wait > 0) {
      w.wait -= dt;
      continue;
    }
    const d = distance(player, w);
    w.r += w.v * dt;
    if (w.past || w.r < d || w.r - w.v * dt >= d + 0.3) continue;
    w.past = true;
    if (player.grounded) harm(fight, w.foe, player, w.move);
    else fight.events.push({ what: 'jumped' });
  }
  fight.waves = fight.waves.filter((w) => w.r < w.to);
}

/** Which way to walk round the player, -1..1: apart from the others, and into the player's view. */
function spread(fight, f, player) {
  const mine = direction(player, f);
  const room = 48 * rad;
  let aside = 0;
  for (const o of fight.foes) {
    if (o === f || !awake(o) || distance(o, player) > f.k.ring + 2.5) continue;
    const off = turnBetween(direction(player, o), mine);
    if (Math.abs(off) < room) aside += (off === 0 ? (f.n < o.n ? -1 : 1) : Math.sign(off)) * (1 - Math.abs(off) / room) * 2;
  }
  const off = turnBetween(player.yaw, mine);
  if (Math.abs(off) > 38 * rad) aside -= Math.sign(off) * Math.min(1.2, (Math.abs(off) - 38 * rad) * 2);
  return Math.abs(aside) < 0.12 ? 0 : clamp(aside, -1, 1);
}

/** Nobody stands in anybody. The stone folk give way, and only the heavy ones slow down a player who walks into them. */
function makeRoom(fight, player) {
  const up = fight.foes.filter((f) => f.act !== 'heap' && !quiet(f));
  for (const f of up) f.sx = f.sz = 0;
  const part = (a, b, over, d, share) => {
    const [ux, uz] = d > 1e-6 ? [(b.x - a.x) / d, (b.z - a.z) / d] : [1, 0];
    a.sx -= ux * over * share;
    a.sz -= uz * over * share;
    b.sx += ux * over * (1 - share);
    b.sz += uz * over * (1 - share);
  };
  for (let i = 0; i < up.length; i++) {
    const a = up[i];
    for (let j = i + 1; j < up.length; j++) {
      const b = up[j];
      const d = distance(a, b);
      const over = a.k.radius + b.k.radius + 0.12 - d;
      if (over > 0 && level(a, b)) part(a, b, over, d, a.k.firm ? 0 : b.k.firm ? 1 : 0.5);
    }
    const { room = a.k.radius + MOVE.radius, press = Infinity } = awake(a) ? a.k : {}; // whoever only walks by may come near
    const d = distance(a, player);
    if (d >= room || !level(a, player)) continue;
    const [ux, uz] = d > 1e-6 ? [(a.x - player.x) / d, (a.z - player.z) / d] : [1, 0];
    a.sx += ux * (room - d);
    a.sz += uz * (room - d);
    const into = player.vx * ux + player.vz * uz - press;
    if (into > 0) {
      player.vx -= ux * into;
      player.vz -= uz * into;
    }
  }
}
