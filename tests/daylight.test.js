// Checks on how the light of a time of day reaches everything that is drawn.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { airUniforms } from '../src/air.js';
import { createDaylight } from '../src/daylight.js';
import { covered, START, TIMES } from '../src/times.js';
import { falling, MIST, mistAt, WEATHERS } from '../src/weather.js';
import * as THREE from '../vendor/three/three.module.js';

/** A small patch of land that notes from where it was asked to be lit. */
function setUp() {
  const asked = [];
  const told = [];
  const sunlight = {
    from(direction) {
      asked.push(direction);
      const data = new Float32Array(16).fill(direction[1]);
      return { height: { x0: -8, z0: -8, step: 4, nx: 4, nz: 4, data }, ground: new Uint8Array(32).fill(direction[1] * 255) };
    },
  };
  const scene = new THREE.Scene();
  const renderer = { capabilities: { getMaxAnisotropy: () => 16 } };
  const rains = [];
  const daylight = createDaylight({ scene, sunlight, renderer, parts: [{ setTime: (time) => told.push(time) }, {}, { setRain: (rain) => rains.push(rain) }] });
  return { asked, told, rains, scene, daylight };
}
const plain = (v) => (typeof v === 'number' ? v : v.isTexture ? Array.from(v.image.data) : v.toArray());
const shown = () => Object.fromEntries([...Object.keys(TIMES[START].shown), 'uSunDir', 'uSunPick', 'uSunHeight', 'uSunGround'].map((name) => [name, plain(airUniforms[name].value)]));

describe('the light of a time of day', () => {
  it('begins as in the afternoon', () => {
    const { daylight, asked, scene } = setUp();
    assert.deepEqual(asked, [TIMES.afternoon.from]);
    assert.deepEqual(shown().uAirSun, TIMES.afternoon.shown.uAirSun);
    assert.ok(scene.children.includes(daylight.sun) && scene.fog);
    assert.equal(daylight.sun.intensity, 4.3);
  });

  it('gives every shader the numbers of that time', () => {
    const { daylight } = setUp();
    for (const [id, time] of Object.entries(TIMES)) {
      daylight.show(id);
      const now = shown();
      for (const [name, value] of Object.entries(time.shown)) assert.deepEqual(now[name], value, `${name} in the ${id}`);
      assert.deepEqual(now.uSunDir, time.from);
      assert.deepEqual(now.uSunPick, Object.keys(TIMES).map((other) => (other === id ? 1 : 0)), 'and which of the four bytes of the land counts');
      assert.equal(daylight.sun.intensity, time.sun.strength);
      assert.deepEqual(daylight.sun.color.toArray(), time.sun.color);
      assert.deepEqual([daylight.sky.color.toArray(), daylight.sky.groundColor.toArray(), daylight.sky.intensity], [time.sky.above, time.sky.below, time.sky.strength]);
    }
  });

  it('comes back to exactly the same daylight', () => {
    const { daylight } = setUp();
    const uniforms = { ...airUniforms };
    const before = shown();
    daylight.show('night');
    assert.notDeepEqual(shown(), before);
    daylight.show('afternoon');
    assert.deepEqual(shown(), before);
    for (const name of Object.keys(uniforms)) assert.equal(airUniforms[name], uniforms[name], `${name} is another object now, which no material knows`);
  });

  it('works out the shadows only when the light changes, and tells whoever has to know', () => {
    const { daylight, asked, told } = setUp();
    const textures = [airUniforms.uSunHeight.value, airUniforms.uSunGround.value];
    for (const id of ['afternoon', 'evening', 'evening', 'evening', 'morning', 'morning']) daylight.show(id);
    assert.deepEqual(asked, [TIMES.afternoon.from, TIMES.evening.from, TIMES.morning.from]);
    assert.deepEqual(told, [TIMES.afternoon, TIMES.evening, TIMES.morning]);
    assert.deepEqual([airUniforms.uSunHeight.value, airUniforms.uSunGround.value], textures, 'the graphics card keeps the same two textures');
  });

  it('takes a time that it does not know for the afternoon', () => {
    const { daylight, asked } = setUp();
    daylight.show('teatime');
    assert.equal(asked.length, 1);
    assert.deepEqual(shown().uAirSun, TIMES.afternoon.shown.uAirSun);
  });
});

