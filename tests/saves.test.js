// Checks on keeping saved games: in this browser, and in the player's own place on claude.ai when the page runs there.

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it, mock } from 'node:test';
import { createSaves } from '../src/saves.js';

const PLACE = 'data/users/me/adventure';
const NAME = 'open-world:adventure';

beforeEach(() => mock.timers.enable({ apis: ['setTimeout', 'Date'], now: 1000 }));
afterEach(() => mock.timers.reset());

/** Let everything that is ready happen, and then `ms` more. */
async function pass(ms = 0) {
  for (let left = ms; ; left -= 500) {
    for (let i = 0; i < 40; i++) await null;
    if (left <= 0) return;
    mock.timers.tick(Math.min(500, left));
  }
}

/** A game begun at this time, saved `n` times, that got `steps` far. */
const game = (began, n, steps = n) => ({ began, n, state: { steps } });
const book = (...games) => JSON.stringify({ version: 1, games });
const gamesIn = (text) => JSON.parse(text).games;
/** What the page believes of a saved game. */
const read = (state) => (Number.isFinite(state?.steps) ? { ...state } : null);

const browser = (text = null) => ({
  all: new Map(text === null ? [] : [[NAME, text]]),
  getItem(key) {
    return this.all.get(key) ?? null;
  },
  setItem(key, value) {
    this.all.set(key, value);
  },
  get games() {
    return gamesIn(this.all.get(NAME));
  },
});

/** Stands in for claude.ai: one document for each player. `slow` is how long a read takes. */
function site({ text = null, slow = 0, id = 'me', offline = false, refuse = () => null, db = true } = {}) {
  const wait = (ms) => ms && new Promise((done) => setTimeout(done, ms));
  const it = { documents: new Map(text ? [[PLACE, { text }]] : []), writes: 0, writing: 0, together: 0 };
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
  Object.defineProperty(it, 'games', { get: () => gamesIn(it.documents.get(PLACE).text) });
  return it;
}

const open = (more = {}) => createSaves({ storage: browser(), read, ...more });
const steps = (saved) => saved?.state.steps;

