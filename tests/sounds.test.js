// Checks on the sounds. Nobody listens here, so a real browser works each one out and the checks measure the result.
// Needs Playwright. Without it these checks are skipped.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { openBrowser } from '../tools/shot.mjs';
import { serve } from '../tools/serve.mjs';

const NAMES = ['swing', 'heavy', 'hit', 'block', 'parry', 'crumble', 'raise', 'step', 'rise', 'tread', 'flags', 'plank', 'splash', 'hurt', 'fall', 'pebble', 'stone', 'flare', 'heal', 'gate', 'lamp', 'note'];
const LOOPS = ['fire', 'falls', 'wind', 'rain', 'roof', 'birds'];

const browser = await openBrowser().catch(() => null);

describe('the sounds', { skip: browser ? false : 'Playwright is not installed' }, () => {
  let web;
  let page;
  let measured;

  before(async () => {
    web = await serve();
    page = await browser.newPage();
    await page.goto(`${web.url}package.json`);
    measured = await page.evaluate(measure, [...NAMES, ...LOOPS]);
  });

  after(async () => {
    await browser.close();
    web.close();
  });

  /** Runs in the page. Works out each sound three times and reads its numbers. */
  async function measure(names) {
    const { SOUNDS, LOOPS, drawSound } = await import('/src/sounds.js');
    const rate = 44100;
    const result = { all: [...Object.keys(SOUNDS), ...Object.keys(LOOPS)] };
    for (const name of names) {
      result[name] = [];
      for (const seed of [1, 2, 3]) {
        const ctx = new OfflineAudioContext(1, 10 * rate, rate);
        const seconds = drawSound(ctx, ctx.destination, name, { seed });
        const wave = (await ctx.startRendering()).getChannelData(0);
        const end = Math.min(wave.length, Math.ceil(seconds * rate));
        let peak = 0;
        let sum = 0;
        let steep = 0;
        for (let i = 0; i < end; i++) {
          peak = Math.max(peak, Math.abs(wave[i]));
          sum += wave[i];
          if (i) steep += (wave[i] - wave[i - 1]) ** 2;
        }
        let power = 0;
        for (let i = 0; i < end; i++) power += wave[i] ** 2;
        let late = 0;
        for (let i = end; i < wave.length; i++) late = Math.max(late, Math.abs(wave[i]));
        result[name].push({
          seconds, peak, late, middle: sum / end, first: Math.abs(wave[0]), last: Math.abs(wave[end - 1]),
          loud: Math.sqrt(power / end),
          pitch: (Math.sqrt(steep / power) * rate) / (2 * Math.PI), // Hz, about the middle of what is heard
          mark: [...wave.slice(400, 420)].map((v) => v.toFixed(5)).join(),
        });
      }
    }
    return result;
  }

  it('has the ones the game asks for, and no others', () => {
    assert.deepEqual(measured.all.sort(), [...NAMES, ...LOOPS].sort());
  });

  for (const name of NAMES) {
    it(`${name}: can be heard, is not too loud, and starts and ends without a click`, () => {
      for (const s of measured[name]) {
        assert.ok(s.peak > 0.04 && s.peak < 0.8, `peak ${s.peak}`);
        assert.ok(s.first < 0.004 && s.last < 0.004, `starts at ${s.first}, ends at ${s.last}`);
        assert.ok(s.late === 0, `goes on after its end: ${s.late}`);
        assert.ok(Math.abs(s.middle) < 0.02, `leans to one side: ${s.middle}`);
        assert.ok(s.pitch > 40 && s.pitch < 5500, `about ${s.pitch} Hz`);
        assert.ok(s.seconds > 0.05 && s.seconds < 9, `${s.seconds} s`);
      }
    });
  }

  it('repeats itself never quite the same', () => {
    for (const name of ['swing', 'hit', 'block', 'crumble', 'step', 'hurt']) {
      assert.equal(new Set(measured[name].map((s) => s.mark)).size, 3, name);
    }
  });

  it('lets a big being sound deeper than a small one', async () => {
    const [low, high] = await page.evaluate(async () => {
      const { drawSound } = await import('/src/sounds.js');
      const heights = [];
      for (const pitch of [0.6, 1.4]) {
        const ctx = new OfflineAudioContext(1, 44100, 44100);
        drawSound(ctx, ctx.destination, 'step', { seed: 1, pitch });
        const wave = (await ctx.startRendering()).getChannelData(0);
        let steep = 0;
        let power = 0;
        for (let i = 1; i < wave.length; i++) {
          steep += (wave[i] - wave[i - 1]) ** 2;
          power += wave[i] ** 2;
        }
        heights.push(steep / power);
      }
      return heights;
    });
    assert.ok(high > 1.3 * low, `${low} and ${high}`);
  });

  for (const name of LOOPS) {
    it(`${name}: goes on quietly for as long as it is near`, () => {
      for (const s of measured[name]) {
        assert.equal(s.seconds, Infinity);
        assert.ok(s.loud > 0.004 && s.loud < 0.12, `loudness ${s.loud}`);
        assert.ok(s.peak < 0.6, `peak ${s.peak}`);
      }
    });
  }

  it('makes the rain duller under a roof', () => {
    assert.ok(measured.roof[0].pitch < 0.5 * measured.rain[0].pitch, `about ${measured.rain[0].pitch} Hz outside and ${measured.roof[0].pitch} Hz under a roof`);
  });

  describe('while playing', () => {
    /** Runs `act(sounds)` in the page with a stand-in for the speakers, and returns what it returns. */
    const withSounds = (act) => page.evaluate(`(async () => {
      const { createSounds } = await import('/src/sounds.js');
      const made = [];
      class Quiet extends AudioContext { constructor(...a) { super(...a); made.push(this); } }
      const kept = new Map();
      const storage = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
      const sounds = createSounds({ Context: Quiet, storage });
      const again = () => createSounds({ Context: Quiet, storage });
      return (${act})(sounds, made, again);
    })()`);

    it('makes nothing before the first click, and is not needed', async () => {
      const [before, after] = await withSounds(`(sounds, made) => {
        sounds.play('hit');
        sounds.update({ x: 0, y: 0, z: 0, yaw: 0 });
        const before = made.length;
        sounds.start();
        sounds.start();
        return [before, made.length];
      }`);
      assert.equal(before, 0);
      assert.equal(after, 1);
    });

    it('gets quieter with distance and comes from the right side', async () => {
      const heard = await withSounds(`(sounds) => {
        sounds.start();
        sounds.update({ x: 0, y: 0, z: 0, yaw: 0 });
        return { near: sounds.play('hit', { x: 0, z: -2 }), far: sounds.play('hit', { x: 0, z: -30 }), gone: sounds.play('hit', { x: 0, z: -300 }),
          left: sounds.play('hit', { x: -5, z: 0 }), right: sounds.play('hit', { x: 5, z: 0 }), here: sounds.play('hit') };
      }`);
      assert.ok(heard.near.level > 4 * heard.far.level, JSON.stringify(heard));
      assert.equal(heard.gone, null);
      assert.ok(heard.left.side < -0.4 && heard.right.side > 0.4);
      assert.equal(heard.here.side, 0);
      assert.equal(heard.here.level, 1);
    });

    it('turns with the player', async () => {
      const side = await withSounds(`(sounds) => {
        sounds.start();
        sounds.update({ x: 0, y: 0, z: 0, yaw: Math.PI }); // facing south, so west is on the right
        return sounds.play('hit', { x: -5, z: 0 }).side;
      }`);
      assert.ok(side > 0.4, String(side));
    });

    it('lets sounds that are all around be as loud as they are asked to be, wherever the player is', async () => {
      const volumes = await withSounds(`(sounds) => {
        const asked = [];
        const { setTargetAtTime } = AudioParam.prototype;
        AudioParam.prototype.setTargetAtTime = function (value, ...rest) {
          asked.push(value);
          return setTargetAtTime.call(this, value, ...rest);
        };
        const hear = (around, x) => {
          asked.length = 0;
          sounds.around = around;
          sounds.update({ x, y: 0, z: 0, yaw: 0 });
          return [...asked];
        };
        sounds.start();
        const heard = [hear({}, 0), hear({ rain: 0, roof: 0 }, 0), hear({ rain: 0.7, roof: 0 }, 0), hear({ rain: 0.2, roof: 0.5 }, 900), hear({ rain: 0, roof: 0 }, 0)];
        AudioParam.prototype.setTargetAtTime = setTargetAtTime;
        return heard;
      }`);
      assert.deepEqual(volumes, [[], [], [0.7], [0.2, 0.5], [0, 0]]);
    });

    it('hushes outside wind when sheltered while keeping fires clear', async () => {
      const [open, inside] = await withSounds(`(sounds) => {
        const asked = {};
        const names = [];
        const { setTargetAtTime } = AudioParam.prototype;
        AudioParam.prototype.setTargetAtTime = function (value, ...rest) {
          asked[names.length ? names.shift() : 'last'] = value;
          return setTargetAtTime.call(this, value, ...rest);
        };
        sounds.start();
        sounds.places = [
          { name: 'wind', x: 0, y: 0, z: 0, reach: 50 },
          { name: 'fire', x: 0, y: 0, z: 0, reach: 50 },
        ];
        const sample = (shelter) => {
          asked.wind = asked.fire = null;
          names.push('wind', 'fire');
          sounds.update({ x: 0, y: 0, z: 0, yaw: 0, shelter });
          return { wind: asked.wind, fire: asked.fire };
        };
        const out = [sample(0), sample(1)];
        AudioParam.prototype.setTargetAtTime = setTargetAtTime;
        return out;
      }`);
      assert.ok(Math.abs(open.wind - 1) < 1e-6 && Math.abs(open.fire - 1) < 1e-6, JSON.stringify(open));
      assert.ok(Math.abs(inside.wind - 0.15) < 1e-6 && Math.abs(inside.fire - 1) < 1e-6, JSON.stringify(inside));
    });

    it('can be switched off, and stays off on the next visit', async () => {
      const [on, off, later, back] = await withSounds(`(sounds, made, again) => {
        const on = sounds.on;
        sounds.start();
        sounds.on = false;
        const off = sounds.play('hit');
        const next = again();
        const later = next.on;
        next.on = true;
        return [on, off, later, again().on];
      }`);
      assert.deepEqual([on, off, later, back], [true, null, false, true]);
    });

    it('does not mind a browser without sound', async () => {
      const played = await page.evaluate(async () => {
        const { createSounds } = await import('/src/sounds.js');
        const none = createSounds({ Context: undefined });
        const broken = createSounds({ Context: class { constructor() { throw new Error('no'); } } });
        for (const sounds of [none, broken]) {
          sounds.start();
          sounds.update({ x: 0, y: 0, z: 0, yaw: 0 });
          if (sounds.play('hit') !== null) return 'played';
        }
        return 'fine';
      });
      assert.equal(played, 'fine');
    });
  });
});
