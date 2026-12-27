// Checks on how the player's eyes turn to whoever begins to talk: so far that the face shows above the words, and no further.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { bearing, turnBetween } from '../src/angles.js';
import { createAttention } from '../src/attend.js';

const DT = 1 / 60;
const deg = 180 / Math.PI;
const FACE = { x: 0, y: 1.2, z: 0 };
const talk = (face = FACE) => ({ name: 'Tallow', text: 'Mind the stone.', answers: [], face });

/** Somebody who stands `far` from the face, in this direction from it, and looks `side` degrees past it and `up` from the horizon. */
function someone({ far = 2.2, from = 30, side = 0, up = 0 }) {
  const [x, z] = [far * Math.sin(from / deg), far * Math.cos(from / deg)];
  const look = { yaw: bearing(x, z, FACE.x, FACE.z) + side / deg, pitch: up / deg };
  return { look, player: { x, y: 0, z, eye: 1.7, ...look } };
}
/** Lets time pass, as the page does. */
function pass({ look, player }, attention, seconds, now, each = () => {}) {
  for (let t = 0; t < seconds; t += DT) {
    Object.assign(player, look);
    each(t);
    attention.step(DT, player, now);
  }
}
/** Where the face is in the view, in degrees from its middle: to the left, and up. */
const seen = ({ look, player }) => ({
  side: turnBetween(look.yaw, bearing(player.x, player.z, FACE.x, FACE.z)) * deg,
  up: (Math.atan2(FACE.y - player.y - player.eye, Math.hypot(player.x - FACE.x, player.z - FACE.z)) - look.pitch) * deg,
});

describe('the eyes of the player', () => {
  it('turn to whoever begins to talk, until the face is in the upper middle of the view', () => {
    for (const far of [1.2, 2.2, 3.4]) {
      for (const from of [0, 100, 250]) {
        for (const side of [-170, -60, 0, 25, 179]) {
          for (const up of [-50, 0, 40]) {
            const who = someone({ far, from, side, up });
            pass(who, createAttention(who.look), 0.8, talk());
            const face = seen(who);
            assert.ok(Math.abs(face.side) < 15 && face.up > 3 && face.up < 16, `${JSON.stringify({ far, from, side, up })}: ${JSON.stringify(face)}`);
          }
        }
      }
    }
  });

  it('go the short way round, and gently', () => {
    const who = someone({ side: 170 });
    let [fastest, before] = [0, who.look.yaw];
    pass(who, createAttention(who.look), 1, talk(), () => {
      fastest = Math.max(fastest, Math.abs(who.look.yaw - before));
      assert.ok(who.look.yaw <= before, 'back and forth');
      before = who.look.yaw;
    });
    assert.ok(fastest * deg < 9, `${fastest * deg} degrees in one frame`);
  });

  it('stay where they are when the face shows well already', () => {
    const who = someone({ side: 10, up: -22 });
    const { yaw, pitch } = who.look;
    pass(who, createAttention(who.look), 1, talk());
    assert.deepEqual(who.look, { yaw, pitch });
  });

  it('leave the player free to look around, even on the way', () => {
    const [calm, busy] = [someone({ side: 60 }), someone({ side: 60 })];
    pass(calm, createAttention(calm.look), 1, talk());
    pass(busy, createAttention(busy.look), 1, talk(), (t) => t < 0.2 && (busy.look.yaw += 0.01));
    assert.ok(busy.look.yaw > calm.look.yaw + 0.1);
  });

  it('turn once for each talk, not for each box of it', () => {
    const who = someone({ side: 60 });
    const attention = createAttention(who.look);
    pass(who, attention, 1, talk());
    who.look.yaw += 1;
    const { yaw } = who.look;
    pass(who, attention, 1, { ...talk(), text: 'The next box.' });
    assert.equal(who.look.yaw, yaw);
    pass(who, attention, 0.1, null);
    pass(who, attention, 1, talk());
    assert.ok(who.look.yaw < yaw - 0.5, 'the next talk');
  });

  it('do not turn to somebody without a face, and not for people who do not like such things', () => {
    for (const [now, options] of [[talk(null), {}], [null, {}], [talk(), { steady: () => true }]]) {
      const who = someone({ side: 60 });
      const { yaw } = who.look;
      pass(who, createAttention(who.look, options), 1, now);
      assert.equal(who.look.yaw, yaw);
    }
  });
});
