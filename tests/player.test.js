// Checks on walking, in small made-up worlds, at 30, 60 and 144 frames a second.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CAMERA, MOVE } from '../src/config.js';
import { createBody, createPlayer, stepBody, stepPlayer, walkStraight } from '../src/player.js';

const RATES = [30, 60, 144];
const NORTH = 0;
const SOUTH = Math.PI;

const makeWorld = (heightAt, { waterAt = () => -Infinity, inside = () => true, colliders = [] } = {}) =>
  ({ heightAt, waterAt, inside, collidersNear: () => colliders });
const box = (x, z, hx, hz, y1, { y0 = -1, turn = 0 } = {}) =>
  ({ kind: 'box', x, z, hx, hz, cos: Math.cos(turn), sin: Math.sin(turn), y0, y1 });
const cylinder = (x, z, r, y1, y0 = -1) => ({ kind: 'cyl', x, z, r, y0, y1 });
const keys = (pressed = {}) => ({ forward: 0, right: 0, sprint: false, walk: false, jump: false, ...pressed });

const flat = makeWorld(() => 0);
/** Level ground that rises to the north from z = 0. */
const ramp = (degrees) => makeWorld((x, z) => Math.max(0, -z) * Math.tan((degrees * Math.PI) / 180));
/** A plateau 20 m up, north of a line that is a little askew. */
const cliff = makeWorld((x, z) => (z + 0.3 * x < 0 ? 20 : 0));
/** A round pond with banks of 25 degrees. The player can stand in it up to about 2.5 m from the shore. */
const pond = makeWorld((x, z) => Math.max(-4, Math.min(0, (Math.hypot(x, z) - 20) * 0.466)), {
  waterAt: (x, z) => (Math.hypot(x, z) < 22 ? -0.1 : -Infinity),
});

/** Let time pass. `input` is what is pressed, or a function of the time and the player. `watch` sees every frame. */
function play(world, player, input, seconds, rate, watch = () => {}) {
  for (let i = 0; i < Math.round(seconds * rate); i++) {
    stepPlayer(player, typeof input === 'function' ? input(i / rate, player) : input, 1 / rate, world);
    watch(player, (i + 1) / rate);
  }
  return player;
}

/** One test for each frame rate. */
function each(name, check) {
  for (const rate of RATES) it(`${name} (${rate} fps)`, () => check(rate));
}

const near = (value, wanted, slack, what) =>
  assert.ok(Math.abs(value - wanted) <= slack, `${what}: ${value.toFixed(3)} is not within ${slack} of ${wanted}`);

/** Small seeded generator. */
function random(seed) {
  return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
}

describe('on level ground', () => {
  each('walks, runs and sprints at the set speeds', (rate) => {
    for (const [pressed, speed] of [[{ walk: true }, MOVE.walk], [{}, MOVE.run], [{ sprint: true }, MOVE.sprint]]) {
      const p = play(flat, createPlayer(flat, { x: 0, z: 0 }), keys({ forward: 1, ...pressed }), 2, rate);
      near(p.speed, speed, 0.01, 'speed');
    }
  });

  each('is no faster diagonally', (rate) => {
    const p = play(flat, createPlayer(flat, { x: 0, z: 0 }), keys({ forward: 1, right: 1 }), 2, rate);
    near(p.speed, MOVE.run, 0.01, 'speed');
  });

  each('goes where the player looks', (rate) => {
    const go = (yaw, pressed) => play(flat, createPlayer(flat, { x: 0, z: 0, yaw }), keys(pressed), 1, rate);
    const ahead = go(NORTH, { forward: 1 });
    assert.ok(ahead.z < -4 && Math.abs(ahead.x) < 1e-9, 'forward is north');
    const right = go(NORTH, { right: 1 });
    assert.ok(right.x > 4 && Math.abs(right.z) < 1e-9, 'right is east');
    const west = go(Math.PI / 2, { forward: 1 });
    assert.ok(west.x < -4 && Math.abs(west.z) < 1e-9, 'a quarter turn left is west');
  });

  each('starts and stops quickly, but not at once', (rate) => {
    const p = createPlayer(flat, { x: 0, z: 0 });
    play(flat, p, keys({ forward: 1 }), 1 / 30, rate);
    assert.ok(p.speed > 0.5 && p.speed < 0.5 * MOVE.run, `${p.speed} after the first moment`);
    play(flat, p, keys({ forward: 1 }), 0.4, rate);
    assert.ok(p.speed > 0.95 * MOVE.run, `${p.speed} after 0.4 s`);
    const from = p.z;
    play(flat, p, keys(), 1, rate);
    assert.equal(p.speed, 0);
    assert.ok(from - p.z > 0.1 && from - p.z < 0.7, `stops in ${from - p.z} m`);
  });

  it('ends up in the same place at every frame rate', () => {
    const script = (t) => keys({ forward: 1, right: t > 1.2 ? 1 : 0, sprint: t > 2, jump: t > 0.6 && t < 0.7 });
    const ends = [10, ...RATES].map((rate) => play(ramp(20), createPlayer(ramp(20), { x: 0, z: 6 }), script, 4, rate));
    for (const p of ends) near(Math.hypot(p.x - ends[2].x, p.z - ends[2].z), 0, 0.35, 'distance between the ends');
  });
});

