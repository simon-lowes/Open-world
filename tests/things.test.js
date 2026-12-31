// Checks on the things of the adventure as they are drawn: the hand with the sword, the keeper, and the light of all that is warm.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as THREE from '../vendor/three/three.module.js';
import { airUniforms } from '../src/air.js';
import { buildHand } from '../src/hand.js';
import { buildThings } from '../src/things.js';
import { random } from '../src/world/noise.js';
import { THINGS } from '../src/quest/places.js';
import { BLOWS as FIGHT } from '../src/quest/fight.js';
import { createHand, HOLD } from '../src/things/hand.js';
import { createBits, ringStones } from '../src/things/bits.js';
import { createGaze, keeperShape, JOINTS, PART } from '../src/things/keeper.js';
import { hatShape, PART as BODY, personShape } from '../src/things/person.js';
import { PEOPLE, SLEEPER } from '../src/castles/people.js';
import { CUPS, tableShape } from '../src/things/lamp.js';
import { createFires, nearest, warmLights } from '../src/things/lights.js';
import { LONG } from '../src/things/sword.js';
import { TIMES } from '../src/times.js';
import { createPlayer, stepPlayer } from '../src/player.js';
import { saved, start as begin, stone } from './quest.js';
import { apart, DT, places, site, spot, world } from './valley.js';
import { keys } from './yard.js';

const me = (more = {}) => ({ act: 'ready', t: 0, blow: 0, ...more });
const player = (more = {}) => ({ yaw: 0, speed: 0, stride: 0, swimTime: 0, ...more });
/** Holds the sword for so many seconds. `each(hand, t)` sees every frame, and may change what the player does before the next. */
function hold(hand, seconds, state, each = () => {}) {
  for (let t = 0; t < seconds; t += DT) {
    hand.step(DT, state);
    each(hand, t);
    state.me.t += DT;
  }
  return hand;
}
const start = (more = {}) => ({ sword: 'hand', stones: 0, me: me(), player: player(), ...more });
const close = (a, b, far = 0.03) => a.every((v, i) => Math.abs(v - b[i]) < far);

describe('the hand with the sword', () => {
  it('is not there before the keeper has given it, and then comes up from below', () => {
    const state = start({ sword: 'fire' });
    const hand = createHand();
    hold(hand, 0.5, state);
    assert.equal(hand.shown, false);
    state.sword = 'hand';
    hold(hand, DT, state);
    assert.equal(hand.shown, true);
    assert.ok(hand.hold[1] < -0.7, 'it begins out of sight');
    hold(hand, 1.2, state);
    assert.ok(close(hand.hold, HOLD.rest), `${hand.hold}`);
  });

  it('keeps the point of the blade under the horizon while nothing happens, so that the view belongs to the valley', () => {
    const [, y, , bx, by, bz] = hold(createHand(), 2, start()).hold;
    assert.ok(y + (by / Math.hypot(bx, by, bz)) * LONG < -0.03);
  });

  it('crosses the middle of the view at the moment at which the fight says that a blow hits, and is home when the next may begin', () => {
    const middle = [0.14, 0.08, 0.14]; // where the grip is then
    FIGHT.forEach(({ up, next }, blow) => {
      const state = start();
      const hand = createHand();
      hold(hand, 2, state);
      state.me = me({ act: 'strike', blow });
      let at = null;
      hold(hand, next, state, (h) => {
        if (!at && state.me.t >= up - 1e-9) at = [...h.hold];
      });
      assert.ok(Math.abs(at[0] - middle[blow]) < 0.12, `blow ${blow}: the grip is at ${at[0].toFixed(2)} when it hits`);
      assert.ok(at[2] < -0.62, 'far out in front');
      hold(hand, 0.1, state);
      assert.ok(close(hand.hold, HOLD.rest, 0.06), `blow ${blow} ends at ${hand.hold.map((v) => v.toFixed(2))}`);
    });
  });

  it('holds the blade across for a guard, and never jumps, whatever the player does', () => {
    const rand = random(3);
    const state = start({ player: player({ speed: 5 }) });
    const hand = createHand();
    let [was, worst] = [null, 0];
    for (let i = 0; i < 300; i++) {
      const act = ['ready', 'strike', 'guard'][Math.floor(rand() * 3)];
      state.me = me({ act, blow: Math.floor(rand() * 3) });
      state.player.yaw += (rand() - 0.5) * 2;
      hold(hand, 0.05 + 0.5 * rand(), state, (h) => {
        state.player.stride = (state.player.stride + DT * 2) % 1;
        if (was) worst = Math.max(worst, Math.hypot(...[0, 1, 2].map((k) => h.hold[k] - was[k])));
        was = [...h.hold];
      });
    }
    assert.ok(worst < 0.2, `the grip moves ${worst.toFixed(2)} m from one frame to the next`);
    state.me = me({ act: 'guard' });
    state.player = player();
    assert.ok(close(hold(hand, 2, state).hold, HOLD.guard));
  });

  it('glows a third further up for every summerstone that the player carries', () => {
    const state = start();
    const hand = createHand();
    for (const stones of [0, 1, 2, 3]) {
      state.stones = stones;
      hold(hand, 3, state);
      assert.ok(Math.abs(hand.glow - stones) < 0.05);
    }
  });

  it('goes down by itself when the lamp burns, slowly, and is gone', () => {
    const state = start({ stones: 3 });
    const hand = createHand();
    hold(hand, 2, state);
    state.sword = 'down';
    hold(hand, 0.7, state);
    assert.equal(hand.shown, true);
    hold(hand, 3, state);
    assert.equal(hand.shown, false);
  });

  it('is out of the way while the player swims, talks or lies in the dark, and stands still when the game does', () => {
    for (const more of [{ player: player({ swimTime: 1 }) }, { talking: true }, { dark: 0.5 }]) {
      const hand = createHand();
      hold(hand, 2, start());
      hold(hand, 1.5, start(more));
      assert.ok(hand.hold[1] < -0.5, JSON.stringify(more));
    }
    const hand = createHand();
    hold(hand, 1, start());
    const before = [...hand.hold];
    hand.step(0, start({ player: player({ yaw: 0 }) }));
    assert.deepEqual(hand.hold, before);
  });
});

