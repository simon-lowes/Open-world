// Checks on the ways that people have walked, in small made-up worlds: whoever goes from print to print gets to the player.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createPlayer, stepPlayer, walkStraight } from '../src/player.js';
import { createRoads } from '../src/quest/roads.js';
import { box, keys, makeWorld } from './yard.js';

const DT = 1 / 60;
const flat = makeWorld();
/** A long wall along z = 0 with one way round it, at x = 12. */
const walled = makeWorld(() => 0, { colliders: [box(-9, 0, 20, 0.5, 5)] });
/** North of z = 0 the ground is 1.2 m higher: people get down there, and up only by a ramp at x = 20. */
const terrace = makeWorld((x, z) => (z > 0 ? 0 : x < 18 || x > 22 ? 1.2 : Math.min(1.2, -z * 0.4)));

const at = (x, z, y = 0) => ({ x, y, z });
const walker = (world, x, z) => createPlayer(world, { x, z });
const FOLK = { radius: 0.4, height: 1.1, wade: 0, swims: false };

/** Let the player walk to each of these places. `then` is called after every step. */
function walk(world, player, points, { jump = false, then = () => {} } = {}) {
  for (const goal of points) {
    for (let i = 0; Math.hypot(player.x - goal.x, player.z - goal.z) > 0.4; i++) {
      assert.ok(i < 3000, `the player is stuck at ${player.x.toFixed(1)}, ${player.z.toFixed(1)}`);
      player.yaw = Math.atan2(player.x - goal.x, player.z - goal.z);
      stepPlayer(player, keys({ forward: 1, jump }), DT, world);
      then(player);
    }
  }
}

/** Go from print to print towards the player. Returns where that ends, after checking that each stretch can be walked. */
function along(world, roads, from) {
  let n = from;
  for (let i = 0; i < 2000; i++) {
    const on = roads.next(n);
    if (on === n) return roads.prints[n];
    assert.ok(roads.toGo(on) < roads.toGo(n), 'each print is nearer to the player');
    const [a, b] = [roads.prints[n], roads.prints[on]];
    const y = walkStraight(world, FOLK, a, b);
    assert.ok(Math.abs(y - b.y) < 0.5, `nobody can walk from ${a.x.toFixed(1)}, ${a.y.toFixed(1)}, ${a.z.toFixed(1)} to ${b.x.toFixed(1)}, ${b.y.toFixed(1)}, ${b.z.toFixed(1)}`);
    n = on;
  }
  throw new Error('the prints lead in a circle');
}

const nearest = (roads, { x, z }) => roads.prints.reduce((best, p, n) => (Math.hypot(p.x - x, p.z - z) < Math.hypot(roads.prints[best].x - x, roads.prints[best].z - z) ? n : best), 0);
const isAt = (p, goal, slack = 2) => assert.ok(Math.hypot(p.x - goal.x, p.z - goal.z) < slack, `ends at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}, not at ${goal.x.toFixed(1)}, ${goal.z.toFixed(1)}`);

describe('a road laid beforehand', () => {
  const round = [{ start: at(0, 6), points: [at(13, 6), at(13, -6), at(0, -6)] }];

  it('leads round a wall to the player', () => {
    const roads = createRoads(walled, round);
    assert.ok(roads.fixed > 50 && roads.prints.length === roads.fixed, `${roads.fixed} prints`);
    const player = walker(walled, 0, -6);
    roads.count(player);
    isAt(along(walled, roads, nearest(roads, at(0, 6))), player);
  });

  it('can be walked both ways', () => {
    const roads = createRoads(walled, round);
    const player = walker(walled, 0, 6);
    roads.count(player);
    isAt(along(walled, roads, nearest(roads, at(0, -6))), player);
  });

  it('says so when nobody can walk it', () => {
    assert.throws(() => createRoads(walled, [{ start: at(0, 6), points: [at(0, -6)] }]), /nobody can walk to 0\.0, -6\.0/);
  });

  it('is joined to another one that it meets', () => {
    const roads = createRoads(flat, [{ start: at(0, 0), points: [at(12, 0)] }, { start: at(6, 9), points: [at(6, 0.6)] }]);
    const player = walker(flat, 0, 0);
    roads.count(player);
    isAt(along(flat, roads, nearest(roads, at(6, 9))), player);
  });

  it('is not joined through a wall', () => {
    const shut = makeWorld(() => 0, { colliders: [box(0, 0, 40, 0.2, 5)] });
    const roads = createRoads(shut, [{ start: at(-6, 0.8), points: [at(6, 0.8)] }, { start: at(-6, -0.8), points: [at(6, -0.8)] }]);
    const player = walker(shut, 0, -0.8);
    roads.count(player);
    assert.ok(roads.toGo(nearest(roads, at(-6, 0.8))) > 1e5, 'the other side of the wall leads nowhere');
    assert.ok(roads.toGo(nearest(roads, at(-6, -0.8))) < 1e5);
  });
});

