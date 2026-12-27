// Checks on the things of the adventure as they are drawn: the hand with the sword, the keeper, and the light of all that is warm.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { random } from '../src/world/noise.js';
import { THINGS } from '../src/quest/places.js';
import { BLOWS as FIGHT } from '../src/quest/fight.js';
import { createHand, HOLD } from '../src/things/hand.js';
import { createGaze, keeperShape, JOINTS, PART } from '../src/things/keeper.js';
import { nearest, warmLights } from '../src/things/lights.js';
import { LONG } from '../src/things/sword.js';
import { createPlayer, stepPlayer } from '../src/player.js';
import { apart, DT, places, world } from './valley.js';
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
});
