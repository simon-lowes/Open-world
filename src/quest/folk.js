// The stone folk of the valley. The rules of the fight (fight.js) say what each of them wants, their legs (legs.js) carry
// them over the land, and this brings the two together: where they rest, who wakes, and what is left of them. Runs in Node.

import { MOVE } from '../config.js';
import { walkStraight } from '../player.js';
import { begin, createFight, lieDown, stepFight } from './fight.js';
import { createLegs } from './legs.js';
import { createRoads } from './roads.js';

const LONGEST_TICK = 1 / 60;
const FAR = 60; // metres: whoever rests further off than this is left alone
const PUT_HOME = 80; // metres from the player at which one that did not get home is put there
const TURN = 0.25; // seconds between two that are called
const WALKER = { radius: MOVE.radius, height: MOVE.height, wade: MOVE.wade, swims: false };

const RESTING = new Set(['sleep', 'idle', 'sit', 'heap']);
const FOLLOWING = new Set(['come', 'held', 'climb', 'tumble', 'up', 'strike', 'rest']); // who needs to know the way

const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * `homes` are the stone folk at rest, as in places.js, `laid` the ways laid beforehand, as for createRoads(), and `rand` a
 * stream of random numbers. `minds(foe)` says whether one cares about the player at all.
 */
export function createFolk(world, { homes, laid = [], rand, minds }) {
  const roads = createRoads(world, laid);
  const legs = createLegs(world, roads);
  const fight = createFight({
    homes, rand, minds,
    free: (from, to) => !Number.isNaN(walkStraight(world, WALKER, from, to, 0.6)),
    wet: (x, y, z) => world.waterAt(x, z) > Math.max(y - 1, world.heightAt(x, z) + 0.05),
  });
  const { foes, me } = fight;
  const legOf = foes.map((f) => legs.add({ ...f.home, radius: f.k.radius, height: f.k.height }));
  const wayOf = foes.map(() => null);
  const events = [];
  const slowed = {};

  function put(f, spot = f.home) {
    legs.put(legOf[f.n], spot);
    Object.assign(f, { x: spot.x, y: spot.y, z: spot.z, yaw: spot.yaw ?? f.yaw, px: 0, pz: 0, blocked: 0, half: false });
  }

  /** Back to rest, at home, with all its cracks. */
  function sendHome(f) {
    put(f);
    f.late = f.home.late ?? 0;
    lieDown(f);
  }

  function tick(dt, player, hands) {
    if (foes.some((f) => !RESTING.has(f.act))) legs.begin(dt, player);
    else roads.tread(player);
    for (const f of foes) {
      if (!FOLLOWING.has(f.act)) continue;
      const leg = legOf[f.n];
      wayOf[f.n] = legs.way(leg, player, dt);
      f.way = wayOf[f.n] !== null;
      f.behind = legs.behind(leg, player);
    }
    const frozen = fight.stop > 0;
    for (const e of stepFight(fight, player, hands, dt)) events.push(e);
    if (frozen || fight.stop > 0) return;
    for (const f of foes) move(f, player, dt);
  }

  function move(f, player, dt) {
    const leg = legOf[f.n];
    const { body } = leg;
    if (RESTING.has(f.act)) {
      const far = distance(f, player);
      if (far < FAR && (!body.grounded || body.speed > 0.01)) legs.step(leg, 0, 0, false, dt);
      else if (far > PUT_HOME && f.act !== 'heap' && distance(f, f.home) > 0.4) sendHome(f);
      else return;
    } else {
      let { vx, vz } = f;
      const way = f.pace ? wayOf[f.n] : null;
      if (way) {
        vx += way[0] * f.pace;
        vz += way[1] * f.pace;
      }
      body.yaw = f.yaw;
      legs.step(leg, vx, vz, f.now, dt);
      if (f.sx || f.sz) legs.nudge(leg, f.sx, f.sz);
      const wish = Math.hypot(vx, vz);
      f.blocked = wish > 0.5 && body.speed < 0.25 * wish ? f.blocked + dt : 0;
    }
    if (body.sunk && f.act !== 'heap') {
      begin(f, 'heap');
      events.push({ what: 'sinks', foe: f.id, x: body.x, z: body.z });
    }
    f.x = body.x;
    f.y = body.y;
    f.z = body.z;
  }

  return {
    /** All of them, beaten or not. What they do is in `act`, and `t` is for how many seconds they have done it. */
    all: foes,
    /** The player's side: `hp` is the warmth that is left, of `most`; `act`, `t` and `blow` are what the sword does. */
    me,
    fight,
    roads,
    legOf: (f) => legOf[f.n],
    put,

    /** Goes on by `dt` seconds. `hands` is { strike, guard, walk }. Returns what happened: a list that is used again. */
    step(dt, player, hands) {
      events.length = 0;
      const ticks = Math.max(1, Math.ceil(dt / LONGEST_TICK - 0.01));
      for (let i = 0; i < ticks; i++) tick(dt / ticks, player, i ? { ...hands, strike: false } : hands);
      return events;
    },

    /** What the keys ask the feet for, slower while the sword is busy. */
    feet(input) {
      Object.assign(slowed, input);
      slowed.forward *= me.pace;
      slowed.right *= me.pace;
      slowed.sprint = input.sprint && me.act !== 'guard';
      return slowed;
    },

    /** Everybody of this group gets up, one after the other, after so many seconds. */
    rouse(group, after = 0) {
      let late = after;
      for (const f of foes) {
        if (f.group !== group || !RESTING.has(f.act) || f.act === 'heap') continue;
        f.felt = 0.001;
        f.late = late;
        late += TURN;
      }
    },

    /** Everybody who is up goes to rest at home, at once. The beaten stay beaten. */
    settle() {
      for (const f of foes) if (f.act !== 'heap') sendHome(f);
      fight.waves = [];
      fight.stop = 0;
      Object.assign(me, { act: 'ready', t: 0, pace: 1, asked: false, sharp: 0, reel: 0 });
    },

    /** These have been beaten before. Whoever sat on a wall lies beside it. */
    lay(ids) {
      for (const f of foes) {
        if (!ids.includes(f.id)) continue;
        const { home } = f;
        const beside = { x: home.x + 1.3 * Math.sin(home.yaw), z: home.z + 1.3 * Math.cos(home.yaw) };
        const y = home.act === 'sit' ? walkStraight(world, f.k, home, beside) : NaN;
        put(f, Number.isNaN(y) ? home : { ...beside, y, yaw: home.yaw });
        begin(f, 'heap');
      }
    },
  };
}