describe('jumping', () => {
  each('reaches the same height', (rate) => {
    let top = 0;
    play(flat, createPlayer(flat, { x: 0, z: 0 }), (t) => keys({ jump: t < 0.05 }), 2, rate, (p) => (top = Math.max(top, p.y)));
    near(top, MOVE.jump ** 2 / (2 * MOVE.gravity), 0.01, 'height of a jump');
  });

  each('leaves some control in the air', (rate) => {
    const p = createPlayer(flat, { x: 0, z: 0 });
    play(flat, p, (t) => keys({ jump: t < 0.05, forward: t > 0.05 ? 1 : 0 }), 0.5, rate);
    assert.ok(!p.grounded && p.speed > 1.5 && p.speed < 0.9 * MOVE.run, `${p.speed} in the air`);
  });

  each('dips the eyes a little on landing, and settles', (rate) => {
    let lowest = Infinity;
    const p = createPlayer(flat, { x: 0, z: 0 });
    play(flat, p, (t) => keys({ jump: t < 0.05 }), 2, rate, () => (lowest = Math.min(lowest, p.eye)));
    assert.ok(lowest < CAMERA.eye - 0.05 && lowest > CAMERA.eye - 0.2, `eyes down to ${lowest}`);
    near(p.eye, CAMERA.eye, 0.001, 'eyes afterwards');
  });

  each('stops at a ceiling', (rate) => {
    const world = makeWorld(() => 0, { colliders: [box(0, 0, 3, 3, 2.5, { y0: 2.1 })] });
    let top = 0;
    const p = play(world, createPlayer(world, { x: 0, z: 0 }), keys({ jump: true }), 2, rate, (q) => (top = Math.max(top, q.y)));
    near(top + MOVE.height, 2.1, 0.01, 'top of the head');
    assert.ok(Math.abs(p.x) < 1e-9 && Math.abs(p.z) < 1e-9, 'stays in place');
  });
});

describe('on slopes', () => {
  each('climbs 30 degrees, slower than on the level', (rate) => {
    const p = play(ramp(30), createPlayer(ramp(30), { x: 0, z: 2 }), keys({ forward: 1 }), 5, rate);
    assert.ok(p.y > 7, `climbed ${p.y} m`);
    assert.ok(p.speed > 0.5 * MOVE.run && p.speed < 0.85 * MOVE.run, `${p.speed} uphill`);
  });

  each('comes down 30 degrees without hopping or speeding up', (rate) => {
    const world = ramp(30);
    play(world, createPlayer(world, { x: 0, z: -40, yaw: SOUTH }), keys({ forward: 1, sprint: true }), 4, rate, (p) => {
      assert.ok(p.grounded, 'left the ground');
      assert.equal(p.y, world.heightAt(p.x, p.z));
      assert.ok(p.speed <= MOVE.sprint, `${p.speed} downhill`);
    });
  });

  each('stands still on 30 degrees', (rate) => {
    const p = play(ramp(30), createPlayer(ramp(30), { x: 0, z: -10 }), keys(), 3, rate);
    assert.equal(p.z, -10);
    assert.ok(p.grounded);
  });

  each('cannot climb 60 degrees straight, diagonally or by jumping', (rate) => {
    const world = ramp(60);
    const ways = {
      straight: () => keys({ forward: 1, sprint: true }),
      diagonal: () => keys({ forward: 1, right: 1 }),
      jumping: (t) => keys({ forward: 1, right: Math.sin(2 * t), sprint: true, jump: Math.floor(t * 15) % 2 === 0 }),
    };
    for (const [way, input] of Object.entries(ways)) {
      let stood = 0;
      play(world, createPlayer(world, { x: 0, z: 3 }), input, 20, rate, (p) => {
        if (p.grounded) stood = Math.max(stood, p.y);
      });
      assert.ok(stood < 0.6, `${way}: stood ${stood} m up`);
    }
  });

  each('slides down 60 degrees to the foot of the slope', (rate) => {
    const world = ramp(60);
    const p = Object.assign(createPlayer(world, { x: 0, z: 3 }), { z: -8, y: world.heightAt(0, -8), grounded: false });
    play(world, p, keys({ forward: 1 }), 0.5, rate);
    assert.ok(p.sliding && !p.grounded, 'slides');
    play(world, p, keys({ forward: 1 }), 6, rate);
    assert.ok(p.grounded && p.y < 0.6, `came to rest at ${p.y} m`);
  });

  each('is not stopped by a small steep bump', (rate) => {
    const world = makeWorld((x, z) => Math.min(0.4, Math.max(0, -5 - z) * 2)); // 63 degrees, but only 0.4 m high
    const p = play(world, createPlayer(world, { x: 0, z: 0 }), keys({ forward: 1 }), 3, rate);
    assert.ok(p.z < -10, `got to ${p.z}`);
  });
});

