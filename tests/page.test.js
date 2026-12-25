// Opens the finished page in a real browser: it loads cleanly, the keys and the mouse work, and no view is too heavy.
// Needs Playwright. Without it these checks are skipped.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { openBrowser } from '../tools/shot.mjs';
import { serve } from '../tools/serve.mjs';

const MOST_DRAWS = 250;
const MOST_TRIANGLES = 1.3e6;

const browser = await openBrowser().catch(() => null);

describe('the page', { skip: browser ? false : 'Playwright is not installed' }, () => {
  const problems = [];
  const origins = new Set();
  let web;
  let page;

  before(async () => {
    web = await serve();
    page = await browser.newPage({ viewport: { width: 320, height: 180 } });
    page.on('pageerror', (e) => problems.push(e.stack));
    page.on('console', (m) => {
      if (['error', 'warning'].includes(m.type()) && !/GPU stall|GL Driver Message/.test(m.text())) problems.push(m.text());
    });
    page.on('response', (r) => r.status() >= 400 && problems.push(`${r.status()} for ${r.url()}`));
    page.on('request', (r) => origins.add(new URL(r.url()).origin));
    await page.goto(web.url);
    await page.waitForFunction(() => window.game, null, { timeout: 60_000 });
    // Without a graphics card, drawing is slow and walking does not need it. So nothing is drawn until drawOnce() asks.
    await page.evaluate(() => {
      const { quality, renderer } = window.game;
      const draw = renderer.render;
      const nothing = () => {};
      quality.frame = nothing; // always the richest picture
      renderer.render = nothing;
      // The game calls quality.frame() once in every frame, so a whole frame lies between two calls.
      window.drawOnce = () => new Promise((done) => {
        quality.frame = () => {
          renderer.render = draw;
          quality.frame = () => {
            renderer.render = quality.frame = nothing;
            done({ ...renderer.info.render });
          };
        };
      });
    });
  });

  after(async () => {
    await browser.close();
    web.close();
  });

  const player = () => page.evaluate(() => {
    const { x, y, z, yaw, pitch } = window.game.player;
    return { x, y, z, yaw, pitch };
  });

  it('opens on the ledge, looking up the valley', async () => {
    const { x, z, yaw } = await player();
    assert.ok(Math.hypot(x, z - 1430) < 12, `starts at ${x}, ${z}`);
    assert.ok(Math.abs(yaw) < 0.3);
    assert.equal(await page.title(), 'Open World');
  });

  it('starts with a click and walks with W', async () => {
    await page.mouse.click(160, 90);
    await page.waitForFunction(() => window.game.controls.playing);
    const start = await player();
    await page.keyboard.down('KeyW');
    await page.waitForFunction((s) => Math.hypot(window.game.player.x - s.x, window.game.player.z - s.z) > 2, start);
    await page.keyboard.up('KeyW');
    await page.waitForFunction(() => window.game.player.speed < 0.05);
    const end = await player();
    assert.ok(end.z < start.z - 1.5, 'walks the way the player looks');
  });

  it('looks around with the mouse', async () => {
    const before = await player();
    await page.mouse.down(); // where the browser does not let the page hold the mouse, the player drags instead
    await page.mouse.move(220, 110, { steps: 4 });
    await page.mouse.up();
    await page.waitForFunction((yaw) => Math.abs(window.game.player.yaw - yaw) > 0.05, before.yaw);
  });

  it('pauses with Escape and stands still', async () => {
    await page.keyboard.down('KeyW');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !window.game.controls.playing);
    const before = await player();
    await page.evaluate(() => new Promise((done) => setTimeout(done, 400)));
    await page.keyboard.up('KeyW');
    assert.deepEqual(await player(), before);
  });

  it('takes the player to every place, and no view is too heavy', async () => {
    const places = await page.evaluate(() => window.game.world.places);
    assert.equal(places.length, 5);
    for (const place of places) {
      await page.getByRole('button', { name: place.label }).click();
      await page.waitForFunction((p) => Math.hypot(window.game.player.x - p.x, window.game.player.z - p.z) < 3, place);
      const { calls, triangles } = await page.evaluate(() => window.drawOnce());
      assert.ok(calls < MOST_DRAWS, `${place.label}: ${calls} draws`);
      assert.ok(triangles < MOST_TRIANGLES, `${place.label}: ${triangles} triangles`);
      if (!(await page.evaluate(() => window.game.controls.playing))) continue;
      await page.evaluate(() => window.game.controls.pause());
    }
  });

  it('draws again before the player can see a change of quality', async () => {
    const order = await page.evaluate(() => new Promise((done) => {
      const { quality, renderer } = window.game;
      const { frame } = quality;
      const { render } = renderer;
      const order = [];
      quality.frame = () => order.push('size');
      renderer.render = () => order.push('picture');
      const look = setInterval(() => { // this runs between two frames, never inside one
        if (order.length < 8) return;
        clearInterval(look);
        quality.frame = frame;
        renderer.render = render;
        done(order);
      }, 20);
    }));
    assert.equal(order.at(-1), 'picture', 'a change of size empties the picture, so a new one has to follow');
  });

  it('shows no errors and loads nothing from anywhere else', () => {
    assert.deepEqual(problems, []);
    assert.deepEqual([...origins], [new URL(web.url).origin]);
  });
});