describe('the keeper', () => {
  const shape = keeperShape();
  const corners = (part) => Array.from(shape.part, (p, i) => (p === part ? shape.position.slice(i * 3, i * 3 + 3) : null)).filter(Boolean);
  const { keeper } = places;
  const from = (far, turn) => ({ x: keeper.x - Math.sin(keeper.yaw + turn) * far, y: keeper.y, z: keeper.z - Math.cos(keeper.yaw + turn) * far });

  it('is a small bent figure with a head and two arms, sitting on the ground at 0', () => {
    const all = [0, 1, 2, 3].map(corners);
    assert.deepEqual(all.map((c) => c.length > 30), [true, true, true, true]);
    const heights = all.flat().map(([, y]) => y);
    assert.ok(Math.min(...heights) > -0.06 && Math.min(...heights) < 0.03);
    assert.ok(Math.max(...heights) > 1.3 && Math.max(...heights) < 1.5);
    assert.equal(JOINTS.length, Object.keys(PART).length);
  });

  it('sits on something by the fire, and later on the tower, that nobody can walk through or get on top of', () => {
    for (const seat of [places.keeper, places.perch]) {
      for (let turn = -60; turn <= 60; turn += 20) {
        // Up to the seat, from in front of it and from both sides.
        const yaw = seat.yaw + (turn * Math.PI) / 180;
        const player = createPlayer(world, { x: seat.x - Math.sin(yaw) * 2.4, z: seat.z - Math.cos(yaw) * 2.4, yaw: yaw + Math.PI });
        Object.assign(player, { x: seat.x - Math.sin(yaw) * 2.4, y: seat.y, z: seat.z - Math.cos(yaw) * 2.4, yaw: yaw + Math.PI });
        for (let i = 0; i < 240; i++) {
          stepPlayer(player, keys({ forward: 1, sprint: true, jump: i % 60 > 30 }), DT, world);
          assert.ok(apart(player, seat) > 0.6, `through the seat, coming from ${turn} degrees`);
          assert.ok(player.y < seat.y + 1.34, `on top of it, coming from ${turn} degrees`);
        }
      }
    }
  });

  it('looks at whoever is near, as far as an old neck turns, and into the fire otherwise', () => {
    const gaze = createGaze();
    const look = (at) => {
      for (let i = 0; i < 200; i++) gaze.step(DT, keeper, at);
      return gaze;
    };
    assert.ok(Math.abs(look(from(3, 0.6)).yaw - (0.6 * 180) / Math.PI) < 3, `${gaze.yaw}`);
    assert.ok(look(from(3, -0.6)).yaw < -30);
    assert.ok(Math.abs(look(from(3, 1.5)).yaw) <= 70);
    assert.ok(Math.abs(look(from(3, 3)).yaw) < 2, 'nobody turns the head right round');
    assert.ok(look(from(30, 0.6)).yaw < 2);
    assert.ok(look(from(3, 0.1)).pitch > look(from(40, 0)).pitch, 'up at somebody who stands, down into the fire');
  });

  it('has the eyes where the player looks during a talk, by the fire and on the tower', () => {
    const eyes = corners(PART.head).filter(([, y, z]) => z < -0.17 && y > 1.2 && y < 1.3).map(([, y]) => y);
    const height = (Math.min(...eyes) + Math.max(...eyes)) / 2;
    for (const [seat, from] of [[places.keeper, null], [places.perch, saved({ stage: 'done', stones: ['bridge', 'ruins', 'waterfall'] })]]) {
      const [x, z] = [seat.x - Math.sin(seat.yaw) * 1.8, seat.z - Math.cos(seat.yaw) * 1.8];
      const game = begin({ from, at: { x, y: seat.y, z, yaw: seat.yaw + Math.PI } });
      game.wait(0.3).use();
      const { face } = game.adventure.signs.talk;
      assert.ok(apart(face, seat) < 0.4, `${apart(face, seat)} m beside the seat`);
      assert.ok(Math.abs(face.y - seat.y - height) < 0.08, `${face.y - seat.y} m up, and the eyes are at ${height}`);
    }
  });

  it('turns the head smoothly', () => {
    const gaze = createGaze();
    let [was, worst] = [0, 0];
    for (let i = 0; i < 400; i++) {
      gaze.step(DT, keeper, from(3, i % 100 < 50 ? 1 : -1));
      worst = Math.max(worst, Math.abs(gaze.yaw - was));
      was = gaze.yaw;
    }
    assert.ok(worst < 2.5, `${worst.toFixed(1)} degrees from one frame to the next`);
  });
});

