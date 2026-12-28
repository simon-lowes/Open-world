// Checks on the smaller life of the valley: small birds, swans, ducks, fish and butterflies, what every animal looks
// like, and what all of them together cost to draw. Deer, goats, foxes and rabbits are in herds.test.js.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { beast, GAITS } from '../src/animals/beasts.js';
import { PART } from '../src/animals/body.js';
import { createButterflies } from '../src/animals/butterflies.js';
import { createFamily, isAfloat, PADDLERS } from '../src/animals/family.js';
import { createLeaps } from '../src/animals/fish.js';
import { createFlock } from '../src/animals/flock.js';
import { swimmer } from '../src/animals/swimmers.js';
import { buildAnimals } from '../src/animals.js';
import { FAMILIES, HERDS, LEDGE } from '../src/layout.js';
import { CARPETS, createCarpet } from '../src/plants/cover.js';
import { createFlowers } from '../src/plants/flowers.js';
import { NUMBERS_PER_PLANT } from '../src/plants/standing.js';
import { UNDERGROWTH, undergrowthShapes } from '../src/plants/undergrowth.js';
import { TIMES } from '../src/times.js';
import { createWorld } from '../src/world/index.js';
import { random } from '../src/world/noise.js';
import * as THREE from '../vendor/three/three.module.js';

const world = await createWorld();

const STEP = 1 / 30;
const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const above = ({ x, y, z }) => y - world.heightAt(x, z);
const whole = (one, name) => Object.entries(one).forEach(([key, v]) => assert.ok(typeof v !== 'number' || !Number.isNaN(v), `${name}: ${key} is broken`));

describe('the shape', () => {
  for (const kind of [...Object.keys(GAITS), 'swan', 'duck', 'fish']) {
    it(`of a ${kind} is whole, and has its feet on the ground or its belly in the water`, () => {
      const walks = kind in GAITS;
      const { body, joints } = (walks ? beast : swimmer)(kind);
      assert.ok(body.triangles > 50 && body.triangles < 800, `${body.triangles} triangles`);
      for (const list of [body.position, body.normal, body.color, body.part]) assert.ok(list.length === body.triangles * 9 && list.every(Number.isFinite));
      for (let i = 0; i < body.normal.length; i += 3) assert.ok(Math.abs(Math.hypot(...body.normal.slice(i, i + 3)) - 1) < 1e-6);
      for (let i = 0; i < body.part.length; i += 3) {
        const [part, follow, male] = body.part.slice(i, i + 3);
        assert.ok(Object.values(PART).some((p) => part >= p && part < p + 4) && joints[part], `part ${part}`);
        assert.ok(follow >= 0 && follow <= 1 && [-1, 0, 1].includes(male));
      }
      const lowest = Math.min(...body.position.filter((_, i) => i % 3 === 1));
      assert.ok(walks ? Math.abs(lowest) < 0.01 : lowest < -0.03 && lowest > -0.15, `its lowest corner is at ${lowest.toFixed(2)} m`);
    });
  }
});

describe('a flock of small birds', () => {
  for (const [x, z] of [[70, 1290], [30, 900], [-60, 420], [60, -60]]) {
    it(`feeds near the player at ${x}, ${z}, bursts up when they come running, and lands further on`, () => {
      const flock = createFlock(world, 300);
      const player = { x, z, speed: 0, way: 0 };
      for (let i = 0; i < 90; i++) flock.step(STEP, player);
      assert.ok(between(flock.home, player) > 60 && between(flock.home, player) < 120, `it feeds ${between(flock.home, player).toFixed(0)} m away`);
      for (const b of flock.birds) assert.ok(!b.airborne && above(b) >= 0 && above(b) < 0.2, 'one is not on the ground');

      const fed = { ...flock.home };
      let nearest = Infinity;
      let up = 0;
      for (let t = 0; t < 45; t += STEP) {
        const far = between(fed, player);
        player.speed = up ? 0 : 5;
        if (!up) {
          player.x += ((fed.x - player.x) / far) * 5 * STEP;
          player.z += ((fed.z - player.z) / far) * 5 * STEP;
        }
        flock.step(STEP, player);
        nearest = Math.min(nearest, ...flock.birds.map((b) => between(b, player)));
        up = Math.max(up, flock.birds.filter((b) => b.airborne).length);
        for (const b of flock.birds) {
          whole(b, 'a bird');
          assert.ok(above(b) > 0, 'one flies through the ground');
        }
      }
      assert.equal(up, flock.birds.length, 'some stay on the ground');
      assert.ok(nearest > 5, `the player came within ${nearest.toFixed(1)} m`);
      for (const b of flock.birds) assert.ok(!b.airborne && above(b) < 0.2, 'one never lands');
      assert.ok(between(flock.home, fed) > 40, `they land only ${between(flock.home, fed).toFixed(0)} m away`);
    });
  }
});