describe('the light of the weather', () => {
  const LEDGE = 252; // metres: the eyes of somebody who stands there
  const weather = () => ({ ...Object.fromEntries(['uMist', 'uMistMore', 'uRain', 'uCover', 'uAirHaze'].map((name) => [name, plain(airUniforms[name].value)])) });
  const lights = ({ sun, sky }) => [sun.color.toArray(), sun.intensity, sky.color.toArray(), sky.groundColor.toArray(), sky.intensity];

  it('changes nothing at all while it is clear', () => {
    const { daylight } = setUp();
    const before = [shown(), weather(), lights(daylight)];
    assert.equal(airUniforms.uMist.value.x, 0);
    assert.deepEqual([weather().uRain, weather().uCover], [0, 0]);
    for (let i = 0; i < 5; i++) daylight.weather(0.1, WEATHERS.clear, LEDGE);
    assert.deepEqual([shown(), weather(), lights(daylight)], before);
    daylight.weather(0.1, WEATHERS.rain, LEDGE);
    assert.notDeepEqual(shown(), before[0]);
    daylight.weather(0.1, WEATHERS.clear, LEDGE);
    const after = [shown(), weather(), lights(daylight)];
    assert.deepEqual(after, before, 'and afterwards everything is as it was');
  });

  it('gives the shaders the mist, in the colour of the hour', () => {
    const { daylight } = setUp();
    for (const id of Object.keys(TIMES)) {
      daylight.show(id);
      daylight.weather(0.1, { mist: 0.5, rain: 0 }, LEDGE);
      const { uMist, uMistMore } = weather();
      assert.deepEqual(uMist.slice(0, 3), [0.5 * MIST.thick, MIST.thins, MIST.uneven]);
      assert.deepEqual(uMistMore, TIMES[id].mist);
      for (const [name, value] of Object.entries(TIMES[id].shown)) assert.deepEqual(plain(airUniforms[name].value), value, 'and leaves the light as it is');
    }
    assert.equal(airUniforms.uAirShape.value.x, MIST.valley, 'the haze and the mist lie on the same valley');
  });

  it('lets the mist get thinner around whoever walks down into it, but not from one step to the next', () => {
    const { daylight } = setUp();
    const look = (dt, eye) => {
      daylight.weather(dt, WEATHERS.mist, eye);
      return airUniforms.uMist.value.x;
    };
    assert.equal(look(0.1, 150), MIST.thick);
    let before = MIST.thick;
    for (let eye = 150; eye > 112; eye -= 0.1) { // running downhill
      const now = look(0.05, eye);
      assert.ok(before - now < 0.03 * MIST.thick, `from ${before} to ${now} at ${eye}`);
      before = now;
    }
    for (let i = 0; i < 100; i++) look(0.1, 112);
    assert.ok(Math.abs(look(0.1, 112) - mistAt(112)) < 1e-6);
    assert.ok(Math.abs(look(0.1, 252) - MIST.thick) < 1e-12, 'but at once when the menu puts them somewhere else');
    assert.ok(Math.abs(look(0.1, 112) - mistAt(112)) < 1e-12);
  });

  it('gets grey as the rain comes, at every time of day', () => {
    const { daylight } = setUp();
    for (const [id, time] of Object.entries(TIMES)) {
      daylight.show(id);
      const { sky, shown: grey } = covered(time);
      const clear = { ...time.shown, uCover: 0, uAirHaze: [0.000052, 0.000074, 0.000112], uMistMore: time.mist };
      for (const rain of [0.25, 1, 0.5]) {
        daylight.weather(0.1, { mist: 0, rain }, LEDGE);
        assert.equal(airUniforms.uRain.value, rain);
        for (const [name, wet] of Object.entries(grey)) {
          const now = [plain(airUniforms[name].value)].flat();
          [clear[name]].flat().forEach((dry, i) => assert.ok(Math.abs(now[i] - dry - ([wet].flat()[i] - dry) * rain) < 1e-9, `${name} in the ${id} at ${rain}: ${now}`));
        }
        assert.ok(Math.abs(daylight.sky.intensity - time.sky.strength - (sky.strength - time.sky.strength) * rain) < 1e-9);
        daylight.sky.color.toArray().forEach((v, i) => assert.ok(Math.abs(v - time.sky.above[i] - (sky.above[i] - time.sky.above[i]) * rain) < 1e-9));
      }
    }
  });

  it('tells whoever has to know how hard it rains, whenever that changes', () => {
    const { daylight, rains } = setUp();
    for (const rain of [0, 0, 0.3, 0.7, 0.7, 1, 0]) daylight.weather(0.1, { mist: 0, rain }, LEDGE);
    assert.deepEqual(rains, [0.3, 0.7, 1, 0].map(falling));
    daylight.weather(0.1, { mist: 0, rain: 0.8 }, LEDGE);
    assert.equal(airUniforms.uFalling.value, falling(0.8), 'and the shaders know as well');
    daylight.weather(0.1, WEATHERS.clear, LEDGE);
  });

  it('stays when the player rests, and belongs to the new time of day', () => {
    const { daylight, asked } = setUp();
    daylight.weather(0.1, WEATHERS.rain, LEDGE);
    daylight.show('night');
    daylight.weather(0.1, WEATHERS.rain, LEDGE);
    assert.deepEqual(plain(airUniforms.uAirSky.value), covered(TIMES.night).shown.uAirSky);
    daylight.weather(0.1, WEATHERS.clear, LEDGE);
    assert.deepEqual(plain(airUniforms.uAirSky.value), TIMES.night.shown.uAirSky);
    assert.equal(asked.length, 2, 'and the shadows are not worked out again');
  });
});