describe('at a cliff', () => {
  const past = (p) => -(p.z + 0.3 * p.x) / Math.hypot(1, 0.3); // metres beyond the edge

  each('keeps its distance from the foot and slides along it', (rate) => {
    for (const yaw of [0.3, 1, -0.5]) {
      const p = createPlayer(cliff, { x: 0, z: 6, yaw });
      play(cliff, p, keys({ forward: 1, sprint: true, jump: true }), 5, rate, () => {
        assert.ok(p.y < 1 && past(p) < -0.3, `reached ${past(p)} m at a height of ${p.y} m`);
      });
      if (yaw === 1) assert.ok(p.x < -15, `slid only to ${p.x}`);
    }
  });

  each('lets the player stand at the edge, and fall', (rate) => {
    const p = createPlayer(cliff, { x: 0, z: -3, yaw: SOUTH });
    play(cliff, p, () => keys({ forward: past(p) > 0.3 ? 1 : 0, walk: true }), 4, rate);
    assert.ok(p.grounded && p.y === 20, `at ${p.y} m`);
    play(cliff, p, keys({ forward: 1 }), 1, rate);
    assert.ok(!p.grounded && p.y < 20, 'falls');
    play(cliff, p, keys(), 3, rate);
    assert.ok(p.grounded && p.y === 0, `landed at ${p.y} m`);
  });
});

