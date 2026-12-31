// Checks on the fight: what the sword and the guard do, who of the stone folk may strike when, and whether people of all
// sorts can win. Played on level ground with the player's own legs.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bearing } from '../src/angles.js';
import { createPlayer, stepPlayer } from '../src/player.js';
import { HEALTH, awake } from '../src/quest/fight.js';
import { createFolk } from '../src/quest/folk.js';
import { random } from '../src/world/noise.js';
import { createBot } from './bots.js';
import { box, keys, makeWorld } from './yard.js';

const DT = 1 / 60;
const flat = makeWorld();
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * A player at `from` ([x, z], looking along -z) and some of the stone folk, who look at the player. run(seconds, hands) goes
 * on with the fight: hands(now) says what the player does: { strike, guard, yaw, and any key }.
 */
function scene(homes, { world = flat, from = [0, 0], stones = 0, seed = 1, minds, laid } = {}) {
  const player = createPlayer(world, { x: from[0], z: from[1] });
  const folk = createFolk(world, {
    homes: homes.map((h, i) => ({ id: `yard-${i + 1}`, group: 'yard', kind: 'small', act: 'idle', y: world.heightAt(h.x, h.z), yaw: bearing(h.x, h.z, from[0], from[1]), ...h })),
    rand: random(seed), minds, laid,
  });
  folk.fight.stones = stones;
  folk.me.armed = true;
  const all = [];
  let now = 0;
  const play = {
    player, folk, me: folk.me, all, foe: folk.all[0],
    /** Everything of this kind that has happened. */
    of: (what) => all.filter((e) => e.what === what),
    run(seconds, hands = () => ({}), each = () => {}) {
      for (let left = Math.round(seconds / DT); left > 0; left--) {
        const { strike = false, guard = false, yaw = player.yaw, ...pressed } = hands(now);
        player.yaw = yaw;
        stepPlayer(player, folk.feet(keys(pressed)), DT, world);
        for (const e of folk.step(DT, player, { strike, guard, walk: Boolean(pressed.walk) })) all.push({ ...e, now });
        now += DT;
        if (each(now) === false) break;
      }
      return play;
    },
  };
  return play;
}

/** A click every so many seconds. */
const clicks = (every, more = {}) => (now) => ({ strike: Math.round(now / DT) % Math.round(every / DT) === 0, ...more });
const facing = (play, foe = play.foe) => bearing(play.player.x, play.player.z, foe.x, foe.z);
const never = () => false;

