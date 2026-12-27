// Checks on how the stone folk get about: to the player over open ground, along the player's prints, and not into water.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createPlayer, stepPlayer } from '../src/player.js';
import { createLegs } from '../src/quest/legs.js';
import { createRoads } from '../src/quest/roads.js';
import { box, keys, makeWorld } from './yard.js';

const DT = 1 / 60;
const SMALL = { radius: 0.4, height: 1.1 };
const BIG = { radius: 1.15, height: 3.3 };
const flat = makeWorld();
const at = (x, z, y = 0) => ({ x, y, z });
const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** The player goes to each place in turn and then stands still, and one of the folk follows at this pace. */
function chase(world, { from, points = [], home, size = SMALL, pace = 3, seconds = 30, laid = [], each = () => {} }) {
  const roads = createRoads(world, laid);
  const legs = createLegs(world, roads);
  const player = Object.assign(createPlayer(world, from), from);
  const leg = legs.add({ ...home, ...size });
  let next = 0;
  let lost = 0; // seconds without knowing a way
  for (let t = 0; t < seconds; t += DT) {
    const goal = points[next];
    if (goal) player.yaw = Math.atan2(player.x - goal.x, player.z - goal.z);
    stepPlayer(player, keys({ forward: goal ? 1 : 0 }), DT, world);
    if (goal && apart(player, goal) < 0.4) next++;
    legs.begin(DT, player);
    const way = legs.way(leg, player, DT);
    if (!way) lost += DT;
    else assert.ok(Math.abs(Math.hypot(...way) - 1) < 1e-9, 'the way has length 1');
    const near = apart(leg.body, player) < leg.body.radius + 1;
    legs.step(leg, way && !near ? way[0] * pace : 0, way && !near ? way[1] * pace : 0, false, DT);
    each({ player, body: leg.body, t });
  }
  assert.equal(next, points.length, 'the player got everywhere');
  return { player, body: leg.body, leg, lost, legs };
}

const reached = ({ player, body }, slack = 1.5) => assert.ok(apart(player, body) < body.radius + slack && Math.abs(player.y - body.y) < 1, `ends ${apart(player, body).toFixed(1)} m off, ${(body.y - player.y).toFixed(1)} up`);

