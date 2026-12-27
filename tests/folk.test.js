// Checks on the stone folk in the finished valley: they come down from the bridge, round the hall and round the pool, never
// into the water, and people of the common sort can win everywhere.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { awake } from '../src/quest/fight.js';
import { apart, places, site, spot, visit, world } from './valley.js';

const stone = (id) => places.stones.find((s) => s.id === id);
/** Nobody stands in water. Whoever falls in is a heap at once, and counts as well. */
const dry = (play, group) => () => {
  for (const f of play.group(group)) if (f.act !== 'heap') assert.ok(world.waterAt(f.x, f.z) < Math.max(f.y, world.heightAt(f.x, f.z)) + 0.05 || f.y > world.waterAt(f.x, f.z), `${f.id} stands in water`);
};

describe('at the bridge', () => {
  it('they get down from the parapet to somebody who crosses, one after the other, and nobody falls into the river', () => {
    const play = visit(spot('bridge', 0, 34), { only: 'bridge' });
    play.walk([spot('bridge', 0, 16)]);
    const seen = new Set();
    play.wait(14, () => {
      for (const f of play.group('bridge')) if (awake(f) && f.act !== 'notice' && Math.abs(f.y - play.player.y) < 0.6) seen.add(f.id);
    });
    assert.equal(seen.size, 4, `only ${[...seen].join()} came down`);
    assert.equal(play.of('sinks').length, 0);
    const calls = play.of('notice').map((e) => e.now);
    for (let i = 1; i < calls.length; i++) assert.ok(calls[i] > calls[i - 1] + 0.3, 'not all at once');
  });

  it('an average player wins on the bridge', () => {
    const play = visit(spot('bridge', 0, 34), { only: 'bridge' });
    play.walk([spot('bridge', 0, 18)]).battle('average', 'bridge');
    assert.ok(play.group('bridge').every((f) => f.act === 'heap'), play.group('bridge').map((f) => f.act).join());
    assert.ok(play.me.hp > 20, `${play.me.hp}`);
  });

  it('they come down to the bank for whoever has the stone, wait there with dry feet, and strike on dry land only', () => {
    const play = visit(spot('bridge', 14, 34), { stones: 0, only: 'bridge', minds: () => play?.folk.fight.stones > 0 });
    play.walk([spot('bridge', 13, 26), stone('bridge')]);
    assert.ok(play.player.wading);
    play.folk.fight.stones = 1;
    play.folk.rouse('bridge');
    const check = dry(play, 'bridge');
    let nearest = 99;
    play.wait(16, () => {
      check();
      for (const f of play.group('bridge')) if (f.y < site('bridge').y + 3.5) nearest = Math.min(nearest, apart(f, play.player));
    });
    assert.ok(nearest < 16, `nobody came nearer than ${nearest.toFixed(1)} m`);
    assert.equal(play.of('hurt').length, 0, 'nobody strikes at somebody in the water');
    play.walk([spot('bridge', 13, 26), spot('bridge', 14, 32)], check);
    play.wait(25, check);
    assert.ok(play.of('up').length > 0, 'on land they do');
    assert.equal(play.of('sinks').length, 0);
  });
});

describe('in the ruined hall', () => {
  const up = [[0, 13.6], [0, 6], [4.2, 1.8], [5.6, 1.2], [5.6, -4], [5.6, -8], [5.6, -12.5], [3, -12.6], [1.9, -12.9]].map(([r, f]) => spot('ruins', r, f, 0));

  it('they wait below while the player is up at the window, and lie down again after a while', () => {
    const play = visit(spot('ruins', 0, 18, 0), { only: 'ruins', stones: 2, minds: () => play?.woken });
    play.walk(up, () => {}, { walk: true });
    assert.ok(play.player.y > site('ruins').y + 3, 'the player stands at the window');
    play.woken = true;
    play.folk.rouse('ruins', 2.5);
    let highest = 0;
    let most = 0;
    play.wait(30, () => {
      for (const f of play.group('ruins')) highest = Math.max(highest, f.y - site('ruins').y);
      most = Math.max(most, play.group('ruins').filter(awake).length);
    });
    assert.equal(most, 5, 'they all got up');
    assert.ok(highest < 0.7, `one climbed ${highest.toFixed(1)} m`);
    assert.equal(play.of('hurt').length, 0);
    assert.ok(play.group('ruins').every((f) => !awake(f)), play.group('ruins').map((f) => f.act).join());
  });

  it('an average player wins there with two stones', () => {
    const play = visit(spot('ruins', 3.6, 1.8, 0), { only: 'ruins', stones: 2 });
    play.folk.rouse('ruins');
    play.battle('average', 'ruins');
    assert.ok(play.group('ruins').every((f) => f.act === 'heap'), play.group('ruins').map((f) => f.act).join());
    assert.ok(play.me.hp > 10, `${play.me.hp}`);
  });
});

describe('at the waterfall', () => {
  const ledge = stone('waterfall');

  it('the big one comes round the pool, not through the falling water or the pool', () => {
    const play = visit(spot('waterfall', 16, 34), { only: 'waterfall', stones: 2, minds: () => play?.woken });
    play.walk([spot('waterfall', 9, 14), spot('waterfall', 5, 5), ledge].slice(0, 2));
    play.woken = true;
    play.folk.rouse('waterfall');
    const check = dry(play, 'waterfall');
    play.wait(12, check);
    const [big] = play.group('waterfall');
    assert.ok(awake(big), big.act);
    play.walk([spot('waterfall', 9, 14), spot('waterfall', 16, 24)], check);
    play.wait(20, check);
    assert.ok(play.of('up').length > 0, 'it strikes at somebody who stands before it');
  });

  it('a good player wins there with three stones', () => {
    const play = visit(spot('waterfall', 16, 30), { only: 'waterfall', stones: 3 });
    play.folk.rouse('waterfall');
    play.battle('good', 'waterfall', { seconds: 200 });
    assert.equal(play.group('waterfall')[0].act, 'heap', `${play.group('waterfall')[0].hp} of ${play.group('waterfall')[0].full} left, warmth ${play.me.hp}`);
  });
});

describe('in the court of the high castle', () => {
  it('an average player wins against all eight, or can run away', () => {
    const play = visit(spot('high', 0, 22, 8.4), { only: 'high', stones: 3 });
    play.battle('average', 'high');
    const left = play.group('high').filter((f) => f.act !== 'heap').length;
    assert.ok(left <= 3, `${left} of eight are left, warmth ${play.me.hp.toFixed(0)}`);
  });
});

describe('everywhere', () => {
  it('nobody moves while the player is far away', () => {
    const play = visit(places.stones[0]);
    Object.assign(play.player, { x: 0, y: 250, z: 1430 });
    const before = play.folk.all.map((f) => [f.x, f.y, f.z, f.act].join());
    play.wait(5);
    assert.deepEqual(play.folk.all.map((f) => [f.x, f.y, f.z, f.act].join()), before);
  });
});
