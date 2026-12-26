// Checks on deer, goats, foxes and rabbits: they keep to open ground, run from the player, and settle down again.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { isOpen } from '../src/animals/ground.js';
import { createHerd, HABITS, onTheWay } from '../src/animals/herd.js';
import { MOVE } from '../src/config.js';
import { HERDS } from '../src/layout.js';
import { createWorld } from '../src/world/index.js';

const world = await createWorld();

const KINDS = Object.keys(HABITS);
const nobody = () => ({ x: 1e5, z: 1e5, speed: 0 });
const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const nearest = (herd, player) => Math.min(...herd.animals.filter((a) => a.gone < 1).map((a) => between(a, player)));
const nameOf = ({ kind, x, z }) => `${kind} at ${x}, ${z}`;

/** Let a herd live for some seconds. `watch` is called after every step and may move the player. */
function live(herd, seconds, player, watch = () => {}, step = 1 / 20) {
  for (let t = 0; t < seconds; t += step) {
    herd.step(step, player);
    watch(step);
  }
}

/** Walks a player straight at the nearest animal that can be seen. */
function chase(herd, player, speed) {
  return (step) => {
    const seen = herd.animals.filter((a) => a.gone < 1);
    const goal = seen.length ? seen.reduce((best, a) => (between(a, player) < between(best, player) ? a : best)) : herd.middle;
    const far = between(goal, player);
    player.speed = speed;
    if (far < 0.5) return;
    player.x += ((goal.x - player.x) / far) * speed * step;
    player.z += ((goal.z - player.z) / far) * speed * step;
  };
}

/** Every animal is where animals of its kind may be, on the ground, with all its numbers whole. */
function checkPlaces(herd, name, habits = onTheWay(HABITS[herd.kind])) {
  for (const a of herd.animals) {
    assert.ok(isOpen(world, habits, a.x, a.z), `${name}: one is where it cannot be, at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`);
    assert.equal(a.y, world.heightAt(a.x, a.z), `${name}: one is not on the ground`);
    for (const [key, value] of Object.entries(a)) assert.ok(typeof value !== 'number' || !Number.isNaN(value), `${name}: ${key} is broken`);
  }
}

describe('every herd', () => {
  it('starts on open ground, with room between its animals', () => {
    HERDS.forEach((place, i) => {
      const herd = createHerd(world, place, 100 + i);
      const name = nameOf(place);
      assert.equal(herd.animals.length, place.count);
      assert.ok(isOpen(world, HABITS[place.kind], place.x, place.z), `${name}: the middle of its home is not open`);
      checkPlaces(herd, name, HABITS[place.kind]);
      herd.animals.forEach((a, k) => herd.animals.slice(k + 1).forEach((b) => assert.ok(between(a, b) > 0.4 * HABITS[place.kind].room, `${name}: two stand in one place`)));
    });
  });

  it('grazes quietly around its home while nobody is near', () => {
    HERDS.forEach((place, i) => {
      const { walk, home, room } = HABITS[place.kind];
      const herd = createHerd(world, place, 100 + i);
      const most = 1.8 * (place.home ?? home) + 1.3 * room * Math.sqrt(place.count + 4);
      const name = nameOf(place);
      let ticks = 0;
      live(herd, 100, nobody(), () => {
        for (const a of herd.animals) {
          assert.ok(a.speed <= 1.01 * walk, `${name}: hurries at ${a.speed.toFixed(1)} m/s`);
          assert.ok(between(a, place) < most, `${name}: strays ${between(a, place).toFixed(0)} m from home`);
        }
        if (ticks++ % 10 === 0) checkPlaces(herd, name);
      }, 1 / 10);
    });
  });

  it('runs from a player who comes running, over open ground only, and is never caught', () => {
    HERDS.forEach((place, i) => {
      const herd = createHerd(world, place, 100 + i);
      const player = { x: place.x + 70, z: place.z, speed: MOVE.run };
      const name = nameOf(place);
      const run = chase(herd, player, MOVE.run);
      const ran = new Set();
      let closest = Infinity;
      live(herd, 25, player, (step) => {
        run(step);
        herd.animals.forEach((a, k) => a.doing === 'run' && ran.add(k));
        closest = Math.min(closest, nearest(herd, player));
        checkPlaces(herd, name);
      });
      assert.equal(ran.size, place.count, `${name}: only ${ran.size} of ${place.count} ran`);
      assert.ok(closest > 1.5, `${name}: the player came within ${closest.toFixed(1)} m`);
    });
  });
});