describe('at walls', () => {
  const thinWall = makeWorld(() => 0, { colliders: [box(0, -6, 12, 0.05, 4, { turn: 0.3 })] });
  const wallGap = (p) => Math.abs(-(p.x * Math.sin(0.3)) + (p.z + 6) * Math.cos(0.3)) - 0.05;

  for (const rate of [10, ...RATES]) {
    it(`stops a sprint at a thin wall (${rate} fps)`, () => {
      for (const yaw of [-0.3, 0, 0.4]) {
        const p = createPlayer(thinWall, { x: 0, z: 2, yaw });
        play(thinWall, p, keys({ forward: 1, sprint: true }), 1.5, rate, () => {
          assert.ok(wallGap(p) > MOVE.radius - 0.002, `${wallGap(p)} m from the wall`);
          assert.ok(p.z > -6 + p.x * Math.tan(0.3), 'went through the wall');
        });
      }
    });
  }

  each('slides along a wall', (rate) => {
    const p = play(thinWall, createPlayer(thinWall, { x: 4, z: -2, yaw: 0.8 }), keys({ forward: 1 }), 2, rate);
    near(wallGap(p), MOVE.radius, 0.002, 'distance from the wall');
    assert.ok(p.speed > 2, `${p.speed} along the wall`);
    near(p.clearance, 0, 0.002, 'clearance');
  });

  each('comes to rest in a corner', (rate) => {
    const world = makeWorld(() => 0, { colliders: [box(0, -5, 8, 0.5, 4, { turn: 0.2 }), box(5, 0, 0.5, 8, 4, { turn: 0.2 })] });
    const p = play(world, createPlayer(world, { x: 0, z: 0, yaw: -0.9 }), keys({ forward: 1, sprint: true }), 4, rate);
    const { x, z } = p;
    play(world, p, keys({ forward: 1, sprint: true }), 1, rate, () => near(Math.hypot(p.x - x, p.z - z), 0, 0.005, 'shaking'));
  });

  each('walks round a tree', (rate) => {
    const world = makeWorld(() => 0, { colliders: [cylinder(0.1, -5, 0.4, 12)] });
    const p = createPlayer(world, { x: 0, z: 0 });
    play(world, p, keys({ forward: 1 }), 4, rate, () => assert.ok(Math.hypot(p.x - 0.1, p.z + 5) > 0.4 + MOVE.radius - 0.002, 'inside the tree'));
    assert.ok(p.z < -12, `got to ${p.z}`);
  });

  each('walks up and down stairs', (rate) => {
    const stairs = Array.from({ length: 10 }, (_, i) => box(0, -2.15 - 0.3 * i, 2, 0.15, 0.25 * (i + 1)));
    const world = makeWorld(() => 0, { colliders: [...stairs, box(0, -8, 2, 3, 2.5)] });
    const p = createPlayer(world, { x: 0, z: 0 });
    play(world, p, () => keys({ forward: p.z > -7 ? 1 : 0 }), 3, rate, () => assert.ok(p.grounded, 'left the stairs'));
    assert.equal(p.y, 2.5);
    p.yaw = SOUTH;
    play(world, p, keys({ forward: 1 }), 3, rate, () => assert.ok(p.grounded, 'left the stairs'));
    assert.equal(p.y, 0);
  });

  each('stops where rising ground meets a low roof', (rate) => {
    const world = makeWorld(ramp(20).heightAt, { colliders: [box(0, -5, 6, 7, 4, { y0: 3 })] });
    const p = createPlayer(world, { x: 0, z: 6 });
    let last = p.z;
    play(world, p, keys({ forward: 1 }), 4, rate, () => {
      assert.ok(Math.abs(p.z - last) < MOVE.run / rate + 0.01, 'thrown out');
      last = p.z;
    });
    near(p.y + MOVE.height, 3, 0.05, 'top of the head');
    play(world, p, keys({ forward: -1 }), 1, rate);
    assert.ok(p.y < 0.5, 'can turn back');
  });

  each('is stopped by a block, but can jump onto it and stand there', (rate) => {
    const world = makeWorld(() => 0, { colliders: [box(0, -4, 2, 2, 1)] });
    const p = play(world, createPlayer(world, { x: 0, z: 0 }), keys({ forward: 1 }), 2, rate);
    near(p.z, -2 + MOVE.radius, 0.002, 'in front of the block');
    play(world, p, keys({ forward: 1, jump: true }), 0.6, rate);
    play(world, p, keys(), 1, rate);
    assert.ok(p.grounded && p.y === 1, `at ${p.y} m`);
  });
});