describe('the sword', () => {
  it('hits whoever stands before the player, and nobody further off', () => {
    const near = scene([{ x: 0, z: -2.2 }], { minds: never }).run(1, clicks(9));
    assert.equal(near.of('swing').length, 1);
    assert.equal(near.of('touch').length, 1, 'one that does not mind the player is only touched');
    const far = scene([{ x: 0, z: -4.2 }], { minds: never }).run(1, clicks(9));
    assert.equal(far.of('swing').length, 1);
    assert.equal(far.of('touch').length, 0);
    const behind = scene([{ x: 0, z: 1.5 }], { minds: never }).run(1, clicks(9));
    assert.equal(behind.of('touch').length, 0);
  });

  it('is of no use before it has been taken', () => {
    const play = scene([{ x: 0, z: -2 }], { minds: never });
    play.me.armed = false;
    play.run(1, clicks(0.2, { guard: true }));
    assert.deepEqual(play.all, []);
    assert.equal(play.me.act, 'ready');
  });

  it('comes in threes, and the third is slow and heavy', () => {
    const play = scene([]).run(3, clicks(0.1));
    const swings = play.of('swing');
    assert.deepEqual(swings.slice(0, 6).map((e) => e.blow), [0, 1, 2, 0, 1, 2]);
    assert.ok(swings[3].now - swings[2].now > 1.5 * (swings[1].now - swings[0].now), 'the third takes longer');
    const rested = scene([]).run(4, clicks(1.4));
    assert.deepEqual(rested.of('swing').map((e) => e.blow), [0, 0, 0], 'after a rest it starts anew');
  });

  it('beats a small one with three, two, two and one blows as the stones grow more', () => {
    const blows = [0, 1, 2, 3].map((stones) => {
      const play = scene([{ x: 0, z: -2.1 }], { stones }).run(0.7); // it has noticed
      play.run(20, (now) => ({ ...clicks(1.2)(now), yaw: facing(play), forward: apart(play.player, play.foe) > 2.2 ? 1 : 0 }), () => play.foe.act !== 'heap');
      assert.equal(play.foe.act, 'heap', `beaten with ${stones} stones`);
      return play.of('hit').length;
    });
    assert.deepEqual(blows, [3, 2, 2, 1]);
  });

  it('bites twice as hard on one that has not noticed the player', () => {
    const play = scene([{ x: 0, z: -9, kind: 'man', yaw: 0 }]); // it looks the other way
    play.run(12, () => {
      const near = apart(play.player, play.foe) < 2.5;
      return { walk: true, forward: near ? 0 : 1, strike: near };
    }, () => !play.of('hit').length);
    const [first] = play.of('hit');
    assert.equal(first?.bite, 2, 'creeping up on it was worth it');
  });

  it('hurts only the one in the middle, and pushes the others aside', () => {
    const play = scene([{ x: 0.1, z: -2 }, { x: 1.5, z: -1.9 }]).run(0.65);
    const before = play.folk.all[1].x;
    play.run(0.6, (now) => ({ strike: true, yaw: facing(play) }), () => !play.of('hit').length);
    play.run(0.25);
    assert.deepEqual([...new Set(play.of('hit').map((e) => e.foe))], ['yard-1']);
    assert.ok(play.folk.all[1].x > before + 0.2, 'the other one has given way');
  });
});

describe('the guard', () => {
  /** One small one that strikes at a player who does this once it has raised its arms. */
  function struck(hands, { kind = 'small', yaw } = {}) {
    const play = scene([{ x: 0, z: -4, kind }]);
    play.run(20, () => ({ yaw: yaw?.(play) ?? facing(play), ...hands(play.foe) }), () => !play.all.some((e) => ['hurt', 'stopped', 'timed'].includes(e.what)));
    return play;
  }

  it('stops the blow of a small one', () => {
    const play = struck((foe) => ({ guard: foe.act === 'up' || foe.act === 'strike' }));
    assert.equal(play.all.at(-1).what, 'stopped');
    assert.equal(play.me.hp, HEALTH.most);
  });

  it('does not help against a blow from behind', () => {
    let turned = 0;
    const play = struck((foe) => ({ guard: foe.act === 'up' || foe.act === 'strike' }), {
      yaw: (p) => facing(p) + (p.foe.act === 'up' && p.foe.t > 0.5 * p.foe.long ? (turned = Math.PI) : turned),
    });
    assert.equal(play.all.at(-1).what, 'hurt');
    assert.ok(play.me.hp < HEALTH.most - 10);
  });

  it('raised at the last moment makes it reel, and the next blow bites hard', () => {
    const play = struck((foe) => ({ guard: foe.act === 'strike' && foe.t > 0.12 }));
    assert.equal(play.all.at(-1).what, 'timed');
    assert.equal(play.foe.act, 'reel');
    play.run(0.8, () => ({ strike: true, yaw: facing(play), forward: apart(play.player, play.foe) > 2.4 ? 1 : 0 }), () => !play.of('hit').length);
    assert.deepEqual(play.of('hit').map((e) => e.bite), [3]);
    assert.equal(play.foe.act, 'heap');
  });

  it('lets a quarter of a man-high one’s blow through', () => {
    const play = struck((foe) => ({ guard: foe.act === 'up' || foe.act === 'strike' }), { kind: 'man' });
    assert.equal(play.all.at(-1).what, 'stopped');
    assert.ok(play.me.hp < HEALTH.most && play.me.hp > HEALTH.most - 8, `${play.me.hp}`);
  });

  it('makes the feet slow', () => {
    const play = scene([]);
    const run = play.run(1, () => ({ forward: 1 })).player.speed;
    play.run(1, () => ({ forward: 1, sprint: true, guard: true }));
    assert.ok(play.player.speed < 0.5 * run, `${play.player.speed} of ${run} m/s`);
  });
});

