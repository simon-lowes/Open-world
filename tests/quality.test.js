// Plays the quality control against pretend computers: it has to settle on a picture that runs smoothly, and stay there.

import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { createQuality, STEPS } from '../src/quality.js';

/**
 * Run for some seconds on a computer that needs `full` seconds to draw the richest picture, on a screen that shows a new
 * one every `pace` seconds. Returns the step for every second of play.
 */
function play({ full, pace = 1 / 60, seconds = 120, hiccups = false }) {
  let pixels = 1;
  let plants = 1;
  let tier = STEPS[0];
  const renderer = { setPixelRatio: (n) => (pixels = n * n), setSize() {} };
  const quality = createQuality(renderer, (n, t) => {
    plants = n;
    tier = t;
  });
  quality.apply();
  const steps = [];
  for (let time = 0, frame = 0; time < seconds; frame++) {
    let took = full * (0.75 * pixels + 0.25 * plants);
    if (hiccups && frame % 200 === 150) took += 0.2;
    const shown = Math.max(1, Math.ceil(took / pace - 0.02)) * pace;
    quality.frame(shown);
    time += shown;
    steps[Math.floor(time)] = quality.step;
  }
  return { steps, quality, tier };
}

describe('quality', () => {
  before(() => Object.assign(globalThis, { innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1 }));

  it('stays richest on a fast computer, even with a hiccup now and then', () => {
    const { steps, tier } = play({ full: 0.008, hiccups: true });
    assert.equal(Math.max(...steps.filter(Number.isFinite)), 0);
    assert.deepEqual([tier.shadows, tier.effects], [2048, 1]);
  });

  it('finds a smooth picture on a slow computer, and stops changing', () => {
    for (const full of [0.02, 0.028, 0.04]) {
      const { steps, quality, tier } = play({ full });
      assert.ok(quality.frameTime < 1 / 45, `${full}: ${(1 / quality.frameTime).toFixed(0)} frames a second at step ${quality.step}`);
      assert.equal(new Set(steps.slice(60)).size, 1, `${full}: still changing after a minute`);
      assert.equal(tier, STEPS[quality.step]);
    }
  });

  it('goes as low as it can on a very slow computer', () => {
    const { quality, tier } = play({ full: 0.2 });
    assert.equal(quality.step, 4);
    assert.deepEqual([tier.shadows, tier.effects], [1024, 0]);
  });

  it('keeps the rich picture when the browser itself holds back to 30 frames a second', () => {
    const { steps, quality, tier } = play({ full: 0.012, pace: 1 / 30 });
    assert.equal(quality.step, 0);
    assert.equal(Math.max(...steps.slice(30)), 0);
    assert.deepEqual([tier.shadows, tier.effects], [2048, 1]);
  });
});