describe('in water', () => {
  each('is slower, and is held back softly before it gets too deep', (rate) => {
    const p = createPlayer(pond, { x: 0, z: 24 });
    let last = 0;
    play(pond, p, keys({ forward: 1 }), 4, rate, () => {
      const depth = -0.1 - p.y;
      assert.ok(depth <= MOVE.wade, `${depth} m deep`);
      assert.ok(depth < 0.3 || last - p.speed < 15 / rate, `lost ${last - p.speed} m/s at once`);
      last = p.speed;
    });
    assert.ok(p.wading && p.grounded && p.speed < 0.05, 'stands in the water');
    assert.ok(-0.1 - p.y > 0.7, `only ${-0.1 - p.y} m deep`);
  });

  each('slides along the shore', (rate) => {
    const p = play(pond, createPlayer(pond, { x: 0, z: 24, yaw: 0.7 }), keys({ forward: 1 }), 5, rate, (q) => {
      assert.ok(q.y > -0.1 - MOVE.wade, 'too deep');
    });
    assert.ok(p.x < -8, `slid only to ${p.x}`);
  });

  each('brings someone who falls into deep water to the shore', (rate) => {
    const p = Object.assign(createPlayer(pond, { x: 0, z: 30 }), { x: 1, z: -2, y: 25, grounded: false });
    let deepest = 0;
    play(pond, p, keys(), 8, rate, () => (deepest = Math.min(deepest, p.y + p.eye)));
    assert.ok(deepest > -0.1, 'the eyes went under water');
    assert.ok(p.grounded && -0.1 - p.y < MOVE.wade, 'stands');
    const { x, z } = p;
    play(pond, p, (t) => keys({ forward: t < 1 ? 1 : 0 }), 1.5, rate);
    assert.ok(Math.hypot(p.x - x, p.z - z) > 0.5, 'can walk on');
  });

  each('climbs out onto a rock, even if a low shore lies far behind it', (rate) => {
    // A rock with steep sides in a wide lake, and a wall along a part of its edge.
    const rock = (x, z) => 6 - 3 * Math.max(0, Math.hypot(x, z) - 12);
    const shore = (x, z) => (Math.hypot(x, z) - 90) * 0.466;
    const heightAt = (x, z) => Math.max(-6, Math.min(6, Math.max(rock(x, z), shore(x, z))));
    const world = makeWorld(heightAt, { waterAt: () => -0.1, colliders: [box(0, 11, 6, 0.5, 12)] });
    for (const [x, z, yaw] of [[17, 0, 0], [0, 17.5, 1], [-14, -11, 4]]) {
      const p = Object.assign(createPlayer(world, { x: 0, z: 0 }), { x, z, y: 5, yaw, vx: 3, grounded: false });
      let last = p.y;
      play(world, p, keys(), 9, rate, () => {
        assert.ok(p.y - last < 0.6, `lifted ${p.y - last} m at once`);
        last = p.y;
      });
      assert.ok(p.grounded && p.y === 6 && p.speed === 0, `at ${p.x}, ${p.y}, ${p.z}`);
      assert.ok(Math.hypot(p.x, p.z) > 9, 'went through the wall');
    }
  });

  each('climbs out of a pool with upright sides', (rate) => {
    const world = makeWorld((x, z) => (Math.abs(x) < 5 && Math.abs(z) < 5 ? -3 : 1.5), { waterAt: (x, z) => (Math.abs(x) < 5 && Math.abs(z) < 5 ? 0 : -Infinity) });
    const p = Object.assign(createPlayer(world, { x: 0, z: 9 }), { x: 1, z: 2, y: 4, grounded: false });
    play(world, p, keys(), 6, rate);
    assert.ok(p.grounded && p.y === 1.5, `at ${p.x}, ${p.y}, ${p.z}`);
  });

  each('does not strand anyone on a shoal with deep water around it', (rate) => {
    const shoal = (x, z) => -0.7 - 0.5 * Math.max(0, Math.hypot(x, z) - 3);
    const world = { ...pond, heightAt: (x, z) => Math.max(pond.heightAt(x, z), shoal(x, z)) };
    const p = Object.assign(createPlayer(world, { x: 0, z: 30 }), { x: 5, z: 0, y: 3, grounded: false });
    play(world, p, keys(), 8, rate);
    assert.ok(Math.hypot(p.x, p.z) > 16, `brought to ${p.x}, ${p.z}`);
    Object.assign(p, { x: 0, z: 0, y: -0.7 });
    play(world, p, keys({ forward: 1, jump: true }), 10, rate);
    assert.ok(Math.hypot(p.x, p.z) > 16, `got no further than ${p.x}, ${p.z}`);
  });

  each('is not deep under a bridge', (rate) => {
    const world = { ...pond, collidersNear: () => [box(0, 0, 1.5, 30, 0.3, { y0: 0 })] };
    const p = createPlayer(world, { x: 0, z: 33 });
    play(world, p, keys({ forward: 1 }), 12, rate, () => assert.equal(p.swimTime, 0));
    assert.ok(p.z < -20, `got to ${p.z}`);
  });
});

describe('at the edge of the map', () => {
  each('never leaves, and slides along it', (rate) => {
    const inside = (x, z) => Math.hypot(x, z) < 25 && x < 15;
    const world = makeWorld(() => 0, { inside });
    const next = random(5);
    for (let turn = 0; turn < 12; turn++) {
      const p = createPlayer(world, { x: 0, z: 0, yaw: turn * 0.55 });
      const pressed = keys({ forward: 1, right: next() - 0.5, sprint: true, jump: next() < 0.5 });
      play(world, p, pressed, 5, rate, () => assert.ok(inside(p.x, p.z), `outside at ${p.x}, ${p.z}`));
    }
    const p = play(world, createPlayer(world, { x: 0, z: 0, yaw: -Math.PI / 4 }), keys({ forward: 1 }), 5, rate);
    assert.ok(p.x > 14 && p.z < -15, `slid to ${p.x}, ${p.z}`);
  });

  each('holds where the edge is close on both sides', (rate) => {
    const inside = (x, z) => Math.abs(x) < 0.15 && z > -8;
    const world = makeWorld(() => 0, { inside });
    const p = createPlayer(world, { x: 0, z: 0, yaw: 0.2 });
    const zigzag = (t) => keys({ forward: 1, right: Math.sin(5 * t), sprint: true });
    play(world, p, zigzag, 5, rate, () => assert.ok(inside(p.x, p.z), `outside at ${p.x}, ${p.z}`));
  });

  it('puts a player who would start outside, in a wall or in deep water at the nearest place to stand', () => {
    const world = { ...pond, inside: (x) => x < 40, collidersNear: () => [box(30, 0, 2, 2, 5)] };
    for (const [x, z] of [[60, 0], [30.5, 0], [0, 0]]) {
      const p = createPlayer(world, { x, z });
      assert.ok(world.inside(p.x, p.z) && p.y > -MOVE.wade, `stands at ${p.x}, ${p.z}`);
      assert.ok(Math.max(Math.abs(p.x - 30), Math.abs(p.z)) >= 2 + MOVE.radius, 'stands in the wall');
      assert.ok(Math.hypot(p.x - x, p.z - z) < 25, 'far from the wanted place');
    }
  });
});

