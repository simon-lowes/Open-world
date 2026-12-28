// Checks on the four times of day: what each of them gives to the land, the sky and the water.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SUN_DIR } from '../src/config.js';
import { START, TIMES } from '../src/times.js';

const { morning, afternoon, evening, night } = TIMES;
const deg = 180 / Math.PI;
const bearing = ([x, , z]) => ((Math.atan2(x, -z) * deg) + 360) % 360;
const height = ([, y]) => Math.asin(y) * deg;
const bright = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/** The light that falls on something that faces the way `n`, once from the sun or the moon, and once from the sky. */
function fallsOn({ from, sun, sky }, n) {
  const straight = (sun.strength * Math.max(0, n[0] * from[0] + n[1] * from[1] + n[2] * from[2])) / Math.PI;
  const up = 0.5 + 0.5 * n[1];
  return [sun.color.map((c) => c * straight), sky.above.map((c, i) => ((c * up + sky.below[i] * (1 - up)) * sky.strength) / Math.PI)];
}
const onTheGround = (time) => bright(fallsOn(time, [0, 1, 0]).reduce((a, b) => a.map((v, i) => v + b[i])));

describe('the four times of day', () => {
  it('begins in the afternoon, in the light that the valley has always had', () => {
    assert.equal(START, 'afternoon');
    assert.deepEqual(Object.keys(TIMES), ['morning', 'afternoon', 'evening', 'night']);
    assert.deepEqual(afternoon.from, SUN_DIR);
    assert.deepEqual([afternoon.sun, afternoon.sky], [
      { color: [1, 0.83, 0.61], strength: 4.3 },
      { above: [0.58, 0.74, 1], below: [0.42, 0.36, 0.26], strength: 1.6 },
    ]);
    const { uAirSky, uAirSun, uSkyHigh, uSkyLow, uCloudSun, uSunlight, uSkylight, uCloudShade, uStars, uDark } = afternoon.shown;
    assert.deepEqual({ uAirSky, uAirSun, uSkyHigh, uSkyLow, uCloudSun, uSunlight, uSkylight, uCloudShade, uStars, uDark }, {
      uAirSky: [0.5, 0.66, 0.87], uAirSun: [1.35, 0.98, 0.62], uSkyHigh: [0.035, 0.14, 0.48], uSkyLow: [0.08, 0.31, 0.82],
      uCloudSun: [3.6, 2.1, 0.8], uSunlight: [1.4, 1.16, 0.85], uSkylight: [0.23, 0.3, 0.4], uCloudShade: 0.55, uStars: 0, uDark: 0,
    });
  });

  it('says the same things about each of them, in numbers that make sense', () => {
    const form = (v) => (typeof v === 'number' ? 'number' : Array.isArray(v) ? v.map(form) : Object.fromEntries(Object.entries(v).map(([k, w]) => [k, form(w)])));
    const numbers = (v) => (typeof v === 'number' ? [v] : Object.values(v).flatMap(numbers));
    for (const [id, time] of Object.entries(TIMES)) {
      assert.deepEqual(form(time), form(afternoon), id);
      const { from, ...rest } = time;
      assert.ok(numbers(rest).every((v) => v >= 0 && v < 100), `${id} holds something odd`);
      assert.ok(Math.abs(Math.hypot(...from) - 1) < 1e-9, `the light of the ${id} comes from ${from}`);
    }
  });

  it('lets the sun rise in the east, and go down in the west', () => {
    assert.ok(bearing(morning.from) > 80 && bearing(morning.from) < 150, `in the morning it stands at ${bearing(morning.from)}`);
    assert.ok(bearing(evening.from) > 270 && bearing(evening.from) < 335, `in the evening it stands at ${bearing(evening.from)}`);
    assert.ok(height(morning.from) > 24 && height(morning.from) < 45, 'the morning sun has climbed over the mountains');
    assert.ok(height(evening.from) > 5 && height(evening.from) < 16, 'the evening sun is about to go down behind them');
    assert.ok(height(night.from) > 20, 'the moon shines down into the valley');
  });

  it('grows darker towards the night, but never too dark to find the way', () => {
    const [m, a, e, n] = [morning, afternoon, evening, night].map(onTheGround);
    assert.ok(m > 0.8 * a && m < 1.25 * a, `the morning is as bright as the day: ${m} and ${a}`);
    assert.ok(e < 0.75 * a && e > 0.25 * a, `the evening is darker: ${e} and ${a}`);
    assert.ok(n < 0.65 * e && n > 0.1 * a, `and the night darker still: ${n}, ${e} and ${a}`);
    const inShade = (time) => bright(fallsOn(time, [0, 1, 0])[1]);
    assert.ok(inShade(night) > 0.05 * a, `where the moon does not shine it is still not black: ${inShade(night)}`);
    assert.ok(inShade(evening) > 0.16 * a, `and most of the valley lies in the shade in the evening: ${inShade(evening)}`);
  });

  it('gives water the same light as solid ground', () => {
    for (const [id, { sun, sky, shown }] of Object.entries(TIMES)) {
      sun.color.forEach((c, i) => {
        const straight = (c * sun.strength) / Math.PI;
        assert.ok(Math.abs(shown.uSunlight[i] / straight - 1.02) < 0.04, `${id}, straight: ${shown.uSunlight} and ${sun.color.map((v) => (v * sun.strength) / Math.PI)}`);
        const open = (sky.above[i] * sky.strength) / Math.PI;
        assert.ok(Math.abs(shown.uSkylight[i] / open - 0.785) < 0.04, `${id}, from the sky: ${shown.uSkylight} and ${sky.above.map((v) => (v * sky.strength) / Math.PI)}`);
      });
    }
  });

  it('lets fires and stars shine only once it is dark', () => {
    assert.deepEqual([morning, afternoon].map((t) => [t.shown.uStars, t.shown.uDark]), [[0, 0], [0, 0]]);
    assert.equal(night.shown.uStars, 1);
    assert.equal(night.shown.uDark, 1);
    assert.ok(evening.shown.uDark > 0.3 && evening.shown.uDark < 1, 'in the evening the first windows glow');
  });
});
