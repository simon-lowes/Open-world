// Checks on the keys and mouse buttons for doing things: striking, guarding, using something, picking an answer.
// They run in a real browser, on a page that has nothing but the controls. Needs Playwright; without it they are skipped.

import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import { openBrowser } from '../tools/shot.mjs';
import { serve } from '../tools/serve.mjs';

const browser = await openBrowser().catch(() => null);

describe('the controls', { skip: browser ? false : 'Playwright is not installed' }, () => {
  let web;
  let page;

  before(async () => {
    web = await serve();
  });
  after(async () => {
    await browser.close();
    web.close();
  });

  /** Opens the small page and starts to play with a click. */
  async function open({ hold }) {
    await page?.close();
    page = await browser.newPage({ viewport: { width: 400, height: 300 } });
    await page.goto(`${web.url}package.json`);
    await page.evaluate(async (hold) => {
      document.body.innerHTML = '<canvas width="400" height="300"></canvas><button>Play</button>';
      document.body.style.margin = 0;
      const button = document.querySelector('button');
      button.style.cssText = 'position:absolute;inset:0;width:400px;height:300px';
      const canvas = document.querySelector('canvas');
      if (!hold) canvas.requestPointerLock = undefined;
      const { createControls } = await import('/src/controls.js');
      const other = [];
      const controls = createControls(canvas, {
        onPlay: () => (button.style.display = 'none'),
        onPause: () => (button.style.display = 'block'),
        onKey: (code) => other.push(code),
      });
      button.addEventListener('click', () => controls.play());
      window.it = { controls, other, menus: 0 };
      addEventListener('contextmenu', (e) => (window.it.menus += e.defaultPrevented ? 0 : 1));
    }, hold);
    await page.mouse.click(200, 150);
    await page.waitForFunction((hold) => window.it.controls.playing && Boolean(document.pointerLockElement) === hold, hold);
  }

  const input = () => page.evaluate(() => ({ ...window.it.controls.input }));
  /** What one frame of the game would get, which uses it up. */
  const frame = () => page.evaluate(() => {
    const now = { ...window.it.controls.input };
    window.it.controls.spent();
    return now;
  });
  const yaw = () => page.evaluate(() => window.it.controls.look.yaw);

  for (const hold of [true, false]) {
    describe(hold ? 'when the page holds the mouse' : 'when dragging looks around', () => {
      beforeEach(() => open({ hold }));

      it('does not strike with the click that starts the game', async () => {
        const { strike, guard, use, choice } = await input();
        assert.deepEqual({ strike, guard, use, choice }, { strike: false, guard: false, use: false, choice: 0 });
      });

      it('strikes once for a click', async () => {
        await page.mouse.click(200, 150);
        assert.equal((await frame()).strike, true);
        assert.equal((await frame()).strike, false);
      });

      it('guards for as long as the right button is down', async () => {
        await page.mouse.down({ button: 'right' });
        assert.equal((await frame()).guard, true);
        assert.equal((await frame()).guard, true);
        await page.mouse.up({ button: 'right' });
        assert.equal((await frame()).guard, false);
        assert.equal((await frame()).strike, false);
      });

      it('can strike while the right button is down', async () => {
        await page.mouse.down({ button: 'right' });
        await page.mouse.click(200, 150);
        const both = await frame();
        assert.deepEqual([both.guard, both.strike], [true, true]);
        await page.mouse.up({ button: 'right' });
        assert.equal((await frame()).guard, false);
      });

      it('shows no menu of the browser', async () => {
        await page.mouse.click(200, 150, { button: 'right' });
        assert.equal(await page.evaluate(() => window.it.menus), 0);
      });

      it('does the same with R, Q, E and the numbers', async () => {
        await page.keyboard.down('KeyR');
        await page.keyboard.down('KeyR'); // the browser repeats a key that is held
        assert.equal((await frame()).strike, true);
        await page.keyboard.down('KeyR');
        assert.equal((await frame()).strike, false, 'a held key strikes once');
        await page.keyboard.up('KeyR');
        await page.keyboard.down('KeyQ');
        assert.equal((await frame()).guard, true);
        await page.keyboard.up('KeyQ');
        assert.equal((await frame()).guard, false);
        await page.keyboard.press('KeyE');
        assert.equal((await frame()).use, true);
        assert.equal((await frame()).use, false);
        await page.keyboard.press('Digit2');
        assert.equal((await frame()).choice, 2);
        assert.equal((await frame()).choice, 0);
        await page.keyboard.press('Numpad6');
        assert.equal((await frame()).choice, 6);
        assert.deepEqual(await page.evaluate(() => window.it.other), []);
      });

      it('lets go of everything in the menu', async () => {
        await page.keyboard.press('KeyE');
        await page.keyboard.down('KeyQ');
        await page.mouse.down({ button: 'right' });
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !window.it.controls.playing);
        await page.mouse.up({ button: 'right' });
        await page.mouse.click(200, 5, { button: 'right' });
        await page.keyboard.press('KeyR');
        const { strike, guard, use } = await input();
        assert.deepEqual([strike, guard, use], [false, false, false]);
      });
    });
  }

  describe('when dragging looks around, a click', () => {
    beforeEach(() => open({ hold: false }));

    it('is no strike when the mouse moved', async () => {
      const before = await yaw();
      await page.mouse.down();
      await page.mouse.move(260, 150, { steps: 3 });
      await page.mouse.up();
      assert.equal((await frame()).strike, false);
      assert.ok(Math.abs((await yaw()) - before) > 0.1);
    });

    it('is no strike when it lasts long', async () => {
      await page.mouse.down();
      await page.waitForTimeout(450);
      await page.mouse.up();
      assert.equal((await frame()).strike, false);
    });

    it('may tremble a little', async () => {
      await page.mouse.down();
      await page.mouse.move(202, 151);
      await page.mouse.up();
      assert.equal((await frame()).strike, true);
    });

    it('of the right button guards and looks around', async () => {
      const before = await yaw();
      await page.mouse.down({ button: 'right' });
      await page.mouse.move(260, 150, { steps: 3 });
      assert.equal((await frame()).guard, true);
      assert.ok(Math.abs((await yaw()) - before) > 0.1);
      await page.mouse.up({ button: 'right' });
    });
  });
});