describe('wandering through a cluttered valley', () => {
  // Land of flat triangles 4 m across, a steep hill, a pool, and 200 things to bump into.
  const next = random(41);
  const corner = (i, j) => {
    const r = Math.hypot(4 * i - 28, 4 * j - 18);
    return Math.sin(i * 12.99 + j * 78.23) * 0.6 + 3 * Math.sin(i / 5) + Math.max(0, 16 - r) * 1.4 - 5 * Math.exp(-((i + 6) ** 2 + (j + 3) ** 2) / 9);
  };
  const heightAt = (x, z) => {
    const i = Math.floor(x / 4);
    const j = Math.floor(z / 4);
    const a = x / 4 - i;
    const b = z / 4 - j;
    const [p, q] = [corner(i + 1, j), corner(i, j + 1)];
    const lower = a + b < 1;
    const r = lower ? corner(i, j) : corner(i + 1, j + 1);
    return lower ? r + (p - r) * a + (q - r) * b : r + (q - r) * (1 - a) + (p - r) * (1 - b);
  };
  const colliders = [];
  while (colliders.length < 200) {
    const [x, z] = [(next() - 0.5) * 100, (next() - 0.5) * 100];
    const y = heightAt(x, z);
    if (Math.hypot(x, z) < 4) continue;
    const lift = next() < 0.2 ? 1 + 2 * next() : -2; // some hang in the air
    const y1 = y + Math.max(lift + 0.3, next() < 0.5 ? 1.5 * next() : 6);
    const things = [cylinder(x, z, 0.2 + next(), y1, y + lift), box(x, z, 0.1 + 3 * next(), 0.1 + 3 * next(), y1, { y0: y + lift, turn: 6 * next() })];
    colliders.push(things[next() < 0.5 ? 0 : 1]);
  }
  const world = makeWorld(heightAt, {
    colliders,
    inside: (x, z) => Math.hypot(x, z) < 50,
    waterAt: (x, z) => (Math.hypot(x + 24, z + 12) < 12 ? heightAt(-24, -12) + 2.5 : -Infinity),
  });
  const gap = (c, p) => {
    const [dx, dz] = [p.x - c.x, p.z - c.z];
    if (c.kind === 'cyl') return Math.hypot(dx, dz) - c.r;
    const [a, b] = [Math.abs(dx * c.cos + dz * c.sin) - c.hx, Math.abs(dz * c.cos - dx * c.sin) - c.hz];
    return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b);
  };

  each('never breaks a rule', (rate) => {
    const luck = random(rate);
    const p = createPlayer(world, { x: 0, z: 0 });
    let pressed;
    let still = 0;
    for (let i = 0; i < 120 * rate; i++) {
      if (i % Math.round(rate / 2) === 0) {
        pressed = keys({ forward: luck() < 0.8 ? 1 : -1, right: Math.round(2 * luck() - 1), jump: luck() < 0.3, sprint: luck() < 0.5 });
        p.yaw += 2.4 * (luck() - 0.5);
      }
      const { x, z, swimTime } = p;
      stepPlayer(p, pressed, 1 / rate, world);
      const at = `at ${p.x.toFixed(2)}, ${p.y.toFixed(2)}, ${p.z.toFixed(2)}`;
      assert.ok(world.inside(p.x, p.z), `outside ${at}`);
      assert.ok(p.swimTime > 0 || p.y >= heightAt(p.x, p.z), `under the ground ${at}`);
      assert.ok(!p.grounded || world.waterAt(p.x, p.z) - p.y <= MOVE.wade, `too deep ${at}`);
      assert.ok(p.eye > 1 && p.eye < 2.2 && p.clearance >= 0, `eyes ${p.eye}, clearance ${p.clearance} ${at}`);
      const moved = Math.hypot(p.x - x, p.z - z);
      if (p.swimTime === 0 && swimTime === 0) assert.ok(moved < MOVE.sprint / rate + 0.1, `jumped ${moved} m sideways ${at}`);
      for (const c of colliders) {
        if (c.y1 > p.y + 0.45 && c.y0 < p.y + MOVE.height - 0.001) assert.ok(gap(c, p) > MOVE.radius - 0.002, `inside something ${at}`);
      }
      still = moved < 0.2 / rate ? still + 1 / rate : 0;
      assert.ok(still < 6, `stuck ${at}`);
    }
  });
});

