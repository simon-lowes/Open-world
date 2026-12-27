// Checks on the light that rolls over the valley at the end of the adventure.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { LEDGE, CASTLES } from '../src/layout.js';
import { DAWN, dawn } from '../src/dawn.js';

const at = (t) => dawn(t);
const times = (from, to, n = 400) => Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

describe('the light at the end', () => {
  it('is not there before the lamp is lit, and leaves the daylight as it was', () => {
    for (const t of [-1, 0, DAWN.end, DAWN.end + 1000]) {
      const { gloom, strength } = at(t);
      assert.deepEqual([gloom, strength], [0, 0], `at ${t} s`);
    }
  });

  it('first draws in the daylight, and only then breaks out', () => {
    let last = 0;
    for (const t of times(0, DAWN.breath)) {
      const { gloom, radius, strength } = at(t);
      assert.ok(gloom >= last - 1e-9, 'it gets darker all the time');
      assert.equal(radius, 0);
      assert.equal(strength, 0);
      last = gloom;
    }
    assert.ok(last > 0.99);
    assert.ok(at(DAWN.breath + 0.05).strength > 0.5, 'and breaks out in a moment');
  });

  it('runs outward, faster and faster', () => {
    let [was, speed] = [0, 0];
    for (const t of times(DAWN.breath + 0.02, DAWN.end - 0.1)) {
      const { radius } = at(t);
      assert.ok(radius > was, `at ${t} s`);
      assert.ok(radius - was >= speed - 1e-6);
      if (was) speed = radius - was;
      was = radius;
    }
  });

  it('can be followed with the eyes: slow in the courts, then over the valley to the ledge in a few seconds', () => {
    const high = CASTLES.find((c) => c.id === 'high');
    const whenAt = (metres) => times(DAWN.breath, DAWN.end, 4000).find((t) => at(t).radius >= metres) - DAWN.breath;
    assert.ok(whenAt(60) > 0.5 && whenAt(60) < 1.5, `the edge of the castle after ${whenAt(60)} s`);
    const ledge = whenAt(Math.hypot(LEDGE.x - high.x, LEDGE.z - high.z));
    assert.ok(ledge > 4.5 && ledge < 8, `the ledge after ${ledge} s`);
  });

  it('has reached the last mountain and the sky before the gloom is taken off', () => {
    assert.ok(at(DAWN.end - 0.01).radius > 12500);
  });

  it('never jumps', () => {
    const step = 1 / 120;
    for (const t of times(-0.1, DAWN.end + 0.1, 4000)) {
      const [a, b] = [at(t), at(t + step)];
      if (t > DAWN.breath - step && t <= DAWN.breath + 0.1) continue; // it breaks out in a moment
      if (t > DAWN.end - step && t <= DAWN.end) continue; // the wave is over the horizon, so nobody sees the gloom go
      assert.ok(Math.abs(a.gloom - b.gloom) < 0.03, `gloom at ${t}`);
      assert.ok(Math.abs(a.strength - b.strength) < 0.05, `strength at ${t}: ${a.strength} ${b.strength}`);
    }
  });
});