describe('the stone folk', () => {
  it('feel the player from further off with every stone, and from close by when the player treads softly', () => {
    const woken = (stones, pressed) => {
      const play = scene([{ x: 0, z: -40, act: 'sleep' }], { stones });
      play.run(30, () => ({ forward: 1, ...pressed }), () => play.foe.act === 'sleep');
      return apart(play.player, play.foe);
    };
    const running = [0, 1, 2, 3].map((stones) => woken(stones, {}));
    for (const [i, far] of [14, 18, 22, 26].entries()) assert.ok(Math.abs(running[i] - far) < 0.5, `${running[i]} m with ${i}`);
    assert.ok(woken(0, { walk: true }) < 6.5);
  });

  it('raise their arms before every blow, long enough to see it coming', () => {
    for (const [kind, least] of [['small', 0.8], ['man', 1]]) {
      const play = scene([{ x: 0, z: -5, kind }]);
      play.run(15, () => ({ yaw: facing(play) }));
      assert.ok(play.of('hurt').length >= 2, `${kind}: it does strike`);
      for (const hurt of play.of('hurt')) {
        const up = play.of('up').filter((e) => e.now < hurt.now).at(-1);
        assert.ok(hurt.now - up.now >= least, `${kind}: only ${hurt.now - up.now} s`);
      }
    }
  });

  it('do not strike from behind the player’s back, unless they have waited there for long', () => {
    const play = scene([{ x: 0, z: 5 }, { x: 1, z: 6 }]);
    play.run(12, () => ({ yaw: facing(play) + Math.PI }));
    assert.ok(play.of('up').length, 'they do in the end');
    for (const e of play.of('up')) assert.ok(e.now > 6, `after ${e.now} s`);
  });

  it('give up when the player runs away, and go home', () => {
    const play = scene([{ x: 0, z: -8 }, { x: 2, z: -9, kind: 'man' }]);
    play.folk.rouse('yard');
    play.run(2);
    play.run(12, () => ({ yaw: Math.PI, forward: 1, sprint: true }));
    assert.ok(play.folk.all.every((f) => f.act === 'home' || f.act === 'idle'), play.folk.all.map((f) => f.act).join());
    play.run(25);
    for (const f of play.folk.all) {
      assert.equal(f.act, 'idle');
      assert.ok(apart(f, f.home) < 0.6, 'it stands where it stood');
    }
  });

  const bank = (x) => Math.max(-0.7, Math.min(0, -0.4 * (Math.abs(x - 12) < 5 ? 5 - Math.abs(x - 12) : 0)));
  const brook = makeWorld((x) => bank(x), { waterAt: (x) => (Math.abs(x - 12) < 5.5 ? -0.05 : -Infinity) });

  it('never go into water, strike at nobody there, and go home after a while', () => {
    const play = scene([{ x: -4, z: 0 }, { x: -4, z: 2 }, { x: -5, z: -2, kind: 'man' }], { world: brook, from: [2, 0] });
    play.run(2, () => ({ yaw: Math.PI / 2 }));
    play.run(3, () => ({ yaw: -Math.PI / 2, forward: play.player.x < 11.5 ? 1 : 0 }));
    assert.ok(play.player.wading);
    const before = play.of('hurt').length;
    play.run(35, () => ({ yaw: Math.PI / 2 }), () => {
      for (const f of play.folk.all) assert.ok(brook.waterAt(f.x) < f.y + 0.02, `one stands in the water at ${f.x}`);
    });
    assert.equal(play.of('hurt').length, before);
    assert.ok(play.folk.all.every((f) => f.act === 'idle' || f.act === 'home'), play.folk.all.map((f) => f.act).join());
  });

  it('are beaten when they are knocked into deep water', () => {
    const steep = makeWorld((x) => (x > 6 ? -3 : 0), { waterAt: (x) => (x > 6 ? -1 : -Infinity) });
    const play = scene([{ x: 5.3, z: 0 }], { world: steep, from: [3.2, 0] });
    play.run(0.62, () => ({ yaw: -Math.PI / 2 }));
    play.run(1.2, () => ({ strike: true, yaw: -Math.PI / 2 }), () => play.foe.act !== 'heap');
    assert.equal(play.foe.act, 'heap');
    assert.equal(play.of('sinks').length, 1);
  });

  it('do not strike or get struck across a ledge', () => {
    const ledge = makeWorld(() => 0, { colliders: [box(8, 0, 4, 9, 4.4)] });
    const play = scene([{ x: 2, z: 1, stays: true }, { x: 1, z: 2, stays: true }], { world: ledge, from: [5, 0], stones: 2 });
    Object.assign(play.player, { x: 5, y: 4.4 });
    play.folk.rouse('yard');
    play.run(20, clicks(0.6, { yaw: Math.PI / 2 }));
    assert.equal(play.of('hurt').length + play.of('hit').length, 0);
    assert.ok(play.folk.all.every((f) => f.act === 'idle' || f.act === 'home'), 'after a while they give up');
    play.run(6);
    assert.ok(play.folk.all.every((f) => f.act === 'idle'), 'and leave the player in peace');
  });

  it('do not touch each other or the player, nor stand in one line', () => {
    const play = scene([-3, -1.5, 0, 1.5, 3].map((x) => ({ x, z: -7 })));
    play.folk.rouse('yard');
    let close = 0;
    let steps = 0;
    play.run(14, () => ({ yaw: facing(play) }), (now) => {
      if (now < 3) return;
      const { all } = play.folk;
      for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++, steps++) if (apart(all[i], all[j]) < 0.7) close++;
    });
    assert.ok(close / steps < 0.02, `${((100 * close) / steps).toFixed(1)}% of the time`);
  });

  it('all wake when they are called, one after the other', () => {
    const play = scene([0, 1, 2].map((i) => ({ x: 2 * i, z: -30, act: 'sleep' })));
    play.folk.rouse('yard', 2);
    play.run(1.9);
    assert.ok(play.folk.all.every((f) => f.act === 'sleep'));
    play.run(3);
    assert.ok(play.folk.all.every((f) => f.act === 'come' || f.act === 'ring'), play.folk.all.map((f) => f.act).join());
    const times = play.of('wake').map((e) => e.now);
    assert.equal(times.length, 3);
    assert.ok(times[2] > times[0] + 0.3);
  });

  it('stay as they are while they do not mind the player', () => {
    let minds = false;
    const play = scene([{ x: 0, z: -3, act: 'sleep' }], { minds: () => minds });
    play.run(5, clicks(1));
    assert.equal(play.foe.act, 'sleep');
    play.folk.rouse('yard');
    play.run(3);
    assert.equal(play.foe.act, 'idle', 'it gets up when called, and waits');
    minds = true;
    play.folk.rouse('yard');
    play.run(2);
    assert.ok(awake(play.foe), play.foe.act);
  });

  it('go to sleep at home at once when the player has gone cold or is somewhere else', () => {
    const play = scene([{ x: 0, z: -8, act: 'sleep' }, { x: 2, z: -8, act: 'sleep' }]).run(5, () => ({ forward: 0.4 }));
    play.folk.all[1].hp = 1;
    play.folk.settle();
    for (const f of play.folk.all) assert.deepEqual([f.act, f.x, f.z], ['sleep', f.home.x, f.home.z]);
    assert.equal(play.folk.all[1].hp, 1, 'and keep their cracks');
  });
});