describe('bodies of another size', () => {
  const small = { radius: 0.25, height: 0.8 };
  const wide = { radius: 1.2, height: 3 };
  /** Let a body walk for a while. */
  const walk = (world, body, input, seconds, rate, watch = () => {}) => {
    for (let i = 0; i < Math.round(seconds * rate); i++) {
      stepBody(body, keys(input), 1 / rate, world);
      watch(body);
    }
    return body;
  };
  /** A wall to the north with a gap in it, `width` metres wide, and under a lintel at this height. */
  const wallWithGap = (width, lintel = 9) => makeWorld(() => 0, {
    colliders: [box(-5 - width / 2, -4, 5, 0.5, 9), box(5 + width / 2, -4, 5, 0.5, 9), box(0, -4, width / 2, 0.5, 9, { y0: lintel })],
  });

  each('a small one slips through a gap that stops the player', (rate) => {
    const world = wallWithGap(0.6);
    const input = { forward: 1 };
    assert.ok(walk(world, createBody(world, { x: 0, z: 0, ...small }), input, 3, rate).z < -6, 'the small one is through');
    assert.ok(play(world, createPlayer(world, { x: 0, z: 0 }), keys(input), 3, rate).z > -4, 'the player is not');
  });

  each('a wide one stays before a gap that lets the player pass', (rate) => {
    const world = wallWithGap(1.6);
    const input = { forward: 1 };
    const big = walk(world, createBody(world, { x: 0, z: 0, ...wide }), input, 3, rate, (b) => {
      for (const c of world.collidersNear()) if (c.y0 < 0) assert.ok(Math.hypot(Math.max(0, Math.abs(b.x - c.x) - c.hx), Math.max(0, Math.abs(b.z - c.z) - c.hz)) > wide.radius - 0.002, 'inside the wall');
    });
    assert.ok(big.z > -4, 'the wide one stays outside');
    assert.ok(play(world, createPlayer(world, { x: 0, z: 0 }), keys(input), 3, rate).z < -6, 'the player is through');
  });

  each('a small one goes under a beam that is too low for the player', (rate) => {
    const world = wallWithGap(3, 1.2);
    assert.ok(walk(world, createBody(world, { x: 0, z: 0, ...small }), { forward: 1 }, 3, rate).z < -6);
    assert.ok(play(world, createPlayer(world, { x: 0, z: 0 }), keys({ forward: 1 }), 3, rate).z > -4);
  });

  each('each walks at the pace it is given', (rate) => {
    for (const pace of [0.8, 2.4, 6]) near(walk(flat, createBody(flat, { x: 0, z: 0, ...small }), { forward: 1, pace }, 2, rate).speed, pace, 0.01, 'speed');
  });

  each('one that wades no deeper than its toes stays out of the water', (rate) => {
    const dry = { ...small, wade: 0.12 };
    for (const yaw of [0, 0.4, 0.9]) {
      const body = createBody(pond, { x: 0, z: 27, yaw, ...dry });
      walk(pond, body, { forward: 1, pace: 4 }, 6, rate, (b) => assert.ok(-0.1 - b.y < 0.13, `stands ${-0.1 - b.y} m deep`));
      assert.ok(Math.hypot(body.x, body.z) > 19, 'went in');
      assert.equal(body.sunk, false);
    }
  });

  each('one that lands in the water sinks, and is not carried ashore', (rate) => {
    const body = Object.assign(createBody(pond, { x: 0, z: 30, ...small, wade: 0.12 }), { x: 3, z: 4, y: 2, grounded: false });
    walk(pond, body, {}, 3, rate);
    assert.equal(body.sunk, true);
    assert.ok(Math.hypot(body.x - 3, body.z - 4) < 0.01 && body.y === pond.heightAt(3, 4), `at ${body.x}, ${body.y}, ${body.z}`);
  });

  it('keeps out of walls and stays on the ground for a wide one too, wherever it wanders', () => {
    const luck = random(77);
    const colliders = Array.from({ length: 60 }, () => (luck() < 0.5 ? cylinder((luck() - 0.5) * 60, (luck() - 0.5) * 60, 0.2 + luck(), 4) : box((luck() - 0.5) * 60, (luck() - 0.5) * 60, 0.2 + 2 * luck(), 0.2 + 2 * luck(), 4, { turn: 6 * luck() })));
    const free = colliders.filter((c) => Math.hypot(c.x, c.z) > 5);
    const world = makeWorld((x, z) => 1.5 * Math.sin(x / 9) * Math.cos(z / 7), { colliders: free, inside: (x, z) => Math.hypot(x, z) < 32 });
    for (const size of [small, wide]) {
      const body = createBody(world, { x: 0, z: 0, ...size });
      for (let i = 0; i < 60 * 60; i++) {
        if (i % 40 === 0) body.yaw += 3 * (luck() - 0.5);
        stepBody(body, keys({ forward: 1, pace: 4 }), 1 / 60, world);
        assert.ok(body.y >= world.heightAt(body.x, body.z) - 1e-9);
        for (const c of free) {
          const [dx, dz] = [body.x - c.x, body.z - c.z];
          const gap = c.kind === 'cyl' ? Math.hypot(dx, dz) - c.r : Math.hypot(Math.max(0, Math.abs(dx * c.cos + dz * c.sin) - c.hx), Math.max(0, Math.abs(dz * c.cos - dx * c.sin) - c.hz));
          assert.ok(gap > size.radius - 0.002, `inside something at ${body.x}, ${body.z}`);
        }
      }
    }
  });
});

