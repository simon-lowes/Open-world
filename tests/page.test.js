// Opens the finished page in a real browser: it loads cleanly, the keys and the mouse work, and no view is too heavy.
// Needs Playwright. Without it these checks are skipped.

import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import { CASTLES, inCastle } from '../src/layout.js';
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
        const middle = new Uint8Array(4); // the colour in the middle of the picture
        const { drawingBufferWidth: width, drawingBufferHeight: height } = renderer.getContext();
        const column = new Uint8Array(4 * height); // the colours down its middle, from the bottom up
        quality.frame = () => {
          renderer.render = (...what) => {
            draw.apply(renderer, what);
            if (renderer.getRenderTarget()) return; // only a part of the picture, such as a mirror image
            const gl = renderer.getContext();
            gl.readPixels(width / 2, height / 2, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, middle);
            gl.readPixels(width / 2, 0, 1, height, gl.RGBA, gl.UNSIGNED_BYTE, column);
          };
          quality.frame = () => {
            renderer.render = quality.frame = nothing;
            const brightness = Array.from({ length: height }, (_, i) => (column[4 * i] + column[4 * i + 1] + column[4 * i + 2]) / 3);
            done({ ...renderer.info.render, middle: [...middle.slice(0, 3)], column: brightness });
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

  it('is silent before the first click and while it is paused', async () => {
    const quiet = await browser.newPage({ viewport: { width: 320, height: 180 } });
    await quiet.addInitScript(() => {
      window.heard = [];
      const Real = window.AudioContext;
      window.AudioContext = class extends Real {
        constructor(...what) {
          super(...what);
          window.heard.push(this);
        }
      };
    });
    await quiet.goto(web.url);
    await quiet.waitForFunction(() => window.game, null, { timeout: 60_000 });
    await quiet.evaluate(() => (window.game.renderer.render = () => {}));
    const state = () => quiet.evaluate(() => window.heard.map((ctx) => ctx.state));
    assert.deepEqual(await state(), []);
    await quiet.click('.ready button');
    await quiet.waitForFunction(() => window.heard[0]?.state === 'running');
    await quiet.keyboard.press('Escape');
    await quiet.waitForFunction(() => window.heard[0].state === 'suspended');
    await quiet.click('.continue');
    await quiet.waitForFunction(() => window.heard[0].state === 'running');
    assert.equal((await state()).length, 1);
    await quiet.close();
  });

  it('asks again for the mouse when the browser keeps it back for a moment after a pause', async () => {
    await page.click('.continue');
    await page.waitForFunction(() => document.pointerLockElement);
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => !document.pointerLockElement);
    await page.evaluate(() => {
      const canvas = document.querySelector('canvas');
      canvas.requestPointerLock = () => { // refuses once
        delete canvas.requestPointerLock;
        document.dispatchEvent(new Event('pointerlockerror'));
      };
    });
    await page.click('.continue');
    await page.waitForFunction(() => document.pointerLockElement, null, { timeout: 3000 });
    await page.evaluate(() => window.game.controls.pause());
  });

  it('takes the player to every place, and no view is too heavy', async () => {
    const places = await page.evaluate(() => window.game.world.places);
    assert.equal(places.length, 8);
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

  it('shows rock in the shade as dark, but not as black', async () => {
    const { middle } = await page.evaluate(() => {
      const { player, controls, world } = window.game;
      Object.assign(player, { x: -502, y: world.heightAt(-502, -628), z: -628 }); // on the path up the peak, facing the wall
      Object.assign(controls.look, { yaw: 3.76, pitch: 0 });
      return window.drawOnce();
    });
    const brightness = (middle[0] + middle[1] + middle[2]) / 3;
    assert.ok(brightness > 60 && brightness < 110, `the wall is ${middle}`);
  });

  it('shows the big stone one the same way, from the side where it is darkest', async () => {
    const { middle } = await page.evaluate(() => {
      const { player, controls, session, world } = window.game;
      const { x, y, z } = session.adventure.folk.all.find((f) => f.group === 'waterfall' && f.k.size === 'big'); // asleep in the meadow
      const [east, south] = [0.9, -0.44]; // away from the sun
      Object.assign(player, { x: x + 4 * east, y: world.heightAt(x + 4 * east, z + 4 * south), z: z + 4 * south });
      Object.assign(controls.look, { yaw: Math.atan2(east, south), pitch: Math.atan2(y + 0.9 - (player.y + 1.7), 4) });
      return window.drawOnce();
    });
    const brightness = (middle[0] + middle[1] + middle[2]) / 3;
    assert.ok(brightness > 60 && brightness < 110, `the stone is ${middle}`);
  });

  /** What people see in a castle: from one spot in it, `up` metres high, towards another. */
  function lookIn(id, from, up, to, pitch) {
    const site = CASTLES.find((c) => c.id === id);
    const [[x, z], [aimX, aimZ]] = [inCastle(site, ...from), inCastle(site, ...to)];
    return page.evaluate(({ x, y, z, yaw, pitch }) => {
      const { player, controls } = window.game;
      Object.assign(player, { x, y, z });
      Object.assign(controls.look, { yaw, pitch });
      return window.drawOnce();
    }, { x, y: site.y + up, z, yaw: Math.atan2(x - aimX, z - aimZ), pitch });
  }
  const lookInFarCastle = (...view) => lookIn('high', ...view);

  it('shows nothing too heavy in the far castle either', async () => {
    for (const [what, ...view] of [
      ['the whole valley from the top of the tower', [-44, -4.2], 43, [-64, 60], -0.12],
      ['the front court', [15, 15], 8.4, [-20, 8], 0.05],
      ['the way up the stairs', [-39.6, -11], 8.4, [-50, -11], 0.5],
    ]) {
      const { calls, triangles } = await lookInFarCastle(...view);
      assert.ok(calls < MOST_DRAWS, `${what}: ${calls} draws`);
      assert.ok(triangles < MOST_TRIANGLES, `${what}: ${triangles} triangles`);
    }
  });

  it('shows nothing too heavy in the lake castle, with all its people', async () => {
    for (const [what, ...view] of [
      ['the fire, the tents and the washing', [5.5, 24], 0, [14, 19], 0],
      ['the yard from its far end', [30, -10], 0, [14, 22], 0.05],
      ['the way out, from behind the gate', [0.6, 27], 0, [0.8, 40], 0],
      ['the garden', [14.6, -14], 0, [8, -26], 0],
    ]) {
      const { calls, triangles } = await lookIn('lake', ...view);
      assert.ok(calls < MOST_DRAWS, `${what}: ${calls} draws`);
      assert.ok(triangles < MOST_TRIANGLES, `${what}: ${triangles} triangles`);
    }
  });

  it('lets no sunlight slip in behind the foot of a wall', async () => {
    for (const [what, ...view] of [
      ['on the paving of the far castle', 'high', [-36.05, -0.62], 8.4, [-38.18, -0.09], -0.66], // in the shade of the outer wall, two metres from it
      ['on the ground of the lake castle', 'lake', [-2.4, 6.6], 0, [-2.8, 5], -0.85], // before the shady side of the palace
    ]) {
      const { column } = await lookIn(...view);
      const [floor, wall] = [column[10], column.at(-10)];
      assert.ok(Math.max(floor, wall) < 150, `${what} this is not in the shade: ${floor.toFixed(0)} and ${wall.toFixed(0)}`);
      const between = column.filter((v) => Math.abs(v - floor) > 14 && Math.abs(v - wall) > 14); // one or two where they meet
      assert.ok(between.length < 3, `${what}, between a floor of ${floor.toFixed(0)} and a wall of ${wall.toFixed(0)}, there is a strip of ${between.map((v) => v.toFixed(0))}`);
    }
  });

  it('can let light roll over a darkened valley: bright up to the ring, dark beyond it', async () => {
    const top = [-44, -4.2];
    const over = [40, 900]; // out over the valley
    const plain = await lookInFarCastle(top, 43, over, -0.12);
    /** As if the lamp had been burning for so many seconds (src/dawn.js). */
    const burning = (seconds) => page.evaluate((lit) => Object.defineProperty(window.game.session.adventure, 'lit', { get: () => lit, configurable: true }), seconds);
    const mean = (column, from, to) => {
      const part = column.slice(Math.round(from * column.length), Math.round(to * column.length));
      return part.reduce((a, b) => a + b, 0) / part.length;
    };
    await burning(1.6); // the light is drawn in, and has not broken out yet
    const dark = await lookInFarCastle(top, 43, over, -0.12);
    await burning(6.03); // the ring is 1100 m away
    const lit = await lookInFarCastle(top, 43, over, -0.12);
    await burning(-1);
    const again = await lookInFarCastle(top, 43, over, -0.12);
    // The column runs from the bottom of the picture up: the castle, the meadows from about 0.4, the far cliffs, the sky.
    assert.ok(mean(dark.column, 0, 1) < 0.75 * mean(plain.column, 0, 1), 'the valley is dark');
    assert.ok(mean(lit.column, 0.41, 0.48) > 1.1 * mean(plain.column, 0.41, 0.48), 'the ring has just been here');
    assert.ok(mean(lit.column, 0.55, 0.65) < 1.02 * mean(dark.column, 0.55, 0.65), 'but not yet here');
    assert.ok(Math.abs(mean(again.column, 0, 1) - mean(plain.column, 0, 1)) < 2, 'and nothing of it stays');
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

  describe('the adventure', () => {
    let visit;

    /** Opens the page, or opens it again, and waits until one can play. */
    async function open() {
      await visit.goto(web.url);
      await visit.waitForFunction(() => window.game, null, { timeout: 60_000 });
      await visit.evaluate(() => (window.game.renderer.render = () => {}));
    }
    const sword = () => visit.evaluate(() => window.game.session.adventure.things.sword);
    const words = () => visit.evaluate(() => document.querySelector('.playing .talk.seen .words')?.textContent);

    before(async () => {
      visit = await browser.newPage({ viewport: { width: 660, height: 400 } });
      visit.setDefaultTimeout(10_000);
      visit.on('pageerror', (e) => problems.push(e.stack));
      await open();
    });

    it('begins with a talk beside the campfire, key by key', async () => {
      assert.equal(await visit.textContent('.start'), 'Click to walk');
      await visit.click('.start');
      await visit.evaluate(async () => {
        const { placesIn } = await import('/src/quest/places.js');
        const { player, controls, world, session } = window.game;
        const { keeper } = placesIn(world);
        Object.assign(player, { x: keeper.x - 1.6, z: keeper.z + 1.4, y: world.heightAt(keeper.x - 1.6, keeper.z + 1.4) });
        controls.look.yaw = Math.atan2(player.x - keeper.x, player.z - keeper.z) + 0.8;
        session.adventure.jumped();
      });
      await visit.waitForSelector('.playing .prompt.seen');
      await visit.keyboard.press('KeyE');
      await visit.waitForSelector('.playing .talk.seen');
      await visit.waitForTimeout(1500);
      const [face, panel] = await visit.evaluate(() => { // where they are on the screen, from the top
        const { x, y, z } = window.game.session.adventure.signs.talk.face;
        const at = window.game.camera.position.clone().set(x, y, z).project(window.game.camera);
        return [{ x: at.x, y: (innerHeight * (1 - at.y)) / 2, ahead: at.z < 1 }, document.querySelector('.playing .talk .panel').getBoundingClientRect().top];
      });
      assert.ok(face.ahead && Math.abs(face.x) < 0.5 && face.y > 0 && face.y < panel - 20, `the words begin at ${panel}, and the face is at ${JSON.stringify(face)}`);
      const heard = new Set();
      for (let i = 0; i < 60 && (await sword()) !== 'hand'; i++) {
        heard.add(await words());
        await visit.keyboard.press('KeyE');
        await visit.waitForTimeout(150);
      }
      assert.equal(await sword(), 'hand');
      assert.ok(heard.size >= 5, [...heard].join(' / '));
      await visit.waitForSelector('.playing .task.seen');
    });

    it('is still there after the page has been closed', async () => {
      await visit.keyboard.press('Escape');
      await visit.waitForSelector('.paused .quest');
      assert.match(await visit.textContent('.paused .quest'), /stone/i);
      await open();
      assert.equal(await visit.textContent('.start'), 'Continue');
      assert.equal(await sword(), 'hand');
      const { x, z } = await visit.evaluate(() => window.game.player);
      assert.ok(Math.hypot(x - 48.5, z - 1215) < 12, `at ${x}, ${z}`);
      await visit.click('.start');
      await visit.waitForFunction(() => window.game.controls.playing);
      await visit.keyboard.press('Escape');
      await visit.click('.places button:nth-child(1)');
      assert.ok((await visit.evaluate(() => window.game.session.places.map((p) => p.id))).includes('camp'));
    });

    it('can be begun again after a question, and the game before is kept', async () => {
      await open();
      await visit.click('.ready .again');
      await visit.click('.sure .no');
      assert.equal(await sword(), 'hand');
      await visit.click('.ready .again');
      await visit.click('.sure .yes');
      await visit.waitForFunction(() => window.game.controls.playing);
      assert.equal(await sword(), 'fire');
      assert.ok((await visit.evaluate(() => window.game.player.z)) > 1400, 'on the ledge');
      await visit.keyboard.press('Escape');
      assert.match(await visit.textContent('.other'), /no summerstones yet/);
      await visit.click('.other');
      await visit.waitForFunction(() => window.game.controls.playing);
      assert.equal(await sword(), 'hand');
      await visit.close();
    });
  });

  // As a chat app shows it: in a frame from another site that may not hold the mouse, beside something to type in.
  describe('beside a chat', () => {
    let chat;
    let game;

    before(async () => {
      chat = await browser.newPage({ viewport: { width: 660, height: 500 } });
      await chat.goto(`${web.url}src/style.css`); // any small file: it only has to be on the first site
      const site = web.url.replace('localhost', '127.0.0.1');
      const frame = `<iframe src="${site}" width="640" height="400" sandbox="allow-scripts allow-same-origin"></iframe>`;
      await chat.setContent(`<textarea></textarea>${frame}`, { waitUntil: 'commit' });
      game = await (await chat.$('iframe')).contentFrame();
      await game.waitForFunction(() => window.game, null, { timeout: 60_000 });
      await game.evaluate(() => (window.game.renderer.render = () => {}));
    });

    it('pauses when the player clicks on the chat, because the keys now go there', async () => {
      await game.click('.ready button');
      await game.waitForFunction(() => window.game.controls.playing);
      await chat.click('textarea');
      await game.waitForFunction(() => !window.game.controls.playing, null, { timeout: 5000 });
    });

    it('does not take the keys back from the chat', async () => {
      await chat.keyboard.type('hello');
      assert.equal(await chat.inputValue('textarea'), 'hello');
    });

    it('goes on after a click on Continue, and has the keys again', async () => {
      await game.click('.continue');
      await game.waitForFunction(() => window.game.controls.playing);
      await chat.keyboard.down('KeyW');
      await game.waitForFunction(() => window.game.controls.input.forward === 1, null, { timeout: 5000 });
      await chat.keyboard.up('KeyW');
    });
  });

  it('shows no errors and loads nothing from anywhere else', () => {
    assert.deepEqual(problems, []);
    assert.deepEqual([...origins], [new URL(web.url).origin]);
  });
});