for (const kind of KINDS) {
  const place = HERDS.find((h) => h.kind === kind);

  describe(`a ${kind}`, () => {
    it('lets a player who creeps up come much closer than one who runs', () => {
      const fright = (speed) => {
        const herd = createHerd(world, place, 7);
        const player = { x: place.x + 90, z: place.z, speed };
        const walk = chase(herd, player, speed);
        let far = 0;
        live(herd, 160 / speed, player, (step) => {
          if (far) return;
          if (herd.animals.some((a) => a.doing === 'run')) far = nearest(herd, player);
          else walk(step);
        });
        assert.ok(far, `nobody minds a player who comes at ${speed} m/s`);
        return far;
      };
      const [slow, fast] = [fright(MOVE.walk), fright(MOVE.run)];
      assert.ok(slow < 0.4 * fast, `takes fright at ${slow.toFixed(1)} m from a slow player and ${fast.toFixed(1)} m from a fast one`);
      assert.ok(slow > 1.5);
    });

    // Rabbits need not: they go to ground.
    if (!HABITS[kind].hides) it('outruns even a player who sprints', () => {
      const herd = createHerd(world, place, 7);
      const player = { x: place.x + 70, z: place.z, speed: MOVE.sprint };
      const run = chase(herd, player, MOVE.sprint);
      let closest = Infinity;
      live(herd, 15, player, (step) => {
        run(step);
        closest = Math.min(closest, nearest(herd, player));
      });
      assert.ok(closest > 0.5 * HABITS[kind].shy, `the player came within ${closest.toFixed(1)} m`);
    });

    it('settles again when the player is gone, and finds the way home', () => {
      const herd = createHerd(world, place, 11);
      const player = { x: place.x + 40, z: place.z, speed: 5 };
      live(herd, 12, player, chase(herd, player, 5));
      Object.assign(player, nobody());
      live(herd, 300, player, () => {}, 1 / 10);
      const { home, room, walk } = HABITS[kind];
      for (const a of herd.animals) {
        assert.ok(a.doing !== 'run' && a.gone === 0 && a.speed <= 1.01 * walk);
        assert.ok(between(a, place) < 2.2 * (place.home ?? home) + 1.3 * room * Math.sqrt(place.count + 4), `one is still ${between(a, place).toFixed(0)} m from home`);
      }
      checkPlaces(herd, kind);
    });

    it('does the same again for the same seed', () => {
      const [a, b, other] = [3, 3, 4].map((seed) => {
        const herd = createHerd(world, place, seed);
        const player = { x: place.x + 30, z: place.z, speed: 5 };
        live(herd, 10, player, chase(herd, player, 5));
        return herd.animals.map(({ x, z, yaw }) => [x, z, yaw]);
      });
      assert.deepEqual(a, b);
      assert.notDeepEqual(a, other);
    });
  });
}

describe('rabbits', () => {
  it('go to ground when they are chased, and come out again once the player has gone', () => {
    const place = HERDS.find((h) => h.kind === 'rabbit');
    const herd = createHerd(world, place, 21);
    const player = { x: place.x + 25, z: place.z, speed: 5 };
    const run = chase(herd, player, 5);
    let hidden = 0;
    live(herd, 30, player, (step) => {
      run(step);
      hidden = Math.max(hidden, herd.animals.filter((a) => a.gone === 1).length);
    });
    assert.equal(hidden, place.count, 'not all of them hide');
    // They stay below while the player waits at their burrows.
    Object.assign(player, { x: place.x, z: place.z, speed: 0 });
    live(herd, 60, player);
    assert.equal(herd.animals.filter((a) => a.gone === 1).length, place.count, 'one came out beside the player');
    Object.assign(player, nobody());
    live(herd, 30, player);
    assert.equal(herd.animals.filter((a) => a.gone === 0).length, place.count, 'one never came out');
  });
});
