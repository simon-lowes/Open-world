// Checks on the player's eyes: where they are, how near they can look, and what a blow does to them.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { CAMERA } from '../src/config.js';
import { createView } from '../src/view.js';

const DT = 1 / 60;
const player = (more) => ({ x: 3, y: 10, z: -4, eye: 1.7, yaw: 0.5, pitch: -0.1, wading: false, clearance: 5, ...more });

function open(options) {
  const camera = {
    near: CAMERA.near, changes: 0, at: [], turn: [],
    position: { set: (...v) => (camera.at = v) },
    rotation: { set: (...v) => (camera.turn = v) },
    updateProjectionMatrix: () => camera.changes++,
    updateMatrixWorld() {},
  };
  return { camera, view: createView(camera, options) };
}

describe('the view', () => {
  it('is from the player’s eyes, the way they look', () => {
    const { camera, view } = open();
    view.place(DT, player());
    assert.deepEqual(camera.at, [3, 11.7, -4]);
    assert.deepEqual(camera.turn.map((v) => v + 0), [-0.1, 0.5, 0]);
  });

  it('can see things close by when there are any', () => {
    const { camera, view } = open();
    const near = (...what) => {
      view.place(DT, ...what);
      return camera.near;
    };
    assert.equal(near(player()), CAMERA.near);
    assert.equal(near(player({ wading: true })), CAMERA.nearClose);
    assert.equal(near(player({ clearance: 1 })), CAMERA.nearClose);
    assert.equal(near(player(), { others: [{ x: 30, z: 0 }, { x: 4.5, z: -3 }] }), CAMERA.nearClose);
    assert.equal(near(player(), { others: [{ x: 30, z: 0 }] }), CAMERA.near);
    const { changes } = camera;
    near(player());
    assert.equal(camera.changes, changes, 'nothing to work out again');
  });

  /** The most that the view turns after a blow from this side: up, and with its left ear down. */
  function blow(from, options) {
    const { camera, view } = open(options);
    view.kick(from);
    let [up, over, passed] = [0, 0, 0];
    for (let t = 0; t < 1; t += DT) {
      view.place(DT, player());
      const [a, b] = [camera.turn[0] + 0.1, camera.turn[2]];
      if (Math.abs(a) > Math.abs(up)) up = a;
      if (Math.abs(b) > Math.abs(over)) over = b;
      if (Math.abs(a) + Math.abs(b) > 1e-6) passed = t;
    }
    return { up: (up * 180) / Math.PI, over: (over * 180) / Math.PI, passed };
  }

  it('jolts after a blow, away from it, and is still again soon', () => {
    const ahead = blow(0);
    assert.ok(ahead.up > 1.5 && ahead.up < 3 && Math.abs(ahead.over) < 0.2, JSON.stringify(ahead));
    assert.ok(blow(Math.PI).up < -1.5, 'from behind');
    assert.ok(blow(Math.PI / 2).over < -1.5, 'from the left');
    assert.ok(blow(-Math.PI / 2).over > 1.5, 'from the right');
    assert.ok(ahead.passed < 0.25, `after ${ahead.passed} s`);
  });

  it('sinks to the ground with a player who has gone cold, but not into it', () => {
    const { camera, view } = open();
    view.place(DT, player(), { dark: 1 });
    assert.ok(camera.at[1] < 11.2 && camera.at[1] > 10.5, `at ${camera.at[1]}`);
    view.place(DT, player(), { dark: 0 });
    assert.equal(camera.at[1], 11.7);
  });

  it('stays still for people who do not like such things', () => {
    const { up, over } = blow(0.7, { steady: () => true });
    assert.ok(up === 0 && over === 0);
    const { camera, view } = open({ steady: () => true });
    view.place(DT, player(), { dark: 1 });
    assert.equal(camera.at[1], 11.7);
  });
});