describe('asking whether the way is free', () => {
  const small = createBody(flat, { x: 0, z: 0, radius: 0.4, height: 1.1, wade: 0 });
  const here = { x: 0, y: 0, z: 0 };
  const north = (z) => ({ x: 0, z: -z });

  it('says how high the feet are at the end', () => {
    assert.equal(walkStraight(flat, small, here, { x: 3, z: -9 }), 0);
    near(walkStraight(ramp(20), small, here, north(6)), 6 * Math.tan(Math.PI / 9), 1e-6, 'up a slope');
    const step = makeWorld(() => 0, { colliders: [box(0, -5, 3, 2, 0.4), box(0, -6, 3, 1, 0.8)] });
    assert.equal(walkStraight(step, small, here, north(6)), 0.8, 'up two steps');
  });

  it('stops at a wall, a step too high and land too steep', () => {
    const wall = (y1, y0) => makeWorld(() => 0, { colliders: [box(0, -3, 3, 0.1, y1, { y0 })] });
    assert.ok(Number.isNaN(walkStraight(wall(2), small, here, north(6))), 'a wall');
    assert.ok(Number.isNaN(walkStraight(wall(0.6), small, here, north(6))), 'a step of 0.6 m');
    assert.ok(Number.isNaN(walkStraight(wall(3, 0.8), small, here, north(6))), 'a beam at 0.8 m');
    assert.equal(walkStraight(wall(3, 1.4), small, here, north(6)), 0, 'under a beam at 1.4 m');
    assert.ok(Number.isNaN(walkStraight(ramp(45), small, here, north(6))), 'a bank of 45 degrees');
    assert.ok(Number.isNaN(walkStraight(cliff, small, { x: 0, y: 0, z: 2 }, north(3))), 'a cliff');
  });

  it('knows how wide the body is', () => {
    const gap = makeWorld(() => 0, { colliders: [box(-3, -4, 2.4, 0.3, 4), box(3, -4, 2.4, 0.3, 4)] }); // 1.2 m wide
    assert.equal(walkStraight(gap, small, here, north(8)), 0);
    assert.ok(Number.isNaN(walkStraight(gap, { ...small, radius: 1.1 }, here, north(8))));
  });

  it('does not lead into water, off a height or over the edge of the map', () => {
    assert.ok(Number.isNaN(walkStraight(pond, small, { x: 0, y: 0, z: 26 }, { x: 0, z: -26 })), 'through the pond');
    assert.equal(walkStraight(pond, small, { x: 0, y: 0, z: 26 }, { x: 8, z: 26 }), 0, 'along its bank');
    const terrace = (y) => makeWorld((x, z) => (z < -3 ? -y : 0));
    assert.equal(walkStraight(terrace(1.2), small, here, north(6)), -1.2, 'down a drop of 1.2 m');
    assert.ok(Number.isNaN(walkStraight(terrace(1.8), small, here, north(6))), 'down a drop of 1.8 m');
    assert.equal(walkStraight(terrace(1.8), small, here, north(6), 2), -1.8, 'when 2 m are allowed');
    const edge = makeWorld(() => 0, { inside: (x, z) => z > -4 });
    assert.ok(Number.isNaN(walkStraight(edge, small, here, north(6))), 'over the edge');
  });
});
