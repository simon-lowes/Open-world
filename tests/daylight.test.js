// Checks on how the light of a time of day reaches everything that is drawn.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { airUniforms } from '../src/air.js';
import { createDaylight } from '../src/daylight.js';
import { START, TIMES } from '../src/times.js';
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
  const daylight = createDaylight({ scene, sunlight, renderer, parts: [{ setTime: (time) => told.push(time) }, {}] });
  return { asked, told, scene, daylight };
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
