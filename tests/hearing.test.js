// Checks on what the player hears of the valley and of their own feet. The sounds themselves have their own checks.

import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { createFeet, createFolkFeet, enclosure, soundPlaces, soundsAround, soundsOfRain } from '../src/hearing.js';
import { CASTLES, FINDS, inCastle, LEDGE, RIVER } from '../src/layout.js';
import { createPlayer, stepPlayer } from '../src/player.js';
import { createWorld } from '../src/world/index.js';

describe('what the player hears', () => {
  let world;
  before(async () => {
    world = await createWorld();
  });

  it('has every fire, the waterfall, and the wind wherever it is high', () => {
    const places = soundPlaces(world);
    const at = (name) => places.filter((p) => p.name === name);
    const fires = [...world.castles, ...world.finds].flatMap((b) => b.fires).filter((f) => f.size > 0.4);
    for (const fire of fires) assert.ok(at('fire').some((p) => Math.hypot(p.x - fire.x, p.y - fire.y, p.z - fire.z) < 0.1), `nothing at the fire at ${fire.x}, ${fire.z}`);
    const falls = FINDS.find((f) => f.id === 'waterfall');
    assert.ok(at('falls').some((p) => Math.hypot(p.x - falls.x, p.z - falls.z) < 8));
    const near = (name, x, y, z) => at(name).some((p) => Math.hypot(p.x - x, p.y - y, p.z - z) < 0.6 * p.reach);
    assert.ok(near('wind', LEDGE.x, LEDGE.y, LEDGE.z));
    assert.ok(near('wind', 555, 268, -1555), 'and through the northern pass');
    assert.ok(!near('wind', RIVER[RIVER.length - 1][0], 103, 760), 'and not down in the valley');
    for (const p of places) assert.ok(Number.isFinite(p.x + p.y + p.z) && p.reach > 2, JSON.stringify(p));
  });

  /** Walks for some seconds and returns the steps that were heard. */
  function walk(place, input, seconds = 4, dt = 1 / 60) {
    const player = createPlayer(world, place);
    Object.assign(player, { x: place.x, y: world.heightAt(place.x, place.z), z: place.z }); // even if it is a wet spot
    const heard = [];
    const feet = createFeet({ play: (name, how) => heard.push({ name, ...how }) }, world);
    let way = 0;
    for (let t = 0; t < seconds; t += dt) {
      stepPlayer(player, { forward: 0, right: 0, ...input }, dt, world);
      way += player.speed * dt;
      feet.follow(player);
    }
    return { heard, way };
  }
  const meadow = { x: 120, z: 1120, yaw: 0 };

  it('hears one step for each step', () => {
    const { heard, way } = walk(meadow, { forward: 1 });
    const length = way / heard.length;
    assert.ok(length > 1.1 && length < 2.2, `a step of ${length.toFixed(2)} m at a run`);
    assert.ok(heard.every((h) => h.name === 'tread'));
  });

  it('hears nothing while standing', () => {
    assert.equal(walk(meadow, {}).heard.length, 0);
  });

  it('hears the feet land after a jump, and nothing in the air', () => {
    const { heard } = walk(meadow, { jump: true }, 0.4);
    assert.equal(heard.length, 0);
    const player = createPlayer(world, meadow);
    const steps = [];
    const feet = createFeet({ play: (name, how) => steps.push({ name, ...how }) }, world);
    for (let i = 0; i < 90; i++) {
      stepPlayer(player, { forward: 0, right: 0, jump: i < 2 }, 1 / 60, world);
      feet.follow(player);
    }
    assert.equal(steps.length, 1);
  });

  it('hears slow steps more softly than fast ones', () => {
    const loud = (input) => Math.max(...walk(meadow, { forward: 1, ...input }).heard.map((h) => h.loud));
    assert.ok(loud({ walk: true }) < 0.6 * loud({}) && loud({}) < loud({ sprint: true }));
  });

  it('splashes in water', () => {
    const { heard } = walk({ x: 48, z: 766, yaw: -1 }, { forward: 1 }, 1.5); // in the river, beside the bridge
    assert.ok(heard.some((h) => h.name === 'splash'), JSON.stringify(heard));
  });

  it('has the fires that were lit on the way as well', () => {
    const fire = { x: 100, y: 200, z: 300, size: 0.6 };
    const more = soundPlaces(world, [fire]).filter((p) => !soundPlaces(world).some((q) => q.x === p.x && q.z === p.z));
    assert.equal(more.length, 1);
    assert.deepEqual([more[0].name, more[0].x, more[0].y, more[0].z], ['fire', 100, 200, 300]);
  });
});