describe('the people in the lake castle', () => {
  const shapes = new Map(PEOPLE.map(({ id }) => [id, personShape(id)]));
  const corners = ({ position }, only = () => true) => Array.from({ length: position.length / 3 }, (_, i) => i).filter(only).map((i) => position.slice(i * 3, i * 3 + 3));

  for (const { id, eyes, sits } of PEOPLE) {
    const shape = shapes.get(id);
    const head = corners(shape, (i) => shape.part[i] === BODY.head);

    it(`${id} is a person on the ground, no bigger than one, with a head that is not much of the work`, () => {
      const all = corners(shape);
      const low = Math.min(...all.map(([, y]) => y));
      const high = Math.max(...head.map(([, y]) => y));
      assert.ok(low > -0.03 && low < 0.04, `reaches down to ${low}`);
      assert.ok(high > eyes + 0.08 && high < eyes + 0.4, `the head ends ${high - eyes} m above the eyes`);
      assert.ok(all.length / 3 <= 850, `${all.length / 3} triangles`);
      // Nobody is met with an elbow in the face: the player's own body ends 0.77 m from the middle.
      const wide = Math.max(...all.filter(([, y]) => y < 2).map(([x, , z]) => Math.hypot(x, z)));
      assert.ok(wide < (sits ? 0.75 : 0.66), `${wide} m wide`);
    });

    it(`${id} has two eyes where the player looks during a talk`, () => {
      const dark = [];
      for (let i = 0; i < shape.part.length; i += 3) {
        const light = Math.max(...shape.color.slice(i * 3, i * 3 + 3));
        const middle = [0, 1, 2].map((k) => (shape.position[i * 3 + k] + shape.position[i * 3 + 3 + k] + shape.position[i * 3 + 6 + k]) / 3);
        if (shape.part[i] === BODY.head && light < 0.02 && middle[2] < -0.05 && Math.abs(middle[0]) < 0.09 && Math.abs(middle[1] - eyes) < 0.1) dark.push(middle);
      }
      assert.deepEqual(dark.map(([x]) => Math.sign(x)).sort(), [-1, 1], 'one on each side');
      for (const [, y] of dark) assert.ok(Math.abs(y - eyes) < 0.03, `eyes at ${y} and not at ${eyes}`);
    });
  }

  it('are all somebody else', () => {
    const looks = [...shapes.values()].map(({ color }) => color.slice(0, 900).map((v) => v.toFixed(3)).join());
    assert.equal(new Set(looks).size, PEOPLE.length);
  });

  it('look at whoever comes near, up or down as it may be, and straight ahead otherwise', () => {
    const seen = ({ eyes }, far) => {
      const gaze = createGaze({ eyes, rest: 0 });
      for (let i = 0; i < 200; i++) gaze.step(DT, { x: 0, y: 0, z: 0, yaw: 0 }, { x: 0, y: 0, z: -far });
      return gaze.pitch;
    };
    const [latch, pip] = ['latch', 'pip'].map((id) => PEOPLE.find((p) => p.id === id));
    assert.ok(Math.abs(seen(latch, 1.6)) < 8, `${seen(latch, 1.6)}`);
    assert.ok(seen(pip, 1.6) > 15, `${seen(pip, 1.6)}`);
    assert.ok(Math.abs(seen(pip, 40)) < 0.5);
  });

  it('has one who gives a hat away once the light burns', () => {
    const count = (options) => personShape('pip', options).part.length / 3;
    const [with_, without] = [personShape('pip'), personShape('pip', { hat: false })];
    const top = (shape) => Math.max(...corners(shape).map(([, y]) => y));
    assert.ok(top(with_) > top(without) + 0.05, 'a hat stands higher than hair');
    assert.ok(count({ hat: false }) <= 850);
    const hat = hatShape();
    assert.ok(hat.part.length > 60);
  });
});

