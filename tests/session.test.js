// Checks on the game that is being played: where it begins, when it is kept, and how one gets from one game to another.

import assert from 'node:assert/strict';
import { describe, it, mock } from 'node:test';
import { LATER, LEDGE, PLACES } from '../src/layout.js';
import { createPlayer } from '../src/player.js';
import { THINGS } from '../src/quest/places.js';
import { createSession } from '../src/quest/session.js';
import { readState } from '../src/quest/state.js';
import { createSaves } from '../src/saves.js';
import { apart, DT, places, spot, world } from './valley.js';
import { saved } from './quest.js';
import { keys } from './yard.js';

mock.timers.enable({ apis: ['setTimeout'] }); // nothing here takes real time

const browser = () => ({
  all: new Map(),
  getItem(key) {
    return this.all.get(key) ?? null;
  },
  setItem(key, value) {
    this.all.set(key, value);
  },
});

/** Somebody opens the page in this browser. */
function visit(storage = browser(), more = {}) {
  const saves = createSaves({ storage, read: (state) => readState(state, THINGS), ...more });
  const player = createPlayer(world, world.places[0]);
  const it = { saves, player, storage, looks: [], begun: 0 };
  it.session = createSession({ world, places, saves, player, onLook: (at) => it.looks.push(at), onBegin: () => it.begun++ });
  it.wait = (seconds, pressed = {}) => {
    for (let t = 0; t < seconds; t += DT) it.session.step(DT, keys(pressed));
    return it;
  };
  /** The page is closed. */
  it.leave = () => {
    it.session.keep();
    return storage;
  };
  return it;
}

/** A browser with this game in it. */
function browserWith(state) {
  const storage = browser();
  createSaves({ storage, read: (s) => readState(s, THINGS) }).save(state);
  return storage;
}
const meadow = { ...spot('camp', 14, 6), yaw: 1.2, pitch: 0.1 };
const beside = { ...spot('waterfall', 11, 26), yaw: 0, pitch: 0 }; // the big one
const top = { ...spot('high', -44, -4.2, 43), yaw: -2, pitch: -0.1 }; // on the tower

describe('a new game', () => {
  it('begins on the ledge, looking up the valley', () => {
    const { player, looks, session } = visit();
    assert.ok(apart(player, LEDGE) < 0.1);
    assert.ok(Math.abs(player.y - world.heightAt(LEDGE.x, LEDGE.z)) < 0.05);
    assert.deepEqual([looks[0].yaw, looks[0].pitch], [LEDGE.yaw, LEDGE.pitch]);
    assert.equal(session.adventure.things.sword, 'fire');
  });

  it('is not worth keeping before the player has a sword', () => {
    const storage = visit().wait(25, { forward: 1 }).leave();
    assert.equal(storage.all.size, 0);
  });
});

describe('a saved game', () => {
  it('goes on where the player stood, even at the top of a tower', () => {
    for (const place of [meadow, top]) {
      const { player, looks } = visit(browserWith(saved({ stones: ['ruins'], place })));
      assert.ok(apart(player, place) < 0.1 && Math.abs(player.y - place.y) < 0.1, `at ${player.x}, ${player.y}, ${player.z}`);
      assert.deepEqual([looks[0].yaw, looks[0].pitch], [place.yaw, place.pitch]);
    }
  });

  it('is kept every now and then while the player walks', () => {
    const it = visit(browserWith(saved({ place: meadow })));
    const before = it.saves.last.n;
    it.wait(15);
    assert.equal(it.saves.last.n, before);
    it.wait(10);
    assert.equal(it.saves.last.n, before + 1);
  });

  it('is not kept in the middle of a fight, but as soon as it is over', () => {
    const it = visit(browserWith(saved({ stones: ['bridge'], place: beside }))); // beside the big one
    const before = it.saves.last.n;
    it.session.adventure.folk.me.hp = 1e6;
    it.session.adventure.folk.rouse('waterfall');
    it.wait(30);
    assert.ok(it.session.adventure.signs.danger, 'somebody is up');
    assert.equal(it.saves.last.n, before);
    it.session.goTo(PLACES[0]);
    it.wait(0.5);
    assert.equal(it.saves.last.n, before + 1);
  });

  it('is kept when the player stops, and not twice for nothing', () => {
    const it = visit(browserWith(saved({ place: meadow })));
    const before = it.saves.last.n;
    it.session.keep();
    assert.equal(it.saves.last.n, before, 'nothing has happened yet');
    it.wait(1, { forward: 1 });
    it.leave();
    it.leave();
    assert.equal(it.saves.last.n, before + 1);
    const again = visit(it.storage);
    assert.ok(apart(again.player, it.player) < 0.3 && apart(again.player, meadow) > 2, 'and that is where it goes on');
  });

  it('is not worse for having been opened and left alone', () => {
    const storage = browserWith(saved({ place: top }));
    visit(storage).leave();
    assert.ok(Math.abs(visit(storage).player.y - top.y) < 0.1);
  });
});