describe('swans and ducks', () => {
  it('stay on water that is deep enough, whether or not a player runs about beside them', () => {
    FAMILIES.forEach((place, i) => {
      const habits = PADDLERS[place.kind];
      const name = `${place.kind} at ${place.x}, ${place.z}`;
      let rings = 0;
      const family = createFamily(world, place, 500 + i, () => rings++);
      const player = { x: 1e5, z: 1e5, speed: 0 };
      assert.equal(family.animals.length, place.count + (place.young ?? 0));
      assert.ok(isAfloat(world, habits, place.x, place.z), `${name}: the middle of their home is not deep enough`);
      for (let t = 0; t < 120; t += STEP) {
        if (t > 60) Object.assign(player, { x: place.x + 22 * Math.cos(0.2 * t), z: place.z + 22 * Math.sin(0.2 * t), speed: 5 });
        family.step(STEP, player);
        family.animals.forEach((b, k) => {
          whole(b, name);
          assert.ok(isAfloat(world, habits, b.x, b.z), `${name}: one runs aground`);
          assert.equal(b.y, world.waterAt(b.x, b.z), `${name}: one is not on the water`);
          assert.ok(b.speed <= 1.05 * habits.hurry);
          for (const other of family.animals.slice(k + 1)) assert.ok(between(b, other) > 0.12 * habits.room, `${name}: two swim in one place`);
        });
      }
      assert.ok(rings > 20, `${name}: they stir the water only ${rings} times`);
    });
  });

  it('keep their young close, and make off from a player who comes near', () => {
    const place = FAMILIES.find((f) => f.young);
    const family = createFamily(world, place, 5);
    const [first, second] = family.animals;
    const player = { x: 1e5, z: 1e5, speed: 0 };
    for (let t = 0; t < 40; t += STEP) family.step(STEP, player);
    for (const b of family.animals) if (b.young) assert.ok(between(b, second) < 8, `one is ${between(b, second).toFixed(0)} m behind`);
    Object.assign(player, { x: first.x + 6, z: first.z, speed: 5 });
    for (let t = 0; t < 8; t += STEP) family.step(STEP, player);
    assert.ok(between(first, player) > 11, `still ${between(first, player).toFixed(1)} m away`);
  });
});

describe('fish', () => {
  it('leap out of deep water in front of the player, with a splash on the way out and on the way in', () => {
    const splashes = [];
    const { fish, step } = createLeaps(world, 700, (...at) => splashes.push(at));
    const player = { x: -130, z: 500, gaze: Math.PI / 2 };
    let leaps = 0;
    let seen = new Set();
    for (let t = 0; t < 180; t += STEP) {
      step(STEP, player);
      const now = new Set(fish.filter((f) => f.leap).map((f) => f.leap));
      for (const leap of now) if (!seen.has(leap)) leaps++;
      seen = now;
      for (const f of fish.filter((one) => one.leap && one.leap.time > 0)) {
        whole(f, 'a fish');
        const level = world.waterAt(f.x, f.z);
        assert.ok(level - world.heightAt(f.x, f.z) > 0.3, 'one leaps over the land');
        assert.ok(f.y - level > -0.25 && f.y - level < 1.3, `one is ${(f.y - level).toFixed(1)} m above the water`);
      }
    }
    assert.ok(leaps > 12, `only ${leaps} leaps in three minutes`);
    assert.ok(Math.abs(splashes.length - 2 * leaps) <= 2, `${splashes.length} splashes for ${leaps} leaps`);
    for (const [x, y, z, size] of splashes) assert.ok(y === world.waterAt(x, z) && size > 0.5 && size < 2);
  });

  it('are nowhere to be seen where there is no water', () => {
    const { fish, step } = createLeaps(world, 700);
    for (let t = 0; t < 60; t += STEP) {
      step(STEP, { x: LEDGE.x, z: LEDGE.z, gaze: 0 });
      assert.ok(fish.every((f) => f.gone === 1));
    }
  });
});