describe('the big one', () => {
  const big = [{ x: 0, z: -6, kind: 'big' }];

  it('shrugs off blows until it has struck', () => {
    const play = scene(big, { stones: 2 });
    play.run(40, (now) => ({ ...clicks(0.35)(now), yaw: facing(play), forward: apart(play.player, play.foe) > 3.2 ? 1 : 0 }), () => play.of('hit').length < 9);
    const [weak, hard] = [play.of('hit').filter((e) => e.soft), play.of('hit').filter((e) => !e.soft)];
    assert.ok(hard.length && hard.every((e) => e.bite <= 0.41), 'a tenth');
    assert.ok(weak.every((e) => e.bite >= 2), 'all of it after its blow');
  });

  it('kneels once at half its health, and then sends rings that one can jump over', () => {
    const play = scene(big);
    play.run(1);
    play.foe.hp = play.foe.full / 2 + 0.05;
    play.run(20, (now) => ({ ...clicks(0.35)(now), yaw: facing(play), forward: apart(play.player, play.foe) > 3.2 ? 1 : 0 }), () => play.foe.act !== 'kneel');
    assert.equal(play.of('breaks').length, 1);
    const { fight } = play.folk;
    const before = play.of('hurt').length;
    let rings = 0;
    play.run(60, () => {
      const away = apart(play.player, play.foe);
      const ring = fight.waves[0];
      if (ring) rings++;
      const soon = ring && away - ring.r < 2.2 && away - ring.r > 0;
      return { yaw: facing(play), forward: away < 6.4 ? -1 : away > 7.4 ? 1 : 0, jump: Boolean(soon) };
    }, () => play.of('jumped').length < 2);
    assert.ok(play.of('jumped').length >= 2, `${rings} steps with a ring about`);
    assert.equal(play.of('hurt').slice(before).filter((e) => e.move === 'wave').length, 0);
  });

  it('holds up whoever runs at it, and so does a man-high one: near enough for the sword, and far enough to be seen', () => {
    for (const [kind, sprint, least, most, far] of [['big', false, 2.9, 3.3, 2.5], ['big', true, 2.9, 3.3, 2.5], ['man', false, 1.3, 2.7, 5]]) {
      const play = scene([{ x: 0, z: -9, kind, act: 'ring' }]);
      let nearest = Infinity;
      let shoved = 0;
      let [x, z] = [0, -9];
      play.run(5, () => ({ yaw: facing(play), forward: 1, sprint }), (now) => {
        nearest = Math.min(nearest, apart(play.player, play.foe));
        if (now > 3) shoved += Math.hypot(play.foe.x - x, play.foe.z - z);
        [x, z] = [play.foe.x, play.foe.z];
      });
      assert.ok(nearest > least && nearest < most, `${kind}: ${nearest.toFixed(2)} m`);
      assert.ok(shoved < far, `${kind}: pushed along like a cart, ${shoved.toFixed(1)} m in two seconds`);
    }
  });

  it('locks nobody in: the player gets through where it stands in the way and cannot go back', () => {
    const world = makeWorld(undefined, { colliders: [box(-5.6, -8, 5, 0.5, 4), box(5.6, -8, 5, 0.5, 4)] }); // a wall with a gap that is too narrow for it
    const play = scene([{ x: 0, z: -6.3, kind: 'big', act: 'ring' }], { world });
    play.run(12, () => ({ yaw: 0, forward: 1 }), () => play.player.z > -10);
    assert.ok(play.player.z <= -10, `the player is at ${play.player.x.toFixed(1)}, ${play.player.z.toFixed(1)}, and it is at ${play.foe.x.toFixed(1)}, ${play.foe.z.toFixed(1)}`);
  });

  it('has more health with every stone', () => {
    const full = [0, 1, 2].map((stones) => scene(big, { stones }).run(1).foe.full);
    assert.deepEqual(full, [36, 52, 68]);
  });
});