describe('the way to the player', () => {
  it('is straight over open ground', () => {
    let detour = 0;
    const end = chase(flat, { from: at(0, 0), home: at(9, -12), seconds: 8, each: ({ body }) => (detour = Math.max(detour, Math.abs(body.x * 12 + body.z * 9) / 15)) });
    reached(end);
    assert.ok(detour < 0.3, `${detour} m beside the straight line`);
  });

  it('goes round a wall in the prints of the player', () => {
    const walled = makeWorld(() => 0, { colliders: [box(-9, 0, 20, 0.5, 5)] });
    const end = chase(walled, { from: at(0, 3), points: [at(13, 6), at(13, -6), at(0, -6)], home: at(-3, 6) });
    reached(end);
    assert.equal(end.leg.stuck, 0, 'without running into anything');
  });

  it('starts where it last saw the player, however far off that was', () => {
    const corner = makeWorld(() => 0, { colliders: [box(0, -20, 0.3, 29, 5)] });
    reached(chase(corner, { from: at(-1, 9.6), points: [at(2, 9.6), at(2, -8)], home: at(-15, 9), seconds: 20 }));
  });

  it('climbs what the player has climbed', () => {
    const steps = Array.from({ length: 10 }, (_, i) => box(0, -5 - i * 0.4 - 6, 2, 6, 0.3 * (i + 1)));
    const world = makeWorld(() => 0, { colliders: [...steps, box(-3, -8, 0.3, 9, 6), box(3, -8, 0.3, 9, 6)] });
    const end = chase(world, { from: at(0, 0), points: [at(0, -14)], home: at(4, 5), seconds: 20 });
    assert.ok(end.player.y > 2.9, `the player stands ${end.player.y} m up`);
    reached(end);
  });

  it('leads along a road that was laid beforehand', () => {
    const walled = makeWorld(() => 0, { colliders: [box(-9, 0, 20, 0.5, 5)] });
    const laid = [{ start: at(0, 6), points: [at(13, 6), at(13, -6), at(0, -6)] }];
    reached(chase(walled, { from: at(0, -7), home: at(0, 7), laid }));
  });

  it('ends on the bank when the player is in the water, and goes on when the player comes out', () => {
    const river = makeWorld((x, z) => Math.max(-0.8, Math.min(0, (Math.abs(z) - 6) * 0.5)), { waterAt: (x, z) => (Math.abs(z) < 7 ? -0.1 : -Infinity) });
    const laid = [{ start: at(-15, 9), points: [at(15, 9)] }];
    const dry = ({ body }) => assert.ok(-0.1 - body.y < 0.13, 'stands in the water');
    const wading = chase(river, { from: at(0, 12), points: [at(0, 0)], home: at(8, 12), laid, seconds: 15, each: dry });
    assert.ok(wading.body.z > 5 && Math.abs(wading.body.x) < 3, `waits at ${wading.body.x.toFixed(1)}, ${wading.body.z.toFixed(1)}`);
    assert.equal(wading.body.sunk, false);
    reached(chase(river, { from: at(0, 12), points: [at(0, 0), at(0, 11)], home: at(8, 12), laid, seconds: 20, each: dry }));
  });

  it('is unknown when nothing leads there', () => {
    const moat = makeWorld((x, z) => (Math.hypot(x, z) > 6 && Math.hypot(x, z) < 20 ? -3 : 0), { waterAt: (x, z) => (Math.hypot(x, z) < 21 && Math.hypot(x, z) > 5.5 ? -0.1 : -Infinity) });
    const end = chase(moat, { from: at(0, 0), home: at(60, 0), seconds: 4 });
    assert.ok(end.lost > 3.5, 'there is no way');
    assert.ok(apart(end.body, at(60, 0)) < 0.1, 'so it stays where it is');
  });

  it('is found again by one that was caught behind something', () => {
    // A pocket of three walls lies between them: walking straight leads into it only when it is not seen in time.
    const pocket = makeWorld(() => 0, { colliders: [box(0, -4, 3, 0.2, 5), box(-3, -2, 0.2, 2, 5), box(3, -2, 0.2, 2, 5)] });
    const laid = [{ start: at(0, 2), points: [at(5, 2), at(5, -7), at(0, -7)] }];
    reached(chase(pocket, { from: at(0, -8), home: at(0, -3), laid, seconds: 20 }));
  });

  it('is too narrow for a big one where only small ones get through', () => {
    const gate = makeWorld(() => 0, { colliders: [box(-6, 0, 5.2, 0.3, 5), box(6, 0, 5.2, 0.3, 5)] }); // 1.6 m wide
    const laid = [{ start: at(0, 5), points: [at(0, -5)] }];
    reached(chase(gate, { from: at(0, -6), home: at(0, 6), laid }));
    const big = chase(gate, { from: at(0, -6), home: at(0, 6), laid, size: BIG });
    assert.ok(big.body.z > 1, 'the big one stays outside');
  });
});

describe('how far one is behind', () => {
  it('is measured along the way', () => {
    const walled = makeWorld(() => 0, { colliders: [box(-9, 0, 20, 0.5, 5)] });
    const roads = createRoads(walled, [{ start: at(0, 6), points: [at(13, 6), at(13, -6), at(0, -6)] }]);
    const legs = createLegs(walled, roads);
    const player = Object.assign(createPlayer(walled, at(0, -6)), at(0, -6));
    const leg = legs.add({ ...at(0, 6), ...SMALL });
    for (let i = 0; i < 30; i++) {
      legs.begin(DT, player);
      legs.way(leg, player, DT);
    }
    assert.ok(legs.behind(leg, player) > 28 && legs.behind(leg, player) < 45, `${legs.behind(leg, player)} m for a way of 38`);
  });
});

describe('the steps', () => {
  it('pick up speed, but a shove works at once', () => {
    const legs = createLegs(flat, createRoads(flat));
    const [one, other] = [legs.add({ ...at(0, 0), ...SMALL }), legs.add({ ...at(5, 0), ...SMALL })];
    legs.step(one, 0, -5, false, DT);
    legs.step(other, 0, -5, true, DT);
    assert.ok(one.body.speed < 1.5, `${one.body.speed} m/s after the first moment`);
    assert.ok(other.body.speed > 4.5, `${other.body.speed} m/s after a shove`);
  });

  it('go where they are asked to, whichever way the body looks', () => {
    const legs = createLegs(flat, createRoads(flat));
    for (const yaw of [0, 1, 2.5, -2]) {
      const leg = legs.add({ ...at(0, 0), ...SMALL, yaw });
      for (let i = 0; i < 60; i++) legs.step(leg, 3, 1.5, false, DT);
      assert.ok(Math.abs(leg.body.vx - 3) < 0.05 && Math.abs(leg.body.vz - 1.5) < 0.05, `${leg.body.vx}, ${leg.body.vz}`);
      assert.equal(leg.body.yaw, yaw);
    }
  });
});