// The grass and flowers around the player, as src/plants.js grows them.
const FIRST = 100; // the number of the first shape of undergrowth
const carpets = CARPETS.slice(0, 2).map((options) => ({ ...options, ...createCarpet(world, options, FIRST, () => {}) }));
const flowers = createFlowers(() => carpets, undergrowthShapes(), FIRST);
const visitor = { x: 0, y: 0, z: 0, speed: 0 };
function stand(x, z, speed = 0) {
  Object.assign(visitor, { x, y: world.heightAt(x, z) + 1.7, z, speed });
  for (const carpet of carpets) carpet.plant(x, z, Infinity);
}
const MEADOW = [132, 1328];

describe('butterflies', () => {
  it('find only flowers, and the top of each', () => {
    stand(...MEADOW);
    const rand = random(1);
    let found = 0;
    for (let i = 0; i < 60000; i++) {
      const flower = flowers.look(rand, visitor);
      if (!flower) continue;
      found++;
      const plant = flower.carpet.numbers.subarray(flower.o, flower.o + NUMBERS_PER_PLANT);
      const shape = plant[5] - FIRST;
      assert.ok([UNDERGROWTH.daisy, UNDERGROWTH.bell].some(({ first, count }) => shape >= first && shape < first + count), `shape ${shape} is no flower`);
      const top = {};
      assert.ok(flowers.topAt(flower, visitor, 3, top));
      assert.ok(above(top) > 0.12 && above(top) < 0.9, `its top is ${above(top).toFixed(2)} m above the ground`);
      assert.ok(Math.hypot(top.x - plant[0], top.z - plant[2]) < 0.5);
    }
    assert.ok(found > 200, `only ${found} flowers in a meadow full of them`);
  });

  it('sit on flowers or flutter above the ground, and never fly into the face of the player', () => {
    stand(...MEADOW);
    const { butterflies, step } = createButterflies(world, flowers, 800);
    let [flew, sat] = [0, 0];
    let time = 0;
    for (; time < 40; time += STEP) {
      step(STEP, time, visitor);
      for (const b of butterflies) {
        whole(b, 'a butterfly');
        if (!(b.size > 0)) continue;
        assert.ok(Math.hypot(b.x - visitor.x, b.y - visitor.y, b.z - visitor.z) > 0.99, 'one is in the face of the player');
        assert.ok(above(b) > 0.1 && above(b) < 5, `one is ${above(b).toFixed(2)} m above the ground`);
        if (b.flight) flew++;
        else {
          sat++;
          const top = {};
          assert.ok(!flowers.topAt(b.flower, visitor, time, top) || Math.hypot(b.x - top.x, b.y - top.y, b.z - top.z) < 1e-9, 'one sits beside its flower');
        }
      }
    }
    const shown = butterflies.filter((b) => b.size > 0.2).length;
    assert.ok(shown > 10, `only ${shown} of them in a meadow full of flowers`);
    assert.ok(flew > 0.2 * sat && sat > 0.2 * flew, 'they only sit or only fly');

    // Walk up to one.
    const b = butterflies.find((one) => one.size > 0.5 && one.flower && !one.flight);
    Object.assign(visitor, { x: b.x + 0.9, y: b.y + 1.4, z: b.z, speed: 1.8 });
    for (let t = 0; t < 0.2; t += STEP) step(STEP, (time += STEP), visitor);
    assert.ok(b.flight, 'it stays where it is');
  });

  it('hide while it rains, and come back when it is over', () => {
    stand(...MEADOW);
    const { butterflies, step } = createButterflies(world, flowers, 800);
    let time = 0;
    /** How many there are after so many seconds. */
    const after = (seconds, rain) => {
      for (const end = time + seconds; time < end; time += STEP) step(STEP, time, visitor, rain);
      return butterflies.filter((b) => b.size > 0.2).length;
    };
    const before = after(30, 0);
    assert.ok(before > 10, `only ${before} of them in a meadow full of flowers`);
    assert.ok(after(1.5, 1) > 0, 'they do not vanish in front of the player');
    assert.equal(after(20, 1), 0);
    assert.ok(after(40, 0) > 0.6 * before);
  });

  it('stay away where no flowers grow', () => {
    const { butterflies, step } = createButterflies(world, { look: () => null }, 800);
    for (let t = 0; t < 20; t += STEP) step(STEP, t, visitor);
    assert.ok(butterflies.every((b) => b.size === 0));
  });
});