describe('the sound of the rain', () => {
  let world;
  before(async () => {
    world = await createWorld();
  });
  const near = CASTLES.find((c) => c.id === 'near');
  const heard = (right, front, rain = 1, up = 0) => {
    const [x, z] = inCastle(near, right, front);
    return soundsOfRain(world, { x, y: near.y + up, z }, rain);
  };

  it('is all around in the open, and drums on the stone overhead when the player stands in a gateway or a room', () => {
    const [yard, gateway] = [heard(0, 10), heard(0, 27)];
    assert.ok(yard.rain > 0.95 && yard.roof < 0.05, `in the yard ${JSON.stringify(yard)}`);
    assert.ok(gateway.roof > 0.95 && gateway.rain < 0.5 && gateway.rain > 0.1, `in the gateway ${JSON.stringify(gateway)}`);
    const [yx, yz] = inCastle(near, 0, 10);
    assert.ok(enclosure(world, { x: yx, y: near.y, z: yz }) < 0.05, 'yard is open');
    for (const [what, right, front, up] of [['hall', 19, 4.5, 0.24], ['kitchen', 21, -15, 0.24], ['bedroom', -11.5, -13, 2.94]]) {
      const [x, z] = inCastle(near, right, front);
      assert.ok(enclosure(world, { x, y: near.y + up, z }) > 0.9, `${what} is sheltered`);
      const room = heard(right, front, 1, up);
      assert.ok(room.roof > 0.95 && room.rain < 0.35, `in the ${what} ${JSON.stringify(room)}`);
    }
    const lake = CASTLES.find((c) => c.id === 'lake');
    for (const [what, right, front, up] of [['lake hall', 21.3, 0, 0.24], ['council hall', -8.5, -5, 0.24], ['lake chamber', -9.5, -19, 0.24]]) {
      const [x, z] = inCastle(lake, right, front);
      const room = soundsOfRain(world, { x, y: lake.y + up, z }, 1);
      assert.ok(room.roof > 0.95 && room.rain < 0.35, `in the ${what} ${JSON.stringify(room)}`);
    }
    const high = CASTLES.find((c) => c.id === 'high');
    for (const [what, right, front, up] of [['high hall', 1, -7, 9.24], ['guardhouse', -18.45, 17.15, 8.82], ['storehouse', 22.57, 15.2, 8.82]]) {
      const [x, z] = inCastle(high, right, front);
      const room = soundsOfRain(world, { x, y: high.y + up, z }, 1);
      assert.ok(room.roof > 0.95 && room.rain < 0.35, `in the ${what} ${JSON.stringify(room)}`);
    }
    const watch = CASTLES.find((c) => c.id === 'watch');
    for (const [what, right, front, up] of [['watch hall', 15.5, 1.5, 0.24], ['warden’s chamber', -13.5, 7.5, 0.24]]) {
      const [x, z] = inCastle(watch, right, front);
      const room = soundsOfRain(world, { x, y: watch.y + up, z }, 1);
      assert.ok(room.roof > 0.95 && room.rain < 0.35, `in the ${what} ${JSON.stringify(room)}`);
    }
  });

  it('rings on the stone floor inside the great hall', () => {
    const [x, z] = inCastle(near, 19, 4.5);
    const player = createPlayer(world, { x, z, yaw: 0 });
    Object.assign(player, { x, y: near.y + 0.24, z });
    const steps = [];
    const feet = createFeet({ play: (name, how) => steps.push({ name, ...how }) }, world);
    for (let i = 0; i < 60; i++) {
      stepPlayer(player, { forward: 1, right: 0, sprint: false, walk: false, jump: false }, 1 / 60, world);
      feet.follow(player);
    }
    assert.ok(steps.length > 0 && steps.every((s) => s.name === 'flags' && s.pitch > 1.5), JSON.stringify(steps));
  });

  it('sounds wooden on the floorboards inside the warden’s chamber and clicks on bare rock', () => {
    const watch = CASTLES.find((c) => c.id === 'watch');
    const [x, z] = inCastle(watch, -11.5, 7.5);
    const player = createPlayer(world, { x, z, yaw: 0 });
    Object.assign(player, { x, y: watch.y + 0.24, z });
    const steps = [];
    const feet = createFeet({ play: (name, how) => steps.push({ name, ...how }) }, world);
    for (let i = 0; i < 60; i++) {
      stepPlayer(player, { forward: 1, right: 0, sprint: false, walk: false, jump: false }, 1 / 60, world);
      feet.follow(player);
    }
    assert.ok(steps.length > 0 && steps.every((s) => s.name === 'plank'), JSON.stringify(steps));

    const rockSteps = [];
    const rockFeet = createFeet({ play: (name, how) => rockSteps.push({ name, ...how }) }, { heightAt: () => 10, groundAt: (_, __, out) => (out.kind = 3), collidersNear: () => [] });
    const walker = { x: 0, y: 10, z: 0, vy: 0, speed: 5, grounded: true, wading: false, stride: 0.2 };
    rockFeet.follow(walker);
    walker.stride = 0.7;
    rockFeet.follow(walker);
    assert.equal(rockSteps[0].name, 'flags');
    const pathSteps = [];
    const pathFeet = createFeet({ play: (name, how) => pathSteps.push({ name, ...how }) }, { heightAt: () => 10, groundAt: (_, __, out) => (out.kind = 4), collidersNear: () => [] });
    walker.stride = 0.2;
    pathFeet.follow(walker);
    walker.stride = 0.7;
    pathFeet.follow(walker);
    assert.equal(pathSteps[0].name, 'tread');
    assert.ok(pathSteps[0].pitch > 1.05);
  });

  it('brings birdsong on clear mornings and hushes birds and dusk wind indoors', () => {
    const [ox, oz] = inCastle(near, 0, 10);
    const [ix, iz] = inCastle(near, 19, 4.5);
    const openMorning = soundsAround(world, { x: ox, y: near.y, z: oz }, { falling: 0, time: 'morning' });
    const openAfternoon = soundsAround(world, { x: ox, y: near.y, z: oz }, { falling: 0, time: 'afternoon' });
    const openRain = soundsAround(world, { x: ox, y: near.y, z: oz }, { falling: 1, time: 'morning' });
    const highMorning = soundsAround(world, { x: ox, y: 340, z: oz }, { falling: 0, time: 'morning' });
    const insideMorning = soundsAround(world, { x: ix, y: near.y + 0.24, z: iz }, { falling: 0, time: 'morning' });
    const openEvening = soundsAround(world, { x: ox, y: near.y, z: oz }, { falling: 0, time: 'evening' });
    const insideEvening = soundsAround(world, { x: ix, y: near.y + 0.24, z: iz }, { falling: 0, time: 'evening' });
    const openNight = soundsAround(world, { x: ox, y: near.y, z: oz }, { falling: 0, time: 'night' });
    assert.ok(openMorning.birds > 0.6 && openMorning.birds > 2 * openAfternoon.birds, JSON.stringify({ openMorning, openAfternoon }));
    assert.equal(openRain.birds, 0);
    assert.equal(highMorning.birds, 0);
    assert.equal(openEvening.birds, 0);
    assert.equal(openNight.birds, 0);
    assert.ok(insideMorning.birds < 0.3 * openMorning.birds, JSON.stringify({ insideMorning, openMorning }));
    assert.ok(openEvening.wind > 0.15 && insideEvening.wind < 0.25 * openEvening.wind, JSON.stringify({ openEvening, insideEvening }));
    assert.ok(openNight.wind > 0.08 && openMorning.wind === 0, JSON.stringify({ openNight, openMorning }));
  });

  it('is as loud as it rains, and not there at all while it is dry', () => {
    for (const front of [10, 27]) {
      const [none, half, all] = [0, 0.5, 1].map((rain) => heard(0, front, rain));
      assert.deepEqual(none, { rain: 0, roof: 0 });
      for (const name of ['rain', 'roof']) assert.ok(all[name] === 0 || (half[name] < 0.7 * all[name] && half[name] > 0.3 * all[name]), `${name}: ${half[name]} of ${all[name]}`);
    }
  });
});