describe('another game', () => {
  it('can be begun at any time, and the one before it is still there', () => {
    const it = visit(browserWith(saved({ stones: ['ruins', 'bridge'], place: meadow })));
    assert.equal(it.session.other, null);
    it.wait(1, { forward: 1 });
    const left = { ...it.player };
    it.session.restart();
    assert.ok(apart(it.player, LEDGE) < 0.1);
    assert.equal(it.session.adventure.things.sword, 'fire');
    assert.match(it.session.other, /two summerstones/);
    it.wait(1);
    it.session.change();
    assert.deepEqual([...it.session.adventure.things.stones].sort(), ['bridge', 'ruins']);
    assert.ok(apart(it.player, left) < 0.3);
    assert.equal(it.session.other, null, 'nobody misses a game that had not really begun');
    assert.equal(it.begun, 3);
  });

  it('is told apart by how far it has come', () => {
    const said = (more) => {
      const it = visit(browserWith(saved({ place: meadow, ...more })));
      it.session.restart();
      return it.session.other;
    };
    const all = [
      said({}),
      said({ stones: ['ruins'] }),
      said({ stones: ['ruins', 'bridge', 'waterfall'] }),
      said({ stage: 'done', stones: ['ruins', 'bridge', 'waterfall'] }),
      said({ stage: 'deep', stones: ['ruins', 'bridge', 'waterfall'] }),
      said({ stage: 'peace', stones: ['ruins', 'bridge', 'waterfall'] }),
    ];
    assert.equal(new Set(all).size, 6, all.join(' / '));
  });
});

describe('a game from another computer that turns up late', () => {
  /** claude.ai has this game, and says so only after answer(). */
  function slowly(state) {
    const [text] = browserWith(state).all.values();
    let answer;
    const asked = new Promise((done) => (answer = done));
    const document = { get: async () => ({ exists: true, data: () => ({ text }) }), set: async () => {} };
    const claude = {
      async use(name) {
        await asked;
        return name === 'db' ? { doc: () => document } : { id: async () => 'me' };
      },
    };
    const found = [];
    const it = visit(browser(), { claude, onFound: () => found.push(it.session.found()) });
    return Object.assign(it, {
      found,
      async answer() {
        answer();
        for (let i = 0; i < 40; i++) await null;
      },
    });
  }

  it('is what the player goes on with, if they have not started yet', async () => {
    const it = slowly(saved({ stones: ['waterfall'], place: meadow }));
    await it.answer();
    assert.deepEqual(it.found, [true]);
    assert.deepEqual(it.session.adventure.things.stones, ['waterfall']);
    assert.ok(apart(it.player, meadow) < 0.1);
  });

  it('waits in the pause menu, if they have', async () => {
    for (const start of [(it) => it.wait(0.1), (it) => it.session.restart()]) {
      const it = slowly(saved({ stones: ['waterfall'], place: meadow }));
      start(it);
      await it.answer();
      assert.deepEqual(it.found, [false]);
      assert.equal(it.session.adventure.things.sword, 'fire');
      assert.match(it.session.other, /one summerstone/);
      it.session.change();
      assert.deepEqual(it.session.adventure.things.stones, ['waterfall']);
    }
  });
});

describe('the list of places to go to', () => {
  it('has the keeper’s fire once the player has been there', () => {
    assert.ok(!visit().session.places.some((p) => p.id === 'camp'));
    const { session } = visit(browserWith(saved({ places: ['camp'], place: meadow })));
    const camp = session.places.find((p) => p.id === 'camp');
    assert.equal(camp.label, LATER[0].label);
    session.goTo(camp);
  });

  it('puts the player there, and nobody follows', () => {
    const it = visit(browserWith(saved({ stones: ['bridge'], place: beside })));
    it.session.adventure.folk.rouse('waterfall');
    it.wait(4);
    assert.ok(it.session.adventure.signs.danger);
    const high = PLACES.find((p) => p.id === 'high');
    it.session.goTo(high);
    it.wait(0.1);
    assert.ok(apart(it.player, high) < 1);
    assert.equal(it.looks.at(-1).yaw, high.yaw);
    assert.ok(!it.session.adventure.signs.danger);
  });
});