describe('the slab-ward', () => {
  const ward = [{ x: 0, z: -4, kind: 'ward' }];

  it('shrugs off light frontal slashes until cracked by a heavy third blow', () => {
    const play = scene(ward, { stones: 3 }).run(0.7);
    play.run(4, (now) => ({ ...clicks(0.32)(now), yaw: facing(play), forward: apart(play.player, play.foe) > 2.2 ? 1 : 0 }), () => play.of('breaks').length < 1);
    const hits = play.of('hit');
    assert.ok(hits.slice(0, 2).length === 2 && hits.slice(0, 2).every((e) => !e.soft && e.bite < 0.6), `${JSON.stringify(hits)}`);
    assert.equal(play.foe.act, 'reel');
    assert.equal(play.of('breaks').length, 1);
  });

  it('breaks open on a timed guard riposte', () => {
    const play = scene(ward, { stones: 3 });
    play.run(20, () => ({ yaw: facing(play), guard: play.foe.act === 'strike' && play.foe.t > 0.08 }), () => !play.of('timed').length);
    assert.equal(play.of('timed').length, 1);
    play.run(1.0, () => ({ strike: true, yaw: facing(play), forward: apart(play.player, play.foe) > 2.4 ? 1 : 0 }), () => !play.of('hit').length);
    assert.equal(play.of('hit')[0].soft, true);
    assert.ok(play.of('hit')[0].bite >= 9, `${play.of('hit')[0].bite}`);
  });

  it('takes full damage from a flanking blow behind its slabs', () => {
    const play = scene([{ x: 0, z: -2.2, kind: 'ward', yaw: 0 }], { from: [0, 0], stones: 3 });
    play.foe.felt = 1; // awake, not surprised
    play.foe.act = 'ring';
    play.foe.wait = 9;
    play.foe.yaw = 0; // looking away along -z
    play.run(0.5, clicks(9), () => !play.of('hit').length);
    assert.equal(play.of('hit')[0].soft, true);
    assert.equal(play.of('hit')[0].bite, 3);
  });
});