describe('the feet of the stone folk', () => {
  /** One of them walks past for some seconds, this far from the player. */
  function walkPast(size, speed, { far = 5, seconds = 6 } = {}) {
    const heard = [];
    const feet = createFolkFeet({ play: (name, how) => heard.push({ name, ...how }) });
    const one = { id: 'one', k: { size }, x: -10, y: 0, z: far };
    for (let t = 0; t < seconds; t += 1 / 60) {
      one.x += speed / 60;
      feet.follow([one], { x: 0, y: 0, z: 0 });
    }
    return heard;
  }

  it('are heard at every step, where they are', () => {
    const heard = walkPast('man', 3);
    const length = 18 / heard.length;
    assert.ok(length > 1 && length < 2, `a step of ${length.toFixed(2)} m`);
    assert.ok(heard.every((h) => h.name === 'step' && Math.abs(h.x) < 11 && h.z === 5));
  });

  it('tell how big they are', () => {
    const [small, man, ward, big, elder] = ['small', 'man', 'ward', 'big', 'elder'].map((size) => walkPast(size, 2.5));
    assert.ok(small.length > man.length && man.length > ward.length && ward.length > big.length && big.length > elder.length);
    assert.ok(small[0].pitch > man[0].pitch && man[0].pitch > ward[0].pitch && ward[0].pitch > big[0].pitch && big[0].pitch > elder[0].pitch);
    assert.ok(small[0].loud < man[0].loud && man[0].loud < ward[0].loud && ward[0].loud < big[0].loud && big[0].loud < elder[0].loud);
  });

  it('are not heard while they stand, nor far away', () => {
    assert.equal(walkPast('man', 0).length, 0);
    assert.equal(walkPast('man', 3, { far: 60 }).length, 0);
  });

  it('are quiet when somebody is put somewhere else', () => {
    const heard = [];
    const feet = createFolkFeet({ play: (name) => heard.push(name) });
    const one = { id: 'one', k: { size: 'man' }, x: 3, y: 0, z: 0 };
    feet.follow([one], { x: 0, y: 0, z: 0 });
    one.x = 9;
    feet.follow([one], { x: 0, y: 0, z: 0 });
    assert.equal(heard.length, 0);
  });
});