describe('the light of warm things', () => {
  const things = (more = {}) => ({ stones: [], pebbles: [], fires: ['camp'], lamp: 'empty', ...more });

  it('comes from every stone and pebble that still lies there, and from every fire that has caught', () => {
    const all = THINGS.stones.length + THINGS.pebbles.length;
    assert.equal(warmLights(places, things()).length, all);
    assert.equal(warmLights(places, things({ stones: ['bridge'], pebbles: [THINGS.pebbles[0].id] })).length, all - 2);
    assert.equal(warmLights(places, things({ fires: ['camp', 'bridge', 'high'] })).length, all + 2);
  });

  it('comes from the lamp once the stones lie in it, and more and more', () => {
    const none = things({ stones: ['bridge', 'ruins', 'waterfall'], pebbles: THINGS.pebbles.map((p) => p.id) });
    const bright = ['empty', 'set', 'kindled', 'lit'].map((lamp) => warmLights(places, { ...none, lamp }).reduce((sum, l) => sum + l.color[0] * l.reach, 0));
    assert.equal(bright[0], 0);
    assert.ok(bright[1] > 0 && bright[2] > bright[1] && bright[3] > bright[2]);
  });

  it('is given to the four that shine the most where the player is, and none of it far away', () => {
    const lights = warmLights(places, things());
    const eye = { ...places.stones[1], y: places.stones[1].y - 3 };
    const four = nearest(lights, eye);
    assert.ok(four.length <= 4);
    assert.ok(Math.hypot(four[0].x - eye.x, four[0].z - eye.z) < 1);
    assert.deepEqual(nearest(lights, { x: 0, y: 600, z: 0 }), [], 'none high in the sky');
    // The order does not depend on the order in which they are listed.
    assert.deepEqual(nearest([...lights].reverse(), eye), four);
  });

  it('comes and goes little by little on the way past, so that nothing flashes up', () => {
    // Eight of them close together, more than can shine at once.
    const lights = Array.from({ length: 8 }, (_, i) => ({ x: 7 * Math.cos(i * 2.4), y: 1, z: 5 * i - 18, reach: 1 + (i % 3), color: [6, 3, 1] }));
    let [was, worst, most] = [null, 0, 0];
    for (let s = -90; s <= 90; s += 0.1) {
      const eye = { x: 0.2 * s, y: 1.7, z: s };
      const bright = new Map(nearest(lights, eye).map((l) => [`${l.x} ${l.z}`, l.color[0]]));
      for (const [id, red] of was ?? []) worst = Math.max(worst, Math.abs(red - (bright.get(id) ?? 0)));
      for (const [id, red] of bright) if (was) worst = Math.max(worst, Math.abs(red - (was.get(id) ?? 0)));
      most = Math.max(most, bright.size);
      was = bright;
    }
    assert.equal(most, 4);
    assert.ok(worst < 0.6, `one of them changes by ${worst.toFixed(2)} within ten centimetres`);
  });
});

describe('a fire on the way', () => {
  const at = (adventure, fires, seconds, id) => {
    for (let t = 0; t < seconds; t += DT) fires.step(DT, adventure);
    return fires.size(id);
  };

  it('flares up when it catches, and then burns evenly', () => {
    const adventure = { things: { fires: ['camp'], lamp: 'empty' } };
    const fires = createFires();
    assert.equal(at(adventure, fires, 1, 'bridge'), 0);
    adventure.things.fires = ['camp', 'bridge'];
    let [was, highest, worst] = [0, 0, 0];
    for (let i = 0; i < 180; i++) {
      const size = at(adventure, fires, DT, 'bridge');
      highest = Math.max(highest, size);
      worst = Math.max(worst, Math.abs(size - was));
      was = size;
    }
    assert.ok(highest > 1.3 && highest < 1.8, `${highest}`);
    assert.ok(worst < 0.15, 'it grows from frame to frame');
    assert.ok(Math.abs(was - 1) < 1e-6);
    adventure.things.lamp = 'lit';
    assert.ok(at(adventure, fires, 0.05, 'lamp') < 0.5);
    assert.equal(at(adventure, fires, 5, 'lamp'), 1);
  });

  it('burns from the start in a game that is opened again', () => {
    const fires = createFires();
    assert.equal(at({ things: { fires: ['camp'], lamp: 'empty' } }, fires, 1, 'ruins'), 0);
    assert.equal(at({ things: { fires: ['camp', 'ruins'], lamp: 'lit' } }, fires, DT, 'ruins'), 1);
    assert.equal(at({ things: { fires: ['camp'], lamp: 'empty' } }, fires, DT, 'ruins'), 0, 'and not in a new one');
  });
});

describe('the lamp', () => {
  const table = tableShape();
  const corner = (i) => table.position.slice(i * 3, i * 3 + 3);
  const all = Array.from({ length: table.position.length / 3 }, (_, i) => corner(i));

  it('is not wider or higher than what people bump into', () => {
    const { x, y, z } = places.lamp;
    const solid = world.collidersNear(x, z).find((c) => c.kind === 'cyl' && Math.hypot(c.x - x, c.z - z) < 0.01 && c.y1 > y + 1);
    for (const [px, py, pz] of all) {
      assert.ok(Math.hypot(px, pz) <= solid.r + 0.01, `${Math.hypot(px, pz)} m from its middle`);
      assert.ok(py < solid.y1 - y);
    }
  });

  it('has a cup for each of the three stones, low enough for a hand to reach', () => {
    assert.equal(CUPS.length, places.stones.length);
    for (const [x, y, z] of CUPS) {
      assert.ok(y > 0.6 && y < 1.2);
      assert.ok(Math.hypot(x, z) < 0.6);
      for (const [ox, , oz] of CUPS) if (ox !== x) assert.ok(Math.hypot(x - ox, z - oz) > 0.45, 'the stones have room');
    }
  });

  it('is cold: rime lies on whatever looks up, and only there', () => {
    assert.equal(table.frost.length, all.length);
    table.frost.forEach((frost, i) => {
      const up = table.normal[i * 3 + 1];
      if (up < 0.3) assert.equal(frost, 0);
      if (up > 0.95) assert.ok(frost > 0.4);
    });
  });
});

