// The end of the adventure. Those who sat at the great fire follow the player up the tower, and when the lamp burns, every
// one of them, the beaten ones too, walks past the player and sits down around it. Runs in Node.

import { begin, FOLLOWS, KINDS } from './fight.js';

const deg = 180 / Math.PI;
const INSIDE = 7; // metres from the middle of the tower within which one is in it
const ON_STAIRS = 1.2; // metres above the court from which on the player is followed
const COUNT = 0.5; // seconds between two looks at who is first
const STARTLED = 0.5; // seconds after the lamp takes in which nobody stirs
const APART = 0.4; // seconds between two that set out for the lamp
const NEAR = 12; // metres of stairs: whoever is further down is put nearer, out of sight ...
const HIDDEN = [8, 1.6]; // ... so far below the top, and so far apart
const ROUND = 4.4; // metres from the lamp at which they walk around it
const GAIT = { small: 2.1, man: 1.8 };

const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function createGathering(folk, { lamp, seats, homes }) {
  const { fight, roads } = folk;
  const eight = folk.all.filter((f) => f.group === 'high');
  const court = homes.find((h) => h.group === 'high').y;
  const { first, last } = roads.laid.find((r) => r.id === 'the tower');
  // The way up, print by print, as far as the platform.
  const stairs = roads.prints.slice(first, last + 1).filter((p) => p.y < lamp.y - 0.3 && Math.hypot(p.x - lamp.x, p.z - lamp.z) < INSIDE);
  // Turns around the lamp, from the court's side: the stairs come up at 58, and beyond that is the hole.
  const [cx, cz] = [seats[1].x - lamp.x, seats[1].z - lamp.z]; // the second seat, at a turn of -4 degrees
  const facing = Math.atan2(cx, cz) * deg + 4;
  const turnOf = ({ x, z }) => {
    const turn = Math.atan2(x - lamp.x, z - lamp.z) * deg - facing;
    return ((((turn - 121.5) % 360) - 360) % 360) + 121.5; // from -238 to 121
  };
  const around = (turn, r) => ({ x: lamp.x + r * Math.sin((turn + facing) / deg), z: lamp.z + r * Math.cos((turn + facing) / deg) });
  const seatTurns = seats.map(turnOf);

  let chase = false;
  let count = 0;
  let walkers = null; // [{ f, path, from }], once the lamp burns
  const inTower = (p, above = 0) => p.y > court + above && Math.hypot(p.x - lamp.x, p.z - lamp.z) < INSIDE;

  function follow() {
    chase = true;
    count = 0;
    for (const f of eight) { // the beaten ones as well: with so much warmth that near, nobody stays down
      f.hp = f.full;
      f.k = FOLLOWS[f.k.size];
      begin(f, 'climb');
    }
  }

  function letGo() {
    chase = false;
    for (const f of eight) {
      if (!f.k.follows) continue;
      f.k = KINDS[f.k.size];
      f.rank = 0;
      if (f.act === 'climb' || f.act === 'tumble') begin(f, 'come');
    }
  }

  /** Whoever is nearest goes first, but nobody changes places for less than a step. */
  function rank() {
    const key = (f) => f.behind + 0.9 * f.rank;
    eight.filter((f) => f.k.follows).sort((a, b) => key(a) - key(b)).forEach((f, i) => (f.rank = i));
  }

  /** Everybody to a seat: those who are already up here first, and the one that has gone furthest round to the last seat. */
  function callAll() {
    if (chase) letGo();
    fight.top = false;
    fight.waves = [];
    const up = eight.filter((f) => f.act !== 'heap' && f.y > lamp.y - 0.3 && turnOf(f) < 58).sort((a, b) => turnOf(a) - turnOf(b));
    const below = eight.filter((f) => !up.includes(f)).sort((a, b) => (a.act === 'heap') - (b.act === 'heap') || a.behind - b.behind);
    let far = HIDDEN[0];
    walkers = [...up, ...below].map((f, i) => {
      const seat = seats[seats.length - 1 - i];
      const path = [];
      let turn = turnOf(f);
      if (!up.includes(f)) {
        let n = inTower(f, 0.5) && f.act !== 'heap' ? nearest(f) : -1;
        const togo = 0.55 * (stairs.length - n);
        if (n < 0 || togo > NEAR) {
          n = Math.max(0, stairs.length - 1 - Math.round(far / 0.55));
          folk.put(f, stairs[n]);
        }
        far = Math.max(far, 0.55 * (stairs.length - n)) + HIDDEN[1];
        path.push(...stairs.slice(n + 1));
        turn = 30;
      }
      const to = seatTurns[seats.length - 1 - i];
      const steps = Math.max(1, Math.ceil(Math.abs(turn - to) / 15));
      for (let s = 0; s <= steps; s++) path.push(around(turn + ((to - turn) * s) / steps, ROUND));
      path.push(seat);
      Object.assign(f, { k: KINDS[f.k.size], home: { ...f.home, ...seat, act: 'sit' }, goal: { x: f.x, z: f.z, yaw: f.yaw }, gait: 0, hp: f.full, px: 0, pz: 0, move: null });
      begin(f, 'walk');
      return { f, seat, path, from: STARTLED + APART * i };
    });
  }

  function nearest(f) {
    let best = -1;
    stairs.forEach((p, n) => {
      if (Math.abs(p.y - f.y) < 1.2 && (best < 0 || apart(p, f) < apart(stairs[best], f))) best = n;
    });
    return best;
  }

  function walk(w, lit) {
    const { f, path, seat } = w;
    if (f.act !== 'walk') return;
    if (lit < w.from) return;
    f.gait = GAIT[f.k.size];
    while (path.length > 1 && apart(f, path[0]) < 0.6) path.shift();
    f.goal = path[0];
    const there = apart(f, seat);
    w.near = there < 1 ? (w.near ?? 0) + 1 / 60 : 0;
    if (there < 0.2 || w.near > 1.5) {
      f.goal = { x: f.x, z: f.z, yaw: seat.yaw };
      if (Math.abs(Math.sin((f.yaw - seat.yaw) / 2)) < 0.05) begin(f, 'sit');
    }
  }

  return {
    /** How many are on the stairs behind the player. */
    get climbing() {
      return chase ? eight.filter((f) => f.k.follows && inTower(f, 0.3)).length : 0;
    },
    /** Has somebody come up to the platform? */
    get arrived() {
      return eight.some((f) => f.act !== 'heap' && f.y > lamp.y - 0.3);
    },
    /** Has everybody sat down at the lamp? */
    get seated() {
      return Boolean(walkers) && eight.every((f) => f.act === 'sit');
    },

    /** Call after every step of the folk. `lit` is for how many seconds the lamp has been burning, or -1. */
    step(dt, player, stones, lit) {
      if (lit >= 0) {
        if (!walkers) callAll();
        for (const w of walkers) walk(w, lit);
        return;
      }
      if (!chase && stones === 3 && inTower(player, ON_STAIRS)) follow();
      else if (chase && !inTower(player, 0) && player.y < court + 1) letGo();
      if (!chase) return;
      fight.top = player.y > lamp.y - 0.3;
      if ((count -= dt) > 0) return;
      count = COUNT;
      rank();
    },

    /** For a game that was finished before: they have been sitting there all the time. */
    sitDown() {
      eight.forEach((f, i) => {
        const seat = seats[i];
        Object.assign(f, { k: KINDS[f.k.size], home: { ...f.home, ...seat, act: 'sit' }, hp: f.full });
        folk.put(f, seat);
        begin(f, 'sit');
      });
      walkers = [];
    },
  };
}
