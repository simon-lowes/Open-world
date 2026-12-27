// Checks on keeping a saved game: in this browser, and in the player's own place on claude.ai when the page runs there.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { createSaves } from '../src/saves.js';

const PLACE = 'data/users/me/adventure';

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 }));
afterEach(() => mock.timers.reset());

/** Let everything that is ready happen, and then `ms` more. */
async function pass(ms = 0) {
  for (let left = ms; ; left -= 500) {
    for (let i = 0; i < 30; i++) await null;
    if (left <= 0) return;
    mock.timers.tick(Math.min(500, left));
  }
}

const browser = (text = null) => ({
  text,
  getItem() {
    return this.text;
  },
  setItem(key, value) {
    this.text = value;
  },
  get game() {
    return JSON.parse(this.text);
  },
});

/** Stands in for claude.ai: one document for each player. `slow` is how long a read takes. */
function site({ game = null, slow = 0, id = 'me', offline = false, refuse = () => null, db = true } = {}) {
  const wait = (ms) => ms && new Promise((done) => setTimeout(done, ms));
  const it = { documents: new Map(game ? [[PLACE, game]] : []), writes: 0, writing: 0, together: 0 };
  const doc = (path) => ({
    async get() {
      await wait(slow);
      const data = offline ? undefined : it.documents.get(path);
      return { exists: Boolean(data), data: () => data && Object.freeze(structuredClone(data)), metadata: { fromCache: offline } };
    },
    async set(data) {
      it.writes++;
      it.together = Math.max(it.together, ++it.writing);
      await wait(200);
      it.writing--;
      const code = refuse(it.writes);
      if (code) throw Object.assign(new Error(code), { code });
      it.documents.set(path, structuredClone(data));
    },
  });
  it.use = async (name) => (name === 'db' ? (db ? { doc } : null) : { id: async () => id });
  Object.defineProperty(it, 'game', { get: () => it.documents.get(PLACE) });
  return it;
}

const at = (steps, more = {}) => ({ version: 1, at: 500, run: 1, steps, ...more });
const inText = (game) => JSON.stringify(game);

describe('a saved game', () => {
  it('is there again on the next visit', async () => {
    const storage = browser();
    createSaves({ storage }).save({ run: 1, steps: 3, stones: ['bridge'] });
    const { best } = createSaves({ storage });
    assert.equal(best.steps, 3);
    assert.deepEqual(best.stones, ['bridge']);
  });

  it('is none for someone who never played', async () => {
    const saves = createSaves({ storage: browser(), claude: site() });
    assert.equal(saves.best, null);
    assert.equal(await saves.ready, null);
  });

  it('stays the furthest one: a step back is not kept', () => {
    const storage = browser();
    const saves = createSaves({ storage });
    saves.save({ run: 1, steps: 5 });
    saves.save({ run: 1, steps: 2 });
    assert.equal(saves.best.steps, 5);
    assert.equal(storage.game.steps, 5);
  });

  it('gives way when the player starts again', () => {
    const storage = browser();
    const saves = createSaves({ storage });
    saves.save({ run: 1, steps: 9 });
    saves.save({ run: 2, steps: 0 });
    assert.equal(createSaves({ storage }).best.run, 2);
  });

  it('keeps the newest place in the same step, even when the clock was put back', () => {
    const saves = createSaves({ storage: browser(inText(at(4, { at: 99999, x: 1 }))) });
    saves.save({ run: 1, steps: 4, x: 2 });
    assert.equal(saves.best.x, 2);
  });
});

describe('a browser that keeps nothing', () => {
  const broken = {
    getItem() {
      throw new Error('denied');
    },
    setItem() {
      throw new Error('full');
    },
  };

  it('does not stop the game', () => {
    const saves = createSaves({ storage: broken });
    saves.save({ run: 1, steps: 1 });
    assert.equal(saves.best.steps, 1);
  });

  it('is not needed on claude.ai', async () => {
    const claude = site({ game: at(6) });
    const saves = createSaves({ storage: broken, claude });
    assert.equal((await saves.ready).steps, 6);
  });

  it('may hold something else under that name', () => {
    for (const text of ['', 'hello', '3', 'null', '[]', '{}', inText({ version: 7, run: 1, steps: 2, at: 1 }), inText(at('4')), inText(at(null))]) {
      assert.equal(createSaves({ storage: browser(text) }).best, null, text);
    }
  });
});