describe('the bits that fly', () => {
  const flying = (bits) => bits.all.filter((b) => b.left > 0);

  it('fly up from where they were thrown, fall, and are gone in a moment', () => {
    const bits = createBits(random(1));
    bits.throw('chips', { x: 5, y: 10, z: -3 });
    const count = flying(bits).length;
    assert.ok(count >= 8 && count <= 12, `${count} of them`);
    let highest = 0;
    for (let t = 0; t < 1.5; t += DT) {
      bits.step(DT);
      for (const b of flying(bits)) {
        highest = Math.max(highest, b.y - 10);
        assert.ok(Math.hypot(b.x - 5, b.z + 3) < 3, 'they stay near');
      }
    }
    assert.ok(highest > 0.1 && highest < 2);
    assert.equal(flying(bits).length, 0);
  });

  it('are never more than there is room for, and the newest ones count', () => {
    const bits = createBits(random(2));
    for (let i = 0; i < 40; i++) bits.throw('dust', { x: i, y: 0, z: 0 });
    assert.ok(flying(bits).length <= bits.all.length);
    assert.ok(flying(bits).some((b) => Math.abs(b.x - 39) < 1));
  });

  it('stand still while the game does', () => {
    const bits = createBits(random(3));
    bits.throw('chips', { x: 0, y: 0, z: 0 });
    bits.step(DT);
    const before = structuredClone(bits.all);
    bits.step(0);
    assert.deepEqual(bits.all, before);
  });

  it('make a ring where the ground jumps under a wave, right where it is dangerous, along the land', () => {
    const [fall] = [site('waterfall')];
    const wave = { x: fall.x + 8, y: 0, z: fall.z + 20, r: 4, to: 9 };
    const stones = ringStones(wave, world);
    assert.ok(stones.length > 20);
    for (const s of stones) {
      assert.ok(Math.abs(Math.hypot(s.x - wave.x, s.z - wave.z) - 4) < 0.35);
      const over = s.y - world.heightAt(s.x, s.z);
      assert.ok(over > -0.3 && over < 0.6, `${over} m above the ground`);
      assert.ok(world.waterAt(s.x, s.z) < world.heightAt(s.x, s.z) + 0.3, 'none in the river');
    }
    // It gets lower on its way out, and none are left at the end.
    const size = (r) => ringStones({ ...wave, r }, world).reduce((sum, s) => sum + s.size, 0) / ringStones({ ...wave, r }, world).length;
    assert.ok(size(2) > size(6));
    assert.ok(size(8.9) < 0.1);
  });
});