describe('the prints of the player', () => {
  it('lead round a wall that the player went round', () => {
    const roads = createRoads(walled);
    const player = walker(walled, 0, 6);
    walk(walled, player, [at(13, 6), at(13, -6), at(0, -6)], { then: (p) => roads.tread(p) });
    roads.count(player);
    isAt(along(walled, roads, nearest(roads, at(0, 6))), player);
  });

  it('take the short way where they cross', () => {
    const roads = createRoads(flat);
    const player = walker(flat, 0, 0);
    walk(flat, player, [at(10, 0), at(20, 0), at(20, 12), at(10, 12), at(10, -4)], { then: (p) => roads.tread(p) });
    roads.count(player);
    assert.ok(roads.toGo(nearest(roads, at(4, 0))) < 40, `${roads.toGo(nearest(roads, at(4, 0)))} prints for 10 m`);
  });

  it('lead down where the player jumped down, but not up again', () => {
    const roads = createRoads(terrace, [{ start: at(-4, 6), points: [at(20, 6), at(20, -6), at(-4, -6, 1.2)] }]);
    const player = walker(terrace, 0, -6);
    walk(terrace, player, [at(0, 6)], { then: (p) => roads.tread(p) });
    roads.count(player);
    const top = nearest(roads, at(0, -5));
    isAt(along(terrace, roads, top), player);
    assert.ok(roads.toGo(top) < 40, `${roads.toGo(top)} prints down the step`);
    // and now the player goes up by the ramp, and one down here has to go the same way
    walk(terrace, player, [at(20, 6), at(20, -6), at(0, -6)], { then: (p) => roads.tread(p) });
    roads.count(player);
    isAt(along(terrace, roads, nearest(roads, at(0, 5.5))), player);
  });

  it('go on after a jump', () => {
    const roads = createRoads(flat);
    const player = walker(flat, 0, 0);
    walk(flat, player, [at(0, -5)], { then: (p) => roads.tread(p) });
    walk(flat, player, [at(0, -9)], { jump: true, then: (p) => roads.tread(p) });
    walk(flat, player, [at(0, -14)], { then: (p) => roads.tread(p) });
    roads.count(player);
    isAt(along(flat, roads, nearest(roads, at(0, 0))), player);
  });

  it('are forgotten when there are too many, the oldest first', () => {
    const roads = createRoads(flat);
    const player = walker(flat, 0, 0);
    walk(flat, player, [at(0, -200), at(0, -400), at(0, -600), at(0, -800), at(0, -900)], { then: (p) => roads.tread(p) });
    assert.ok(roads.prints.length <= 700, `${roads.prints.length} prints are kept`);
    roads.count(player);
    const oldest = roads.prints.reduce((best, p, n) => (p.z > roads.prints[best].z ? n : best), 0);
    assert.ok(roads.prints[oldest].z < -500, 'the first prints are gone');
    isAt(along(flat, roads, oldest), player);
  });

  it('start anew when the player is put somewhere else', () => {
    const roads = createRoads(flat, [{ start: at(-3, 0), points: [at(-3, 9)] }]);
    const player = walker(flat, 0, 0);
    walk(flat, player, [at(0, -20)], { then: (p) => roads.tread(p) });
    Object.assign(player, { x: 300, z: 300 });
    roads.tread(player);
    assert.equal(roads.prints.length, roads.fixed + 1, 'only the laid road and the new print');
    roads.count(player);
    assert.ok(roads.toGo(0) > 1e5, 'nothing leads there from the old place');
  });
});

describe('where the player has gone and left no prints', () => {
  it('the nearest print that leads there is the way', () => {
    const roads = createRoads(walled, [{ start: at(0, 6), points: [at(13, 6), at(13, -6), at(0, -6)] }]);
    roads.count(walker(walled, -4, -8));
    isAt(along(walled, roads, nearest(roads, at(0, 6))), at(0, -6), 3);
  });

  it('a player in the water is waited for on the bank', () => {
    const river = makeWorld((x, z) => (Math.abs(z) < 5 ? -0.8 : 0), { waterAt: (x, z) => (Math.abs(z) < 5 ? -0.1 : -Infinity) });
    const roads = createRoads(river, [{ start: at(-20, 7), points: [at(20, 7)] }]);
    const player = Object.assign(walker(river, 10, 9), { z: 0, y: -0.8 });
    roads.count(player);
    const end = along(river, roads, nearest(roads, at(-20, 7)));
    assert.ok(Math.abs(end.x - 10) < 1.5, `they stop at x ${end.x.toFixed(1)}, opposite the player`);
  });

  it('a player on a railing is followed to its foot, not to the floor below', () => {
    // Two floors, joined by nothing here: the player stands on a rail of the upper one.
    const world = makeWorld(() => 0, { colliders: [box(0, 0, 10, 10, 4, { y0: 3.6 }), box(4, 0, 0.1, 10, 5, { y0: 4 })] });
    const roads = createRoads(world, [{ start: at(-8, 0, 0), points: [at(3, 0)] }, { start: at(-8, 0, 4), points: [at(3, 0)] }]);
    const player = Object.assign(walker(world, 40, 0), { x: 4, y: 5, z: 0 });
    roads.count(player);
    const upper = roads.prints.findIndex((p) => p.y > 3 && p.x < -7);
    const end = along(world, roads, upper);
    assert.ok(end.y > 3 && end.x > 1.5, `they stop at ${end.x.toFixed(1)}, ${end.y.toFixed(1)}`);
  });
});