describe('all the animals together', () => {
  const obstacles = () => HERDS.map(({ x, z }) => world.collidersNear(x, z).map((c) => [c.x, c.z, c.r]));
  const before = obstacles();
  const animals = buildAnimals(world, flowers);
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 20000);

  it('cost at most 12 draw calls and 45,000 triangles anywhere, and every one shown has a place', () => {
    const matrix = new THREE.Matrix4();
    const shore = { label: 'the shore of the lake', x: -150, z: 400 };
    let time = 0;
    for (const { label, x, z } of [{ label: 'the ledge', ...LEDGE }, ...world.places, shore, ...HERDS.filter((h) => h.kind !== 'deer').map((h) => ({ label: `the ${h.kind} at ${h.x}, ${h.z}`, x: h.x + 25, z: h.z }))]) {
      stand(x, z);
      camera.position.copy(visitor);
      camera.lookAt(-150, 107, 0);
      camera.updateMatrixWorld();
      for (let i = 0; i < 40; i++) animals.update(STEP, (time += STEP), camera);
      let calls = 0;
      let triangles = 0;
      animals.object.traverse((o) => {
        const { isMesh, visible, geometry } = o;
        const count = o.count ?? geometry?.instanceCount ?? 1;
        if (!isMesh || !visible || count === 0) return;
        calls++;
        triangles += (geometry.attributes.position.count / 3) * count;
        if (!o.isInstancedMesh) return;
        for (let i = 0; i < count; i++) {
          o.getMatrixAt(i, matrix);
          assert.ok(matrix.elements.every(Number.isFinite), `${label}: a ${o.name} has no place`);
        }
      });
      assert.ok(calls <= 12, `${label}: ${calls} draw calls`);
      assert.ok(triangles <= 45000, `${label}: ${triangles} triangles`);
    }
  });

  it('sleep at night if they are small and can fly', () => {
    const meadow = { x: animals.flocks[0].birds[0].x + 4, z: animals.flocks[0].birds[0].z };
    for (const [id, time] of Object.entries(TIMES)) {
      animals.setTime(time);
      stand(meadow.x, meadow.z);
      camera.position.copy(visitor);
      for (let i = 0; i < 200; i++) animals.update(STEP, i * STEP, camera);
      const seen = [];
      animals.object.traverseVisible((o) => o.count > 0 && seen.push(o.name));
      const small = seen.filter((name) => ['finch', 'butterfly'].includes(name));
      if (id === 'night') assert.deepEqual(small, []);
      else assert.ok(small.length, `no small ones to be seen in the ${id}`);
    }
    animals.setTime(TIMES.afternoon);
  });

  it('go on in the rain, all but the butterflies', () => {
    /** Who is there after some seconds at a spot. */
    const seen = (seconds, x, z) => {
      stand(x, z);
      camera.position.copy(visitor);
      for (let i = 0; i < seconds / STEP; i++) animals.update(STEP, i * STEP, camera);
      const names = [];
      animals.object.traverseVisible((o) => o.count > 0 && names.push(o.name));
      return names;
    };
    assert.ok(seen(25, ...MEADOW).includes('butterfly'));
    animals.setRain(1);
    assert.ok(!seen(25, ...MEADOW).includes('butterfly'));
    const [bird] = animals.flocks[0].birds;
    assert.ok(seen(5, bird.x + 4, bird.z).includes('finch'));
    animals.setRain(0);
  });

  it('never stand in the way: the player only bumps into what was there before', () => {
    assert.deepEqual(obstacles(), before);
  });
});