describe('the light of fires after dark', () => {
  const nothing = { stones: ['bridge', 'ruins', 'waterfall'], pebbles: THINGS.pebbles.map((p) => p.id), fires: ['camp'], lamp: 'empty' };
  const always = [...world.castles, ...world.finds].flatMap((b) => b.fires); // of the castles, and the one in the camp
  const after = (dark, things = nothing) => warmLights(places, things, () => 1, { dark, fires: always });
  /** How much of a light falls on something `far` metres beside it and `below` it that faces the way `n`: the sum that src/air.js does. */
  const falls = (light, at, n) => {
    const way = [light.x - at.x, light.y - at.y, light.z - at.z];
    const d = Math.hypot(...way);
    return light.color[0] * Math.max(0, 1 / (1 + (d / light.reach) ** 2) - 0.027) * (0.1 + 0.9 * Math.max(0, (way[0] * n[0] + way[1] * n[1] + way[2] * n[2]) / d));
  };
  const sunOnTheGround = TIMES.afternoon.sun.strength * TIMES.afternoon.from[1];

  it('leaves the day as it is', () => {
    const things = { ...nothing, stones: [], fires: ['camp', 'bridge', 'high'] };
    assert.ok(always.length > 20);
    assert.deepEqual(after(0, things), warmLights(places, things));
    assert.deepEqual(after(0), []);
  });

  it('comes from every fire that burns, and the darker it is, the more', () => {
    assert.equal(after(1).length, always.length);
    assert.equal(after(1, { ...nothing, fires: ['camp', 'bridge', 'high'] }).length, always.length + 2);
    const sum = (dark) => after(dark, { ...nothing, fires: ['camp', 'bridge'] }).reduce((all, l) => all + l.color[0] * l.reach, 0);
    assert.ok(sum(0) < sum(0.3) && sum(0.3) < sum(0.6) && sum(0.6) < sum(1));
  });

  it('lights up the ground around a hearth like day, and leaves the dark to begin a few steps further', () => {
    const fires = after(1, { ...nothing, fires: ['camp', 'bridge'] });
    for (const id of ['camp', 'bridge']) {
      const hearth = places.fires.find((f) => f.id === id);
      const light = fires.find((l) => Math.hypot(l.x - hearth.x, l.z - hearth.z) < 0.5);
      const at = (far) => falls(light, { x: hearth.x + far, y: hearth.y, z: hearth.z }, [0, 1, 0]) / sunOnTheGround;
      assert.ok(at(2) > 0.8, `${id}: ${at(2)} two metres away`);
      assert.ok(at(9) < 0.1, `${id}: ${at(9)} nine metres away`);
    }
  });

  it('falls on the wall that a torch hangs on, not only past it', () => {
    const torches = always.filter((f) => f.out[0] || f.out[1]);
    assert.ok(torches.length > 12);
    const lights = after(1);
    for (const torch of torches) {
      const away = [torch.out[0], 0, torch.out[1]].map((v) => v / Math.hypot(...torch.out)); // from the wall
      const light = lights.find((l) => Math.abs(l.x - torch.x - torch.out[0]) + Math.abs(l.z - torch.z - torch.out[1]) < 1e-6);
      assert.ok(light, 'its light seems to come from a little way out');
      const beside = { x: torch.x + 1.5 * away[2] - 0.4 * away[0], y: torch.y, z: torch.z - 1.5 * away[0] - 0.4 * away[2] };
      assert.ok(falls(light, beside, away) > 0.25 * sunOnTheGround, `only ${falls(light, beside, away)}`);
    }
  });

  it('reaches from the great light down to the land around its castle, but only once it burns, and not by day', () => {
    const lit = { ...nothing, lamp: 'lit' };
    const [x, z] = [places.lamp.x + 60, places.lamp.z + 90]; // on the hill, outside the walls
    const land = { x, y: world.heightAt(x, z), z };
    assert.ok(places.lamp.y - land.y > 40);
    const onTheLand = (dark, things) => after(dark, things).reduce((sum, light) => sum + falls(light, land, [0, 1, 0]), 0);
    const moon = TIMES.night.sun.strength * TIMES.night.from[1];
    assert.ok(onTheLand(1, lit) > 0.4 * moon, `it adds ${onTheLand(1, lit)} to the moon's ${moon}`);
    for (const lamp of ['empty', 'set', 'kindled']) assert.ok(onTheLand(1, { ...nothing, lamp }) < 0.05 * moon, lamp);
    assert.ok(onTheLand(0.5, lit) < onTheLand(1, lit));
    assert.deepEqual(after(0, lit), warmLights(places, lit));
    assert.equal(after(0, lit).length, 1);
  });

  it('shines from up to eight of them at once, and none of them flashes up on the way through a castle', () => {
    let most = 0;
    for (const [id, front, up] of [['lake', 45, 1.7], ['high', 60, 10]]) {
      let was = null;
      for (let s = 0; s <= 60; s += 0.1) {
        const now = new Map(nearest(after(1), spot(id, 10 * Math.sin(s / 9), front - s, up), 8).map((l) => [`${l.x} ${l.y} ${l.z}`, l.color[0]]));
        most = Math.max(most, now.size);
        for (const light of was ? new Set([...was.keys(), ...now.keys()]) : []) {
          const change = Math.abs((was.get(light) ?? 0) - (now.get(light) ?? 0));
          assert.ok(change < 1.1, `${id}: one of them changes by ${change.toFixed(2)} within ten centimetres`);
        }
        was = now;
      }
    }
    assert.equal(most, 8);
  });
});

