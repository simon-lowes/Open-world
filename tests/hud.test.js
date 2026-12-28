// Checks on the signs on the screen while playing: the compass, what a key does, the talking, the lines and the warmth.
// They run in a real browser on the real page, but without the game behind it. Needs Playwright; without it they are skipped.

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { openBrowser } from '../tools/shot.mjs';
import { serve } from '../tools/serve.mjs';

const rad = Math.PI / 180;
const browser = await openBrowser().catch(() => null);

describe('the signs on the screen', { skip: browser ? false : 'Playwright is not installed' }, () => {
  let web;
  let page;

  before(async () => {
    web = await serve();
    page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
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
      const { createHud } = await import('/src/hud.js');
      document.body.dataset.state = 'playing';
      window.answers = [];
      window.hud = createHud({ onAnswer: (n) => window.answers.push(n), onNext: () => window.answers.push('next') });
    });
  });

  /** Shows this for `seconds`, frame by frame. */
  const show = (state, seconds = 0.1) => page.evaluate(([state, seconds]) => {
    for (let t = 0; t < seconds; t += 0.05) window.hud.update(0.05, { yaw: 0, ...state });
  }, [state, seconds]);
  const call = (name, ...what) => page.evaluate(([name, what]) => window.hud[name](...what), [name, what]);

  /** What can be seen of the first element that fits: its words and its place on the screen. Null if there is nothing to see. */
  const see = (selector) => page.evaluate((selector) => {
    const el = document.querySelector(selector);
    if (!el || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return null;
    for (let up = el; up; up = up.parentElement) if (Number(getComputedStyle(up).opacity) < 0.02) return null;
    const { left, right, top, bottom } = el.getBoundingClientRect();
    return { text: el.innerText.trim(), x: (left + right) / 2, y: (top + bottom) / 2, left, right, top, bottom };
  }, selector);

  describe('the compass', () => {
    const letter = (name) => page.evaluate((name) => {
      const strip = document.querySelector('.compass').getBoundingClientRect();
      const seen = [...document.querySelectorAll('.compass .points span')].filter((s) => s.innerText === name).map((s) => s.getBoundingClientRect()).map((r) => (r.left + r.right) / 2);
      return seen.filter((x) => x > strip.left && x < strip.right).map((x) => (2 * (x - strip.left)) / (strip.right - strip.left) - 1);
    }, name);

    it('has north in the middle when the player looks north, and east to the right of it', async () => {
      await show({ yaw: 0 });
      const [n, ...more] = await letter('N');
      assert.ok(Math.abs(n) < 0.02 && !more.length, `north is at ${n}`);
      assert.deepEqual(await letter('S'), []);
    });

    it('shows east when the player turns right, and goes round and round without a gap', async () => {
      for (const turns of [-5, -1, 0, 1, 7]) {
        for (const [name, yaw] of [['N', 0], ['E', -90], ['S', 180], ['W', 90]]) {
          await show({ yaw: (yaw + 360 * turns) * rad });
          const at = await letter(name);
          assert.ok(at.length === 1 && Math.abs(at[0]) < 0.02, `${name} after ${turns} turns is at ${at}`);
        }
      }
    });

    const mark = async (yaw, bearing) => {
      await show({ yaw: yaw * rad, marks: [{ id: 'a', label: 'The bridge', bearing: bearing * rad }] });
      const [strip, seen] = [await see('.compass'), await see('.compass .mark')];
      return (2 * (seen.x - strip.left)) / (strip.right - strip.left) - 1;
    };

    it('puts a mark in the middle when the player looks straight at it, and names it', async () => {
      assert.ok(Math.abs(await mark(40, 40)) < 0.02);
      assert.equal((await see('.compass .name')).text, 'The bridge');
      assert.ok(Math.abs(await mark(-170, 190)) < 0.02);
    });

    it('moves a mark to the side where it lies, and does not name it there', async () => {
      assert.ok((await mark(0, 30)) < -0.2, 'it lies to the left');
      assert.equal(await see('.compass .name'), null);
      assert.ok((await mark(0, -30)) > 0.2, 'it lies to the right');
    });

    it('keeps a mark that lies behind the player at the nearer end', async () => {
      assert.ok((await mark(0, 170)) < -0.9, 'it is quicker to turn left');
      assert.ok((await mark(0, -170)) > 0.9, 'it is quicker to turn right');
    });

    it('takes a mark away when it is no longer needed', async () => {
      await mark(0, 0);
      await show({ marks: [] });
      assert.equal(await see('.compass .mark'), null);
      assert.equal(await see('.compass .name'), null);
    });
  });

  describe('what a key does', () => {
    it('is said while there is something to do', async () => {
      await show({ prompt: 'Take the sword' });
      assert.match((await see('.prompt')).text, /^E\s+Take the sword$/);
      await show({ prompt: null });
      assert.equal(await see('.prompt'), null);
    });
  });

  describe('talking', () => {
    const talk = { name: 'Tallow', text: 'Mind the stone. It’s asleep.', answers: ['Why don’t you?', 'I’m off.'] };

    it('shows who talks, the words, and the answers with their numbers', async () => {
      await show({ talk, prompt: 'Talk' });
      assert.equal((await see('.talk .who')).text, 'Tallow');
      assert.equal((await see('.talk .words')).text, talk.text);
      assert.match((await see('.talk .answers')).text.replace(/\s+/g, ' '), /^1 Why don’t you\? 2 I’m off\.$/);
      assert.equal(await see('.prompt'), null, 'the key belongs to the talk now');
      assert.equal(await see('.talk .next'), null, 'the answers lead on');
    });

    it('says which key leads on when there is nothing to answer', async () => {
      await show({ talk: { ...talk, answers: [] } });
      assert.match((await see('.talk .next')).text, /^E\s/);
      assert.equal(await see('.talk .answers'), null);
    });

    it('says what the key does when it does more than that', async () => {
      await show({ talk: { ...talk, answers: [], next: 'Take the sword' } });
      assert.match((await see('.talk .next')).text, /^E\s+Take the sword$/);
      await show({ talk: { ...talk, answers: [] } });
      assert.match((await see('.talk .next')).text, /^E\s+Go on$/);
    });

    it('goes away when it is over', async () => {
      await show({ talk });
      await show({ talk: null });
      assert.equal(await see('.talk'), null);
    });

    it('can be answered with the mouse too, when the page does not hold it', async () => {
      await page.evaluate(() => document.querySelector('canvas').classList.add('drag'));
      await show({ talk });
      await page.click('.talk .answers li:nth-child(2) button');
      await show({ talk: { ...talk, answers: [] } });
      await page.click('.talk .next');
      assert.deepEqual(await page.evaluate(() => window.answers), [2, 'next']);
    });

    it('does not catch the mouse when nobody talks', async () => {
      await page.evaluate(() => document.querySelector('canvas').classList.add('drag'));
      await show({ prompt: 'Talk' });
      for (const [x, y] of [[640, 360], [640, 650], [640, 40], [100, 650], [640, 500]]) {
        assert.equal(await page.evaluate(([x, y]) => document.elementFromPoint(x, y).tagName, [x, y]), 'CANVAS', `at ${x}, ${y}`);
      }
    });
  });

  describe('lines', () => {
    it('come one after the other, and each stays for as long as it takes to read', async () => {
      await call('say', 'Warm as a loaf, even down here.');
      await call('say', 'One summerstone. Your sword is warmer for it.');
      const seen = [];
      for (let t = 0; t < 16; t += 0.25) {
        await show({}, 0.25);
        const text = (await see('.line'))?.text ?? null;
        if (text === (seen.at(-1)?.text ?? null)) seen.at(-1) && (seen.at(-1).time += 0.25);
        else seen.push({ text, time: 0.25 });
      }
      const lines = seen.filter((s) => s.text);
      assert.deepEqual(lines.map((l) => l.text), ['Warm as a loaf, even down here.', 'One summerstone. Your sword is warmer for it.']);
      for (const { text, time } of lines) {
        const words = text.split(' ').length;
        assert.ok(time > words / 3.5 && time < 6, `${time} s for ${words} words`);
      }
      assert.equal(seen.at(-1).text, null, 'the last one goes away too');
    });

    it('wait while somebody talks', async () => {
      await call('say', 'Saved');
      await show({ talk: { name: 'Tallow', text: 'There.', answers: [] } }, 8);
      assert.equal(await see('.line'), null);
      await show({}, 0.5);
      assert.equal((await see('.line')).text, 'Saved');
    });

    it('can be said by somebody, whose name then stands above them', async () => {
      await call('say', 'It’s nothing personal.', 'Tallow');
      await call('say', 'Saved');
      await show({}, 0.5);
      assert.match((await see('.line')).text, /^Tallow\s+It’s nothing personal\.$/);
      await show({}, 4);
      assert.equal((await see('.line')).text, 'Saved');
    });

    it('can cut in when they only make sense now, and then the same person says nothing older any more', async () => {
      await call('say', 'It’s been a poker for thirty years. Blunt as a spoon.', 'Tallow');
      await call('say', 'And another thing.', 'Tallow');
      await call('say', 'A pocketstone.');
      await show({}, 1);
      await call('say', 'Arms up, see.', 'Tallow', { urgent: true });
      await show({}, 0.1);
      assert.match((await see('.line')).text, /Arms up, see\.$/);
      await show({}, 3.2);
      assert.equal((await see('.line')).text, 'A pocketstone.');
    });

    it('can all be dropped', async () => {
      await call('say', 'One');
      await call('say', 'Two');
      await call('hint', 'Three');
      await call('hush');
      await show({}, 0.5);
      assert.equal(await see('.line'), null);
      assert.equal(await see('.tip'), null);
    });
  });

  describe('hints', () => {
    it('have a place of their own, so that one can read them while somebody says something', async () => {
      await call('say', 'It’s been a poker for thirty years. Blunt as a spoon.', 'Tallow');
      await call('hint', 'Click to strike.');
      await show({}, 0.2);
      const [line, hint] = [await see('.line'), await see('.tip')];
      assert.match(line.text, /Blunt as a spoon\.$/);
      assert.equal(hint.text, 'Click to strike.');
    });

    it('come one after the other, and stay for long enough to be noticed', async () => {
      await call('hint', 'Click to strike.');
      await call('hint', 'Hold Q or the right mouse button to guard.');
      await show({}, 5);
      assert.equal((await see('.tip')).text, 'Click to strike.');
      await show({}, 1.5);
      assert.equal((await see('.tip')).text, 'Hold Q or the right mouse button to guard.');
      await show({}, 6);
      assert.equal(await see('.tip'), null);
    });

    it('wait while somebody talks', async () => {
      await call('hint', 'Click to strike.');
      await show({ talk: { name: 'Tallow', text: 'There.', answers: [] } }, 8);
      assert.equal(await see('.tip'), null);
      await show({}, 0.5);
      assert.ok(await see('.tip'));
    });
  });

  it('shows the name of a place with a smaller line under it, for a few seconds', async () => {
    await call('title', 'The ruined hall', 'No roof. The best window in the valley.');
    await show({}, 1);
    assert.equal((await see('.title .name')).text, 'The ruined hall');
    assert.equal((await see('.title .under')).text, 'No roof. The best window in the valley.');
    await show({}, 8);
    assert.equal(await see('.title'), null);
  });

  it('shows a new task for a few seconds, with what is done of it', async () => {
    await call('task', { title: 'Three hundred summers', text: 'Fetch the three summerstones', parts: [{ text: 'The bridge', done: true }, { text: 'The waterfall', done: false }] });
    await show({}, 1);
    assert.match((await see('.task')).text, /Fetch the three summerstones/);
    const done = await page.evaluate(() => [...document.querySelectorAll('.task li')].map((li) => li.classList.contains('done')));
    assert.deepEqual(done, [true, false]);
    await show({}, 12);
    assert.equal(await see('.task'), null);
  });

  describe('warmth', () => {
    const bar = () => page.evaluate(() => {
      const [all, left] = ['.warmth .all', '.warmth .left'].map((s) => document.querySelector(s).getBoundingClientRect().width);
      return { all, left: left / all };
    });

    it('is out of the way as long as nothing is lost', async () => {
      await show({ warmth: 100, most: 100 }, 6);
      assert.equal(await see('.warmth'), null);
      assert.equal(await see('.cold'), null);
    });

    it('shows how much is left, and stays while there is danger', async () => {
      await show({ warmth: 40, most: 100 });
      assert.ok(await see('.warmth'));
      assert.ok(Math.abs((await bar()).left - 0.4) < 0.02);
      await show({ warmth: 100, most: 100, danger: true }, 6);
      assert.ok(await see('.warmth'));
    });

    it('grows longer when the player can hold more', async () => {
      await show({ warmth: 50, most: 100 });
      const before = (await bar()).all;
      await show({ warmth: 50, most: 140 });
      assert.ok(Math.abs((await bar()).all / before - 1.4) < 0.02);
    });

    it('lets frost creep in from the edges when little is left', async () => {
      const cold = async (warmth) => {
        await show({ warmth, most: 100 });
        return page.evaluate(() => Number(getComputedStyle(document.querySelector('.cold')).opacity));
      };
      const [well, half, low, gone] = [await cold(90), await cold(50), await cold(20), await cold(0)];
      assert.equal(well, 0);
      assert.ok(half > 0 && low > half + 0.15 && gone > low, `${half}, ${low}, ${gone}`);
    });

    it('shows from which side a blow came, for a moment', async () => {
      const side = async (from) => {
        await call('blow', from * rad);
        await show({ warmth: 80, most: 100 });
        return page.evaluate(() => getComputedStyle(document.querySelector('.blow')).backgroundImage);
      };
      assert.match(await side(0), /180deg|gradient\(rgb/, 'from the front it starts at the top, which browsers leave out');
      assert.match(await side(90), /\b90deg/, 'from the left it starts at the left');
      assert.match(await side(-90), /270deg/, 'from the right it starts at the right');
      await show({ warmth: 80, most: 100 }, 2);
      assert.equal(await see('.blow'), null);
    });

    it('warns of a blow that comes from where the player does not look, as long as the arms go up', async () => {
      await call('warn', -90 * rad, 1.2);
      await show({ warmth: 80, most: 100 });
      const { image, color } = await page.evaluate(() => {
        const image = getComputedStyle(document.querySelector('.warn')).backgroundImage;
        return { image, color: image.match(/rgba?\((\d+), (\d+), (\d+)/).slice(1).map(Number) };
      });
      assert.match(image, /270deg/, 'it starts at the right');
      assert.ok(color[0] > color[2] + 100, `${color} is warm, not cold like a blow`);
      await show({ warmth: 80, most: 100 }, 0.8);
      assert.notEqual(await see('.warn'), null);
      await show({ warmth: 80, most: 100 }, 1);
      assert.equal(await see('.warn'), null);
    });
  });

  it('goes dark, and only a line can still be read', async () => {
    await show({ dark: 0, warmth: 0, stones: 1 });
    assert.equal(await see('.dark'), null);
    await call('say', 'You go cold.');
    await show({ dark: 1, warmth: 0, stones: 1 }, 0.3);
    const [dark, line] = [await see('.dark'), await see('.line')];
    assert.ok(dark.left <= 0 && dark.top <= 0 && dark.right >= 1280 && dark.bottom >= 720, 'it covers everything');
    assert.equal(line.text, 'You go cold.');
    const above = await page.evaluate(() => Object.fromEntries(['line', 'dark', 'warmth', 'compass', 'carried', 'prompt'].map((name) => [name, Number(getComputedStyle(document.querySelector(`.${name}`)).zIndex)])));
    for (const name of ['warmth', 'compass', 'carried', 'prompt']) assert.ok(above.dark > above[name], `${name} shows through`);
    assert.ok(above.line > above.dark);
    await show({ dark: 0.5 });
    assert.ok(Math.abs(await page.evaluate(() => Number(getComputedStyle(document.querySelector('.dark')).opacity)) - 0.5) < 0.02);
  });

  it('shows how many summerstones the player carries, and how many pocketstones after finding one', async () => {
    await show({ stones: 0 });
    assert.equal(await see('.carried'), null);
    await show({ stones: 2 });
    const full = await page.evaluate(() => [...document.querySelectorAll('.carried i')].map((i) => i.classList.contains('full')));
    assert.deepEqual(full, [true, true, false]);
  });

  it('can be read in front of the lamp, which is the brightest thing there is', async () => {
    await page.addStyleTag({ content: 'canvas { background: rgb(255 247 224); }' }); // as bright as the picture gets behind the words
    await call('title', 'The high castle', 'Its light has gone out.');
    await call('say', 'They walk straight past you.');
    await call('hint', 'Hold Q or the right mouse button to guard.');
    await call('pockets', 'Pocketstones: 12 of 24');
    await show({ prompt: 'Set the summerstones', warmth: 60, marks: [{ id: 'a', label: 'The high castle', bearing: 0 }] }, 1);
    // One picture without the letters, but with all that lies behind them, and one with letters of a loud colour, to find them.
    const picture = async (colour) => {
      await page.evaluate((colour) => { document.body.style.webkitTextFillColor = colour; }, colour);
      return (await page.screenshot()).toString('base64');
    };
    const pictures = [await picture('transparent'), await picture('rgb(255 0 255)')];
    const names = ['.prompt', '.title .name', '.title .under', '.line', '.tip', '.pockets', '.warmth', '.compass .name'];
    const contrasts = await page.evaluate(async ([pictures, names]) => {
      const [behind, marked] = await Promise.all(pictures.map(async (png) => {
        const image = new Image();
        image.src = `data:image/png;base64,${png}`;
        await image.decode();
        const { width, height } = image;
        const to = new OffscreenCanvas(width, height).getContext('2d');
        to.drawImage(image, 0, 0);
        return to.getImageData(0, 0, width, height);
      }));
      const linear = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
      const light = (r, g, b) => 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
      const { data, width } = behind;
      const letter = (x, y) => { const i = 4 * (y * width + x); return marked.data[i] - data[i] - (marked.data[i + 1] - data[i + 1]) > 160; };
      return Object.fromEntries(names.map((name) => {
        const range = document.createRange();
        range.selectNodeContents(document.querySelector(name));
        const box = range.getBoundingClientRect();
        let sum = 0;
        let count = 0;
        for (let y = Math.floor(box.top); y < box.bottom; y++) {
          for (let x = Math.floor(box.left); x < box.right; x++) {
            if (letter(x, y) || ![[2, 0], [-2, 0], [0, 2], [0, -2]].some(([dx, dy]) => letter(x + dx, y + dy))) continue; // right beside a letter
            const i = 4 * (y * width + x);
            sum += light(data[i], data[i + 1], data[i + 2]);
            count++;
          }
        }
        const paper = getComputedStyle(document.querySelector(name)).color.match(/\d+/g).map(Number);
        return [name, count > 50 ? (light(...paper) + 0.05) / (sum / count + 0.05) : 0];
      }));
    }, [pictures, names]);
    for (const [name, contrast] of Object.entries(contrasts)) {
      const least = { '.title .name': 3, '.prompt': 7 }[name] ?? 4.5; // the word for resting stands in the middle of flames that move
      assert.ok(contrast >= least, `${name}: only ${contrast.toFixed(1)} to 1 (${JSON.stringify(contrasts)})`);
    }
  });

  describe('fits on small and large screens without anything on top of something else', () => {
    const SCREENS = [[1024, 600], [1280, 720], [1920, 1080], [2560, 1440], [760, 900]];
    const task = { title: 'Three hundred summers', text: 'Take the summerstones to the light tower at the high castle', parts: [{ text: 'The bridge: in the water, under an arch', done: true }, { text: 'The ruined hall: up in the great window', done: false }, { text: 'The waterfall: behind the water', done: false }] };
    const signs = { warmth: 30, most: 180, stones: 3, marks: [{ id: 'a', label: 'The ruined hall', bearing: 0 }] };

    const WIDE = ['.prompt', '.title', '.line', '.tip']; // they reach from edge to edge, with their words in the middle
    const wordsOf = (selector) => page.evaluate((selector) => {
      const range = document.createRange();
      range.selectNodeContents(document.querySelector(selector));
      const { left, right, top, bottom } = range.getBoundingClientRect();
      return { left, right, top, bottom };
    }, selector);

    async function apart(names, [width, height]) {
      const boxes = {};
      for (const name of names) {
        assert.ok(await see(name), `${name} cannot be seen at ${width} x ${height}`);
        boxes[name] = await (WIDE.includes(name) ? wordsOf : see)(name);
      }
      for (const [name, b] of Object.entries(boxes)) {
        assert.ok(b.left >= 0 && b.right <= width && b.top >= 0 && b.bottom <= height, `${name} sticks out at ${width} x ${height}`);
        for (const [other, o] of Object.entries(boxes)) {
          if (other <= name) continue;
          const clear = b.right <= o.left || o.right <= b.left || b.bottom <= o.top || o.bottom <= b.top;
          assert.ok(clear, `${name} and ${other} lie on top of each other at ${width} x ${height}`);
        }
      }
    }

    it('while somebody talks', async () => {
      const text = 'Now. Three stones fed that light. Summerstones. A hundred summers in the sun, each of them, and it’s all still in there. And some more words here.';
      for (const size of SCREENS) {
        await page.setViewportSize({ width: size[0], height: size[1] });
        await call('task', task);
        await show({ ...signs, talk: { name: 'Behind the gate', text, answers: ['Why don’t you?', 'Did nobody know about the stones?', 'Why did it go out?', 'I’m off.'] } }, 1);
        await apart(['.compass', '.task', '.talk .panel', '.warmth', '.carried', '.dot'], size);
      }
    });

    it('while everything else happens at once', async () => {
      for (const size of SCREENS) {
        await page.setViewportSize({ width: size[0], height: size[1] });
        await call('hush');
        await call('task', task);
        await call('title', 'The ruined hall', 'No roof. The best window in the valley.');
        await call('say', 'It’s been a poker for thirty years. Blunt as a spoon. But it’s warm, and warm is all they want.', 'Tallow');
        await call('hint', 'Hold Q or the right mouse button to guard.');
        await call('pockets', 'Pocketstones: 12 of 24');
        await show({ ...signs, prompt: 'Take the summerstone' }, 1);
        await apart(['.compass', '.task', '.prompt', '.title', '.line', '.tip', '.pockets', '.warmth', '.carried', '.dot'], size);
      }
    });
  });
});
