// Checks on the title card and the pause menu: going on with a saved game, starting again, the sound switch, the task.
// They run in a real browser on the real page, but without the game behind it. Needs Playwright; without it they are skipped.

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { openBrowser } from '../tools/shot.mjs';
import { serve } from '../tools/serve.mjs';

const browser = await openBrowser().catch(() => null);

describe('the menus', { skip: browser ? false : 'Playwright is not installed' }, () => {
  let web;
  let page;

  before(async () => {
    web = await serve();
    page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.setDefaultTimeout(3000);
    await page.route('**/src/main.js', (route) => route.fulfill({ contentType: 'text/javascript', body: '' }));
  });
  after(async () => {
    await browser.close();
    web.close();
  });
  beforeEach(async () => {
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.goto(web.url);
    await page.addStyleTag({ content: '* { transition: none !important; animation: none !important; }' });
    await page.evaluate(async () => {
      localStorage.clear();
      const { createUI } = await import('/src/ui.js');
      window.calls = [];
      const note = (name) => (...what) => window.calls.push([name, ...what]);
      window.ui = createUI({
        onPlay: () => { note('play')(); window.ui.play(); },
        onGoTo: note('go'),
        onSensitivity: () => {},
        onSound: note('sound'),
        onWeather: note('weather'),
        onRestart: note('restart'),
        onOther: note('other'),
      });
      window.ui.places([{ id: 'near', label: 'Near castle' }]);
    });
  });

  const ui = (name, ...what) => page.evaluate(([name, what]) => window.ui[name](...what), [name, what]);
  const calls = () => page.evaluate(() => window.calls.splice(0));
  const button = (name) => page.getByRole('button', { name, exact: true });
  const state = () => page.evaluate(() => document.body.dataset.state);

  describe('the title card', () => {
    it('offers only to walk when there is no saved game', async () => {
      await ui('ready', { touch: false, saved: false });
      assert.ok(await button('Click to walk').isVisible());
      assert.ok(!(await button('Start again').isVisible()));
    });

    it('shows the way in even in a tiny window', async () => {
      await page.setViewportSize({ width: 320, height: 180 });
      await ui('ready', { touch: false, saved: true });
      await button('Continue').click();
      assert.deepEqual(await calls(), [['play']]);
    });

    it('goes on with a saved game with a click anywhere', async () => {
      await ui('ready', { touch: false, saved: true });
      assert.ok(await button('Continue').isVisible());
      await page.mouse.click(300, 200);
      assert.deepEqual(await calls(), [['play']]);
      assert.equal(await state(), 'playing');
    });

    it('asks before it starts again, and does so only on a yes', async () => {
      await ui('ready', { touch: false, saved: true });
      await button('Start again').click();
      assert.deepEqual(await calls(), []);
      assert.ok(await page.getByText('This game is kept').isVisible());
      await button('Keep going').click();
      assert.deepEqual(await calls(), [], 'nothing has happened yet');
      assert.equal(await state(), 'ready');
      assert.ok(await button('Continue').isVisible());

      await button('Start again').click();
      await page.locator('.sure').getByRole('button', { name: 'Start again' }).click();
      assert.deepEqual(await calls(), [['restart'], ['play']]);
      assert.equal(await state(), 'playing');
    });
  });

  describe('the pause menu', () => {
    beforeEach(async () => {
      await ui('ready', { touch: false, saved: false });
      await ui('play');
      await ui('pause');
    });

    it('switches the sound off and on, and says which it is', async () => {
      await ui('sound', true);
      const sound = page.getByRole('switch', { name: 'Sound' });
      assert.equal(await sound.getAttribute('aria-checked'), 'true');
      assert.match(await sound.innerText(), /on$/);
      await sound.click();
      assert.deepEqual(await calls(), [['sound', false]]);
      assert.equal(await sound.getAttribute('aria-checked'), 'false');
      assert.match(await sound.innerText(), /off$/);
      await sound.click();
      assert.deepEqual(await calls(), [['sound', true]]);
      assert.equal(await state(), 'paused', 'the game stays paused');
    });

    it('lets the player choose the weather, and says which it is', async () => {
      const weather = page.getByRole('button', { name: /^Weather: / });
      assert.equal(await weather.innerText(), 'Weather: as it comes');
      for (const [id, name] of [['clear', 'clear'], ['mist', 'mist'], ['rain', 'rain'], [null, 'as it comes']]) {
        await weather.click();
        assert.deepEqual(await calls(), [['weather', id]]);
        assert.equal(await weather.innerText(), `Weather: ${name}`);
      }
      assert.equal(await state(), 'paused', 'the game stays paused');
      await ui('weather', 'mist');
      assert.equal(await weather.innerText(), 'Weather: mist');
      await weather.click();
      assert.deepEqual(await calls(), [['weather', 'rain']], 'and it goes on from there');
    });

    it('shows what there is to do', async () => {
      await ui('task', { title: 'Three hundred summers', text: 'Fetch the three summerstones', parts: [{ text: 'The bridge', done: true }] });
      const task = page.locator('.paused .quest');
      assert.match(await task.innerText(), /Three hundred summers\s+Fetch the three summerstones\s+The bridge/);
    });

    it('asks before it starts again', async () => {
      await button('Start again').click();
      assert.deepEqual(await calls(), []);
      await button('Keep going').click();
      assert.equal(await state(), 'paused');
      assert.ok(await button('Continue').isVisible());
      await button('Start again').click();
      await page.locator('.sure').getByRole('button', { name: 'Start again' }).click();
      assert.deepEqual(await calls(), [['restart'], ['play']]);
    });

    it('leads to the other saved game, when there is one', async () => {
      const other = page.locator('.menu .other');
      assert.ok(!(await other.isVisible()));
      await ui('other', 'two summerstones');
      assert.match(await other.innerText(), /^Go to the other game \(two summerstones\)$/);
      await other.click();
      assert.deepEqual(await calls(), [['other'], ['play']]);
      await ui('other', null);
      await ui('pause');
      assert.ok(!(await other.isVisible()));
    });

    it('forgets the question when the player goes on some other way', async () => {
      await button('Start again').click();
      await ui('play');
      await ui('pause');
      assert.ok(await button('Continue').isVisible());
      assert.ok(!(await page.locator('.sure').isVisible()));
    });

    it('lets the player reach everything in a tiny window', async () => {
      await page.setViewportSize({ width: 320, height: 180 });
      for (const name of ['Continue', 'Near castle', 'Weather: as it comes', 'Start again']) {
        await button(name).click();
        await ui('play');
        await ui('pause');
      }
    });

    it('fits on small and large screens', async () => {
      await ui('task', { title: 'Three hundred summers', text: 'Take the summerstones to the light tower at the high castle', parts: ['The bridge: in the water, under an arch', 'The ruined hall: up in the great window', 'The waterfall: behind the water'].map((text) => ({ text, done: true })) });
      await ui('places', Array.from({ length: 9 }, (_, i) => ({ id: `${i}`, label: `Place number ${i}` })));
      for (const [width, height] of [[1024, 600], [1280, 720], [1920, 1080], [760, 900]]) {
        await page.setViewportSize({ width, height });
        const { wide, boxes } = await page.evaluate(() => {
          const menu = document.querySelector('.paused');
          const box = (s) => { const { left, right, top, bottom } = document.querySelector(s).getBoundingClientRect(); return { left, right, top: top + menu.scrollTop, bottom: bottom + menu.scrollTop }; };
          return { wide: menu.scrollWidth, boxes: ['.paused .quest', '.paused .places', '.paused .continue', '.paused .again'].map(box) };
        });
        assert.ok(wide <= width, 'nothing sticks out sideways');
        boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
          assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top + 1 || b.bottom <= a.top + 1, `two parts lie on top of each other at ${width} x ${height}`);
        }));
      }
    });

    it('groups places across both valleys without overlapping on any screen', async () => {
      const twoValleys = [
        ...Array.from({ length: 9 }, (_, i) => ({ id: `s${i}`, label: `Valley place ${i}`, z: 1400 - i * 250 })),
        { id: 'arch', label: 'The pass arch', z: -1555 },
        { id: 'tarn', label: 'The high tarn', z: -2060 },
        { id: 'watch', label: 'Watch castle', z: -2160 },
        { id: 'ring', label: 'The standing stones', z: -2320 },
      ];
      await ui('task', { title: 'Three hundred summers', text: 'Take the summerstones to the light tower at the high castle', parts: [{ text: 'The bridge', done: true }] });
      await ui('places', twoValleys);
      const headings = await page.locator('.paused .valley .over').allInnerTexts();
      assert.deepEqual(headings, ['The valley', 'Beyond the pass']);
      await button('Watch castle').click();
      assert.deepEqual(await calls(), [['go', 'watch'], ['play']]);
      await ui('pause');
      await button('Valley place 0').click();
      assert.deepEqual(await calls(), [['go', 's0'], ['play']]);
      await ui('pause');
      for (const [width, height] of [[1024, 600], [1280, 720], [1920, 1080], [760, 900], [320, 180]]) {
        await page.setViewportSize({ width, height });
        const { wide, boxes } = await page.evaluate(() => {
          const menu = document.querySelector('.paused');
          const box = (s) => { const { left, right, top, bottom } = document.querySelector(s).getBoundingClientRect(); return { left, right, top: top + menu.scrollTop, bottom: bottom + menu.scrollTop }; };
          return { wide: menu.scrollWidth, boxes: ['.paused .quest', '.paused .places', '.paused .continue', '.paused .again'].map(box) };
        });
        assert.ok(wide <= width, `overflows sideways at ${width} x ${height}`);
        boxes.forEach((a, i) => boxes.slice(i + 1).forEach((b) => {
          assert.ok(a.right <= b.left || b.right <= a.left || a.bottom <= b.top + 1 || b.bottom <= a.top + 1, `overlap at ${width} x ${height}`);
        }));
      }
    });
  });

  it('names the keys that the adventure needs', async () => {
    await ui('ready', { touch: false, saved: false });
    const keys = await page.locator('.ready .keys').innerText();
    for (const key of ['E', 'Left mouse', 'Right mouse', 'Shift', 'Space']) assert.ok(keys.includes(key), `${key} is missing`);
    assert.match(keys, /rest/, 'nobody would think of it, and it is the only way to a night');
  });
});