describe('what is drawn of the adventure', () => {
  const ALL = ['bridge', 'ruins', 'waterfall'];
  const camera = new THREE.PerspectiveCamera();
  let game = null;
  const session = { get adventure() { return game.adventure; } };
  const things = buildThings(world, places, session);
  const see = (name) => things.object.getObjectByName(name);

  /** Some frames of a game, seen from where the player is. */
  function frames(seconds = 0.1) {
    for (let t = 0; t < seconds; t += DT) {
      camera.position.set(game.player.x, game.player.y + 1.7, game.player.z);
      things.update(DT, camera, game.player);
    }
  }
  function open(more, at) {
    game = begin({ from: more && saved(more), at });
    frames();
  }
  /** Whether anything shines around here. */
  const shines = (at, far) => airUniforms.uLamps.value.slice(0, airUniforms.uLampCount.value).some((l, i) => Math.hypot(l.x - at.x, l.z - at.z) < far && airUniforms.uLampColor.value[i].x > 0.5);
  /** Where the small stones of an instanced mesh are. */
  const spots = (mesh) => Array.from({ length: mesh.count }, (_, i) => {
    const matrix = new THREE.Matrix4();
    mesh.getMatrixAt(i, matrix);
    return new THREE.Vector3().setFromMatrixPosition(matrix);
  });
  const beside = (at) => ({ x: at.x + 1.5, y: world.heightAt(at.x + 1.5, at.z), z: at.z });

  it('has a place in the world for everything', () => {
    open();
    things.object.traverse((part) => assert.ok(part.matrixWorld && part.getWorldPosition(new THREE.Vector3()).toArray().every(Number.isFinite), part.name || part.type));
  });

  it('lets smoke rise from the fire of the camp', () => {
    const [smoke, fire] = [see('smoke').position, places.fires.find((f) => f.id === 'camp')];
    assert.ok(Math.hypot(smoke.x - fire.x, smoke.y - fire.y, smoke.z - fire.z) < 0.5, `it is at ${smoke.toArray()}`);
  });

  it('puts a glow around every fire that burns after dark, and around none by day', () => {
    const fires = [...world.castles, ...world.finds].flatMap((b) => b.fires);
    const halos = see('halos');
    const glowing = () => {
      if (!halos.visible) return [];
      const { position, size } = halos.geometry.attributes;
      return Array.from({ length: size.count }, (_, i) => ({ x: position.getX(i), z: position.getZ(i), size: size.getX(i) })).filter((h) => h.size > 0);
    };
    const near = (at) => glowing().find((h) => Math.hypot(h.x - at.x, h.z - at.z) < 0.5);
    const hearth = places.fires.find((f) => f.id === 'bridge');
    open({ fires: ['camp'] });
    assert.deepEqual(glowing(), [], 'by day');
    try {
      airUniforms.uDark.value = 1;
      frames();
      for (const fire of fires) assert.ok(near(fire), `none around the one at ${fire.x}, ${fire.z}`);
      assert.ok(!near(hearth), 'the hearth at the bridge is still cold');
      assert.ok(!near(places.lamp), 'and so is the great lamp');
      open({ fires: ['camp', 'bridge'], stones: ALL, stage: 'lit' });
      assert.ok(near(hearth));
      assert.ok(near(places.lamp).size > 2 * near(hearth).size, 'the great light has the greatest glow');
    } finally {
      airUniforms.uDark.value = 0;
    }
  });

  it('shows each summerstone, and its light, until the player has taken it', () => {
    for (const id of ALL) {
      open({ stones: [] }, beside(stone(id)));
      assert.equal(see(`summerstone ${id}`).visible, true, id);
      assert.ok(shines(stone(id), 0.1), `no light from ${id}`);
      open({ stones: [id] }, beside(stone(id)));
      assert.equal(see(`summerstone ${id}`).visible, false, id);
      assert.ok(!shines(stone(id), 2), `${id} still shines`);
    }
  });

  it('shows the pebbles that are left, and each of them glints', () => {
    const left = () => [see('pebbles').count, see('glints').geometry.drawRange.count];
    open(null);
    assert.deepEqual(left(), [28, 28]);
    open({ pebbles: [1, 2, 3] });
    assert.deepEqual(left(), [25, 25]);
    const one = places.pebbles.find((p) => p.id === 2);
    assert.ok(spots(see('pebbles')).every((p) => apart(p, one) > 1));
  });

  it('lights a hearth on the way when it has caught', () => {
    open({ fires: ['camp', 'bridge'] });
    assert.equal(see('fire bridge').visible, true);
    assert.equal(see('fire bridge').scale.x, 1);
    assert.equal(see('fire waterfall').visible, false);
    game.adventure.things.fires.push('waterfall');
    frames(DT);
    assert.ok(see('fire waterfall').scale.x < 0.3);
    frames(3);
    assert.ok(Math.abs(see('fire waterfall').scale.x - 1) < 0.01);
  });

  it('puts the stones into the lamp, and lets it burn like a star over the valley', () => {
    const lamp = () => ({ stones: see('in the lamp').visible, flame: see('great flame').visible, star: see('star').visible });
    open({ stones: ALL });
    assert.deepEqual(lamp(), { stones: false, flame: false, star: false });
    open({ stones: ALL, stage: 'set' });
    assert.deepEqual(lamp(), { stones: true, flame: false, star: false });
    open({ stones: ALL, stage: 'done' });
    assert.deepEqual(lamp(), { stones: true, flame: true, star: true });
    assert.equal(see('great flame').scale.x, 1);
  });

  describe('in the lake castle', () => {
    const lit = { stage: 'done', stones: ALL };
    const inside = spot('lake', 4, 30);

    it('swings the leaves of the gate as far as the adventure says', () => {
      const turned = () => world.gate.leaves.map((leaf, i) => Math.round(((leaf.yaw - see(`leaf ${i}`).rotation.y) * leaf.side * 180) / Math.PI) + 0);
      open({}, spot('lake', 0, 42));
      assert.deepEqual(turned(), [0, 0]);
      open({ said: ['welcome'] }, inside);
      assert.deepEqual(turned(), [0, 80]);
      open(lit, inside);
      assert.deepEqual(turned(), [90, 90]);
      world.gate.leaves.forEach((leaf, i) => assert.ok(apart(leaf, see(`leaf ${i}`).position) < 1e-6 && see(`leaf ${i}`).position.y === leaf.y));
    });

    it('has the wardrobes in the gateway until the light burns, and out in the yard after that', () => {
      const where = () => ['in', 'out'].filter((place) => see(`wardrobes ${place}`).visible);
      open({ said: ['welcome'] }, inside);
      assert.deepEqual(where(), ['in']);
      open(lit, inside);
      assert.deepEqual(where(), ['out']);
    });

    it('shows everybody where the adventure has them, looking the way they stand', () => {
      for (const [more, when] of [[{ said: ['welcome'] }, 'dark'], [lit, 'lit']]) {
        open(more, inside);
        for (const p of places.people) {
          const drawn = see(p.id);
          assert.equal(drawn.visible, true, p.id);
          assert.ok(drawn.position.distanceTo(new THREE.Vector3(p[when].x, p[when].y, p[when].z)) < 1e-6, `${p.id} while it is ${when}`);
          assert.ok(Math.abs(Math.sin((drawn.rotation.y - p[when].yaw) / 2)) < 1e-6, `${p.id} looks another way`);
        }
      }
    });

    it('does not draw them for somebody far away', () => {
      open({ said: ['welcome'] }, places.stones[1]);
      for (const { id } of PEOPLE) assert.equal(see(id).visible, false, id);
    });

    it('lets their heads turn to the player', () => {
      const { x, y, z, yaw } = places.people.find((p) => p.id === 'marrow').dark;
      const heads = [0.6, -0.6].map((turn) => {
        open({ said: ['welcome'] }, { x: x - Math.sin(yaw + turn) * 1.6, y, z: z - Math.cos(yaw + turn) * 1.6 });
        frames(2);
        return see('marrow').getObjectByName('head').rotation.y;
      });
      assert.ok(heads[0] > 0.4 && heads[1] < -0.4, `${heads}`);
    });

    it('has the hat on Pip while it is dark, and on the small one asleep by the gate afterwards', () => {
      const wears = () => ['pip in a hat', 'pip without a hat', 'asleep in a hat'].filter((name) => see(name).visible);
      open({ said: ['welcome'] }, inside);
      assert.deepEqual(wears(), ['pip in a hat']);
      open(lit, inside);
      assert.deepEqual(wears(), ['pip without a hat', 'asleep in a hat']);
      assert.ok(apart(see('asleep in a hat').position, spot('lake', ...SLEEPER.at)) < 1e-6);
    });
  });

  it('throws chips off one of the stone folk, on the side of the player, where nothing hides them', () => {
    open({ stones: [] }, places.gate);
    for (const [size, high] of [['small', 1.1], ['man', 1.9], ['big', 3.3]]) {
      const foe = game.adventure.folk.all.find((f) => f.k.size === size);
      const player = { x: foe.x + 2, y: foe.y, z: foe.z, eye: 1.7, yaw: Math.PI / 2 };
      things.happened([{ what: 'hit', foe: foe.id, bite: 1, soft: true, x: foe.x, z: foe.z }], player);
      things.update(DT, camera, player);
      const chips = spots(see('bits'));
      assert.ok(chips.length >= 8, size);
      for (const p of chips) {
        const out = p.x - foe.x;
        assert.ok(out > 0.9 * foe.k.radius && out < foe.k.radius + 0.4, `${size}: ${out.toFixed(2)} m out`);
        assert.ok(p.y > foe.y + 0.3 * high && p.y < foe.y + 0.8 * high, `${size}: ${(p.y - foe.y).toFixed(2)} m up`);
      }
      frames(1.5);
      assert.equal(see('bits').visible, false);
    }
  });

  it('throws warm chips where a blow goes in, and dust where it meets a hard shell', () => {
    open({ stones: [] }, places.gate);
    const big = game.adventure.folk.all.find((f) => f.k.size === 'big');
    const warmth = (soft) => {
      things.happened([{ what: 'hit', foe: big.id, bite: 1, soft, x: big.x, z: big.z }], game.player);
      frames(DT);
      const warm = see('bits').geometry.attributes.warm.array.slice(0, see('bits').count);
      frames(1.5);
      return warm.reduce((sum, w) => sum + w, 0) / warm.length;
    };
    assert.equal(warmth(true), 1);
    assert.equal(warmth(false), 0);
  });

  it('does no harm when somebody is hit who is not there any more', () => {
    open({ stones: [] });
    things.happened([{ what: 'hit', foe: 'nobody', x: 0, z: 0 }, { what: 'something new' }], game.player);
    frames();
    assert.equal(see('bits').visible, false);
  });

  it('lets the ground jump where a wave runs, and only then', () => {
    open({ stones: [] }, places.gate);
    assert.equal(see('ring').visible, false);
    const { x, y, z } = game.player;
    const wave = { x, y, z, r: 4, to: 9.5, v: 9 };
    game.adventure.folk.fight.waves.push(wave);
    frames(DT);
    assert.ok(see('ring').count > 20);
    game.adventure.folk.fight.waves.length = 0;
    frames(DT);
    assert.equal(see('ring').visible, false);
  });

  it('is as bright as ever in another game, whatever the light of the lamp was doing in the last one', () => {
    game = { player: { ...places.perch, eye: 1.7 }, adventure: { things: { stones: ALL, pebbles: [], fires: ['camp'], keeper: 'stairs', sword: 'down', lamp: 'lit', gate: [90, 90], people: 'lit' }, folk: { fight: { waves: [] }, all: [] }, lit: 4 } };
    frames(DT);
    assert.ok(airUniforms.uGloom.value > 0.1);
    open(null);
    assert.equal(airUniforms.uGloom.value, 0);
    assert.equal(airUniforms.uDawn.value.w, 0);
  });

  it('has a sword that is hot as long as the player carries the stones or has yet to light the lamp, and cold afterwards', () => {
    const glow = (more) => {
      open(more);
      const { hand, update } = buildHand(camera, session);
      for (let t = 0; t < 5; t += DT) update(DT, game.player);
      return Math.round(hand.glow);
    };
    assert.equal(glow({ stones: ['ruins'] }), 1);
    assert.equal(glow({ stones: ALL, stage: 'set' }), 3);
    assert.equal(glow({ stones: ALL, stage: 'done' }), 0);
  });
});