describe('the deep-cold elder', () => {
  const elder = [{ x: 0, z: -6, kind: 'elder' }];

  it('chains double swings before kneeling and speeds up after kneeling', () => {
    const play = scene(elder, { stones: 3, seed: 3 });
    play.foe.act = 'ring';
    play.foe.wait = 0.05;
    play.run(40, () => ({ yaw: facing(play), guard: play.foe.act === 'up' || play.foe.act === 'strike' }), () => play.of('up').length < 8);
    const ups = play.of('up');
    assert.ok(ups.some((e, i) => i > 0 && e.now - ups[i - 1].now < 1.8), 'chained double swing');
    assert.ok(play.foe.k.quicker < 0.85);
  });

  it('sends staggered double rings that can be jumped then timed-guarded', () => {
    const play = scene([{ x: 0, z: -7, kind: 'elder', act: 'ring' }], { stones: 3 });
    play.foe.next = play.foe.k.moves.find((m) => m.id === 'wave');
    play.foe.wait = 0.05;
    const { fight } = play.folk;
    play.run(12, () => {
      const away = apart(play.player, play.foe);
      const jumped = play.of('jumped').length >= 1;
      const w0 = fight.waves.find((w) => !w.past && !(w.wait > 0));
      const jump = Boolean(!jumped && w0 && away - w0.r < 2.2 && away - w0.r > 0);
      const guard = Boolean(jumped && w0 && away - w0.r < 1.1 && away - w0.r > -0.2);
      return { yaw: facing(play), jump, guard };
    }, () => play.of('stopped').length < 1);
    assert.ok(play.of('jumped').length >= 1, 'jumped first ring');
    assert.ok(play.of('stopped').length >= 1, 'guarded echo ring');
    assert.equal(play.of('hurt').length, 0, 'took zero damage from both rings');
  });
});

describe('the practice fight', () => {
  const first = [{ x: 1, z: -5, kind: 'first' }];

  it('cannot be lost', () => {
    const play = scene(first);
    play.run(90, () => ({ yaw: facing(play) }));
    assert.ok(play.of('hurt').length > 5, 'even by somebody who does nothing');
    assert.ok(play.me.hp >= 40, `${play.me.hp}`);
  });
  it('is not over before the player has seen its arms go up', () => {
    const play = scene(first);
    play.run(40, (now) => ({ ...clicks(0.3)(now), yaw: facing(play), forward: apart(play.player, play.foe) > 2.3 ? 1 : 0 }), () => play.foe.act !== 'heap');
    assert.equal(play.foe.act, 'heap');
    assert.ok(play.of('up').length >= 2 || play.of('stopped').length || play.of('timed').length);
  });
});