describe('a saved game', () => {
  it('is there again on the next visit', () => {
    const storage = browser();
    open({ storage }).save({ steps: 3, stones: ['bridge'] });
    const { last } = open({ storage });
    assert.deepEqual(last.state, { steps: 3, stones: ['bridge'] });
  });

  it('is none for someone who never played', async () => {
    const saves = open({ claude: site() });
    assert.equal(saves.last, null);
    assert.equal(saves.other, null);
    assert.equal(await saves.ready, null);
  });

  it('is the newest state of the game that is played', () => {
    const storage = browser();
    const saves = open({ storage });
    saves.save({ steps: 5 });
    saves.save({ steps: 4 });
    assert.equal(steps(open({ storage }).last), 4);
    assert.equal(storage.games.length, 1);
  });

  it('goes on in the same game', () => {
    const storage = browser(book(game(100, 5)));
    const saves = open({ storage });
    saves.play(saves.last);
    saves.save({ steps: 6 });
    assert.deepEqual(storage.games, [game(100, 6)]);
  });

  it('is kept when the player starts again', () => {
    const storage = browser(book(game(100, 5)));
    const saves = open({ storage });
    saves.play(null);
    assert.equal(steps(saves.other), 5, 'one can go back to it right away');
    saves.save({ steps: 0 });
    const next = open({ storage });
    assert.equal(steps(next.last), 0);
    next.play(next.last);
    assert.equal(steps(next.other), 5);
  });

  it('is there to go back to, and then the other one is', () => {
    const storage = browser(book(game(200, 8, 1), game(100, 5)));
    const saves = open({ storage });
    saves.play(saves.last);
    saves.play(saves.other);
    assert.equal(steps(saves.other), 1);
    saves.save({ steps: 6 });
    assert.deepEqual(open({ storage }).last, game(100, 9, 6), 'the one that was played last comes first');
    assert.equal(storage.games.length, 2);
  });

  it('is one of two: the one before those goes', () => {
    const storage = browser(book(game(200, 8, 1), game(100, 5)));
    const saves = open({ storage });
    saves.play(null);
    saves.save({ steps: 0 });
    assert.deepEqual(storage.games.map(steps), [0, 1]);
  });

  it('counts as newer, even when the clock was put back', () => {
    const storage = browser(book(game(99999, 4)));
    const saves = open({ storage });
    saves.play(null);
    saves.save({ steps: 0 });
    assert.equal(steps(open({ storage }).last), 0);
  });

  it('of another window is not lost', () => {
    const storage = browser(book(game(100, 5)));
    const [one, two] = [open({ storage }), open({ storage })];
    one.play(one.last);
    two.play(null);
    two.save({ steps: 0 });
    one.save({ steps: 6 });
    assert.deepEqual(storage.games.map(steps).sort(), [0, 6]);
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
    const saves = open({ storage: broken });
    saves.save({ steps: 1 });
    assert.equal(steps(saves.last), 1);
  });

  it('is not needed on claude.ai', async () => {
    const saves = open({ storage: broken, claude: site({ text: book(game(100, 6)) }) });
    assert.equal(steps(await saves.ready), 6);
  });

  it('may hold something else under that name, which is put aside and not thrown away', () => {
    const odd = ['', 'hello', '3', 'null', '[]', '{}', '{"version":1}', '{"version":1,"games":3}', book(null, 3), book({ began: 1, n: 1, state: { steps: 'x' } }), book({ began: '1', n: 1, state: { steps: 1 } }), JSON.stringify({ version: 7, games: [game(1, 2)] })];
    for (const text of odd) {
      const storage = browser(text);
      const saves = open({ storage });
      assert.equal(saves.last, null, text);
      saves.save({ steps: 1 });
      assert.equal(steps(open({ storage }).last), 1);
      assert.equal(storage.getItem(`${NAME}:unreadable`), text);
    }
  });

  it('gives what it still has of a damaged text', () => {
    assert.deepEqual(open({ storage: browser(book({ began: 9, n: 1 }, game(5, 3))) }).last, game(5, 3));
  });
});