describe('a saved game on claude.ai', () => {
  it('is found on another computer', async () => {
    const claude = site({ game: at(6) });
    const storage = browser();
    const saves = createSaves({ storage, claude });
    assert.equal((await saves.ready).steps, 6);
    assert.equal(storage.game.steps, 6, 'and it is kept in this browser too');
  });

  it('is written when the browser has the furthest one', async () => {
    const claude = site({ game: at(2) });
    const saves = createSaves({ storage: browser(inText(at(6))), claude });
    assert.equal(saves.best.steps, 6, 'the one in the browser is there at once');
    await pass(1000);
    assert.equal(claude.game.steps, 6);
  });

  it('is not written for someone who only looks', async () => {
    const claude = site();
    createSaves({ storage: browser(), claude });
    await pass(60000);
    assert.equal(claude.writes, 0);
  });

  it('is not written again when nothing changed', async () => {
    const claude = site({ game: at(6) });
    createSaves({ storage: browser(inText(at(6))), claude });
    await pass(60000);
    assert.equal(claude.writes, 0);
  });

  it('does not make anyone wait for more than ten seconds', async () => {
    const saves = createSaves({ storage: browser(inText(at(3))), claude: site({ game: at(6), slow: 60000 }) });
    let found;
    saves.ready.then((game) => (found = game));
    await pass(9000);
    assert.equal(found, undefined);
    await pass(1500);
    assert.equal(found.steps, 3);
  });

  it('is never overwritten before it has been read', async () => {
    const claude = site({ game: at(6), slow: 30000 });
    const saves = createSaves({ storage: browser(), claude });
    saves.save({ run: 1, steps: 1 });
    await pass(29000);
    assert.equal(claude.writes, 0);
    await pass(60000);
    assert.equal(claude.game.steps, 6, 'the further game stays');
    saves.save({ run: 1, steps: 2 });
    await pass(60000);
    assert.equal(claude.game.steps, 6);
  });

  it('is not overwritten when it cannot be seen, because the computer is offline', async () => {
    const claude = site({ offline: true });
    const saves = createSaves({ storage: browser(), claude });
    saves.save({ run: 1, steps: 1 });
    await pass(60000);
    assert.equal(claude.writes, 0);
  });

  it('is written one at a time, and not at every change', async () => {
    const claude = site();
    const saves = createSaves({ storage: browser(), claude });
    await pass();
    for (let steps = 1; steps <= 60; steps++) {
      saves.save({ run: 1, steps });
      await pass(1000);
    }
    await pass(20000);
    assert.equal(claude.game.steps, 60);
    assert.equal(claude.together, 1);
    assert.ok(claude.writes >= 4 && claude.writes <= 15, `${claude.writes} writes in a minute`);
  });

  it('is tried again after a fault', async () => {
    const claude = site({ refuse: (n) => n <= 2 && 'unavailable' });
    const saves = createSaves({ storage: browser(), claude });
    saves.save({ run: 1, steps: 4 });
    await pass(120000);
    assert.equal(claude.game.steps, 4);
  });

  it('is left alone when it keeps failing', async () => {
    const claude = site({ refuse: () => 'quota_exceeded' });
    const storage = browser();
    const saves = createSaves({ storage, claude });
    for (let steps = 1; steps <= 60; steps++) {
      saves.save({ run: 1, steps });
      await pass(10000);
    }
    assert.ok(claude.writes <= 6, `${claude.writes} tries`);
    assert.equal(storage.game.steps, 60);
  });

  for (const [name, claude] of Object.entries({
    'without storage': site({ db: false }),
    'when signed out': site({ id: null }),
    'with a fault at the start': { use: async () => Promise.reject(new Error('no')) },
    'with something else under that name': {},
  })) {
    it(`does without it ${name}`, async () => {
      const storage = browser();
      const saves = createSaves({ storage, claude });
      saves.save({ run: 1, steps: 2 });
      assert.equal((await saves.ready).steps, 2);
      await pass(30000);
      assert.equal(storage.game.steps, 2);
    });
  }
});