// People of all sorts: how much warmth a fight costs them, and how often they fall

const walled = (...colliders) => makeWorld(() => 0, { colliders });
const post = (x, z, r, y1 = 4) => ({ kind: 'cyl', x, z, r, y0: -1, y1 });
const FIGHTS = {
  practice: { world: walled(post(-2.5, 3, 0.8)), from: [0, 6], homes: [{ kind: 'first', x: 1, z: -1, act: 'sleep' }] },
  bridge: {
    world: walled(box(-2.21, 0, 0.21, 27, 1), box(2.21, 0, 0.21, 27, 1)), from: [0, 14],
    homes: [1.95, 0.65, -0.65, -1.95].map((z) => ({ x: 2.2, z, y: 1, yaw: -Math.PI / 2, act: 'sit' })),
  },
  hall: {
    world: walled(box(-5.6, 0, 0.6, 14, 4), box(5.6, 0, 0.6, 14, 4), box(0, -13.6, 6, 0.6, 4), box(-3.6, 13.6, 2.25, 0.6, 4), box(3.6, 13.6, 2.25, 0.6, 4),
      ...[[-3.3, -7], [-3.3, -1], [3.3, -7], [3.3, -1], [3.3, 5], [-3.3, 5]].map(([x, z]) => post(x, z, 0.5))),
    from: [3.6, 1.8], stones: 2, called: true,
    homes: [{ kind: 'man', x: 0.2, z: -8.6, act: 'sleep' }, ...[[-1.8, -9.4], [2, -9.1], [-2.6, -5.6], [1.4, -6.4]].map(([x, z]) => ({ x, z, act: 'sleep' }))],
  },
  pool: {
    world: walled(box(-17, 0, 0.5, 20, 4), box(17, 0, 0.5, 20, 4), box(0, -17, 20, 0.5, 4), box(0, 20, 20, 0.5, 4), post(-6, -5, 1.1), post(7, -7, 1.3), post(9, 4, 0.9)),
    from: [0, 14], stones: 2, homes: [{ kind: 'big', x: 0, z: 0, act: 'sleep' }],
  },
  court: {
    world: walled(box(0, -7, 30, 0.5, 4), box(0, 15.5, 30, 0.5, 4), box(-18, 4, 0.5, 15, 4), box(18, 4, 0.5, 15, 4), post(0, 0, 2.3)),
    from: [0, 13], stones: 3,
    homes: [[2.8, 2, 'man'], [3.4, -0.4], [2.3, -2.8], [-0.4, -3.6, 'man'], [-2.8, -2.4], [-3.4, -0.1], [-2.4, 2.3, 'man'], [0.4, 3.6]].map(([x, z, kind = 'small']) => ({ x, z, kind, act: 'sit' })),
  },
  pass: {
    world: walled(box(-14, 0, 0.5, 20, 4), box(14, 0, 0.5, 20, 4), box(0, -16, 16, 0.5, 4), box(0, 18, 16, 0.5, 4)),
    from: [0, 11], stones: 3,
    homes: [{ kind: 'ward', x: 0, z: -2, act: 'sleep' }, { kind: 'man', x: -2.4, z: -1, act: 'sleep' }, { x: 2.4, z: -1, act: 'sleep' }],
  },
  deep: {
    world: walled(box(-18, 0, 0.5, 22, 4), box(18, 0, 0.5, 22, 4), box(0, -18, 20, 0.5, 4), box(0, 20, 20, 0.5, 4), post(-7, -6, 1.2), post(8, -6, 1.1)),
    from: [0, 14], stones: 3,
    homes: [{ kind: 'elder', x: 0, z: 0, act: 'sleep' }],
  },
};