describe('a saved game on claude.ai', () => {
  it('is found on another computer', async () => {
    const claude = site({ text: book(game(100, 6)) });
    const storage = browser();
    const saves = open({ storage, claude });
    assert.equal(steps(await saves.ready), 6);
    assert.deepEqual(storage.games, [game(100, 6)], 'and it is kept in this browser too');
  });

  it('tells the page when it turns up late', async () => {
    let told = 0;
    const saves = open({ claude: site({ text: book(game(100, 6)), slow: 30000 }), onFound: () => told++ });
    await pass(20000);
    assert.equal(await saves.ready, null);
    assert.equal(told, 0);
    await pass(20000);
    assert.equal(told, 1);
    assert.equal(steps(saves.last), 6);
  });

  it('is written when the browser has the further one', async () => {
    const claude = site({ text: book(game(100, 2)) });
    const saves = open({ storage: browser(book(game(100, 6))), claude });
    assert.equal(steps(saves.last), 6, 'the one in the browser is there at once');
    await pass(1000);
    assert.deepEqual(claude.games, [game(100, 6)]);
  });

  it('is not written for someone who only looks', async () => {
    const claude = site();
    open({ claude });
    await pass(60000);
    assert.equal(claude.writes, 0);
  });

  it('is not written again when nothing changed', async () => {
    const claude = site({ text: book(game(100, 6)) });
    open({ storage: browser(book(game(100, 6))), claude });
    await pass(60000);
    assert.equal(claude.writes, 0);
  });

  it('does not make anyone wait for more than ten seconds', async () => {
    const saves = open({ storage: browser(book(game(100, 3))), claude: site({ text: book(game(100, 6)), slow: 60000 }) });
    let found;
    saves.ready.then((last) => (found = last));
    await pass(9000);
    assert.equal(found, undefined);
    await pass(1500);
    assert.equal(steps(found), 3);
  });

  it('is never lost to a new game that was begun before it was found', async () => {
    const claude = site({ text: book(game(100, 6)), slow: 30000 });
    const saves = open({ claude });
    saves.play(null);
    saves.save({ steps: 0 });
    await pass(29000);
    assert.equal(claude.writes, 0, 'nothing is written before it has been read');
    await pass(60000);
    assert.deepEqual(claude.games.map(steps), [0, 6]);
    assert.equal(steps(saves.other), 6);
  });

  it('is never lost to an older state of the same game: then they are two', async () => {
    const claude = site({ text: book(game(100, 60)), slow: 30000 });
    const storage = browser(book(game(100, 5)));
    const saves = open({ storage, claude });
    saves.play(saves.last); // the player is quicker than claude.ai
    saves.save({ steps: 6 });
    await pass(60000);
    assert.deepEqual(claude.games.map(steps), [6, 60]);
    assert.equal(steps(saves.other), 60);
    saves.save({ steps: 7 });
    await pass(60000);
    assert.deepEqual(claude.games.map(steps), [7, 60]);
    assert.deepEqual(storage.games.map(steps), [7, 60]);
  });

  it('is never lost to a page that was left open while the player went on somewhere else', async () => {
    const claude = site();
    const [old, other] = [open({ claude }), open({ claude })];
    await pass();
    old.save({ steps: 1 });
    await pass(20000);
    const saves = open({ claude });
    await pass(1000);
    saves.play(saves.last);
    for (let i = 2; i < 9; i++) saves.save({ steps: i });
    await pass(20000);
    assert.equal(steps(claude.games[0]), 8);
    old.save({ steps: 1.5 });
    await pass(20000);
    assert.deepEqual(claude.games.map(steps), [1.5, 8]);
    assert.equal(other.last, null);
  });

  it('is not overwritten when it cannot be seen, because the computer is offline', async () => {
    const claude = site({ offline: true });
    const saves = open({ claude });
    saves.save({ steps: 1 });
    await pass(60000);
    assert.equal(claude.writes, 0);
  });

  it('is left alone when it comes from a newer version of the game', async () => {
    const text = JSON.stringify({ version: 7, games: [] });
    const claude = site({ text });
    const saves = open({ claude });
    saves.save({ steps: 1 });
    await pass(60000);
    assert.equal(claude.documents.get(PLACE).text, text);
  });

  it('is written one at a time, and not at every change', async () => {
    const claude = site();
    const saves = open({ claude });
    await pass();
    for (let i = 1; i <= 60; i++) {
      saves.save({ steps: i });
      await pass(1000);
    }
    await pass(20000);
    assert.equal(steps(claude.games[0]), 60);
    assert.equal(claude.together, 1);
    assert.ok(claude.writes >= 4 && claude.writes <= 15, `${claude.writes} writes in a minute`);
  });

  it('is tried again after a fault', async () => {
    const claude = site({ refuse: (n) => n <= 2 && 'unavailable' });
    const saves = open({ claude });
    saves.save({ steps: 4 });
    await pass(120000);
    assert.equal(steps(claude.games[0]), 4);
  });

  it('is left alone when it keeps failing', async () => {
    const claude = site({ refuse: () => 'quota_exceeded' });
    const storage = browser();
    const saves = open({ storage, claude });
    for (let i = 1; i <= 60; i++) {
      saves.save({ steps: i });
      await pass(10000);
    }
    assert.ok(claude.writes <= 6, `${claude.writes} tries`);
    assert.equal(steps(storage.games[0]), 60);
  });

  for (const [name, claude] of Object.entries({
    'without storage': site({ db: false }),
    'when signed out': site({ id: null }),
    'with a fault at the start': { use: async () => Promise.reject(new Error('no')) },
    'with something else under that name': {},
  })) {
    it(`does without it ${name}`, async () => {
      const storage = browser();
      const saves = open({ storage, claude });
      saves.save({ steps: 2 });
      assert.equal(steps(await saves.ready), 2);
      await pass(30000);
      assert.equal(steps(storage.games[0]), 2);
    });
  }
});