/** One try of one player: until everybody has fallen to pieces, or the player has gone cold. */
function tryOut(name, who, seed, { seconds = 150 } = {}) {
  const { homes, called, ...plan } = FIGHTS[name];
  const play = scene(homes, { ...plan, seed });
  if (called) play.folk.rouse('yard');
  const bot = createBot(who, random(1000 + seed));
  const out = { lost: 0, most: 0, soonest: 9, seconds: 0 };
  let last = -9;
  play.run(seconds, () => {
    const { yaw, input, hands } = bot.step(play.folk.fight, play.player, DT);
    return { ...input, ...hands, yaw };
  }, (now) => {
    out.lost = Math.max(out.lost, HEALTH.most - play.me.hp);
    out.most = Math.max(out.most, play.folk.all.filter((f) => f.act === 'up' || f.act === 'strike').length);
    const e = play.all.at(-1);
    if (e?.now === now - DT && (e.what === 'hurt' || e.what === 'stopped')) {
      out.soonest = Math.min(out.soonest, now - last);
      last = now;
    }
    out.seconds = now;
    out.fell = play.me.hp <= 0;
    out.won = play.folk.all.every((f) => f.act === 'heap');
    return !out.fell && !out.won;
  });
  return out;
}

const TRIES = 30;
const tries = (name, who, more) => Array.from({ length: TRIES }, (_, i) => tryOut(name, who, i + 1, more));
const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length;

describe('people of all sorts', () => {
  it('the same player in the same fight gets the same end', () => {
    assert.deepEqual(tryOut('hall', 'average', 5), tryOut('hall', 'average', 5));
  });

  for (const [name, least, most, falls] of [['practice', 0, 15, 0], ['bridge', 12, 45, 0.1], ['hall', 12, 45, 0.1], ['court', 12, 55, 0.15], ['pool', 30, 80, 0.2], ['pass', 15, 75, 0.2]]) {
    it(`an average player wins at the ${name}, but not for nothing`, (t) => {
      const all = tries(name, 'average');
      const lost = mean(all.map((o) => o.lost));
      t.diagnostic(`lost ${lost.toFixed(0)} of 100, fell ${all.filter((o) => o.fell).length} of ${TRIES}, ${mean(all.map((o) => o.seconds)).toFixed(0)} s`);
      assert.ok(all.every((o) => o.won || o.fell), 'nobody goes on for ever');
      assert.ok(lost >= least && lost <= most, `loses ${lost.toFixed(0)}`);
      assert.ok(all.filter((o) => o.fell).length <= falls * TRIES, `falls ${all.filter((o) => o.fell).length} times`);
      assert.ok(all.every((o) => o.most <= 2), 'never more than two raise their arms');
      assert.ok(all.every((o) => o.soonest > 0.29), `two blows only ${Math.min(...all.map((o) => o.soonest))} s apart`);
    });
  }

  it('a good player beats the deep-cold elder reliably, and an average one beats it most tries', (t) => {
    const good = tries('deep', 'good', { seconds: 200 });
    const avg = tries('deep', 'average', { seconds: 200 });
    t.diagnostic(`good: lost ${mean(good.map((o) => o.lost)).toFixed(0)}, fell ${good.filter((o) => o.fell).length} of ${TRIES}`);
    t.diagnostic(`average: lost ${mean(avg.map((o) => o.lost)).toFixed(0)}, fell ${avg.filter((o) => o.fell).length} of ${TRIES}`);
    assert.ok(good.filter((o) => o.fell).length <= 0.15 * TRIES, `good falls ${good.filter((o) => o.fell).length} times`);
    assert.ok(avg.filter((o) => o.fell).length <= 0.4 * TRIES, `average falls ${avg.filter((o) => o.fell).length} times`);
    assert.ok(avg.filter((o) => o.won).length > 0.5 * TRIES, 'average wins a majority');
  });

  it('a clumsy one gets through as well, sometimes at the second try', (t) => {
    for (const name of ['practice', 'bridge', 'hall', 'court']) {
      const all = tries(name, 'clumsy');
      const falls = all.filter((o) => o.fell).length;
      t.diagnostic(`${name}: lost ${mean(all.map((o) => o.lost)).toFixed(0)}, fell ${falls} of ${TRIES}`);
      assert.ok(falls <= 0.4 * TRIES, `${name}: falls ${falls} times`);
    }
  });
});
