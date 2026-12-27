// Checks on how the page tells what happens in the adventure: with a sound, a sign on the screen, or a jolt of the view.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { SOUNDS } from '../src/sounds.js';
import { createTell } from '../src/tell.js';
import { journey, start } from './quest.js';

/** The page, as far as it is told things. `heard` lists all of them in order. */
function page() {
  const heard = [];
  const note = (name) => (...what) => heard.push({ name, what });
  const tell = createTell({
    sounds: { play: (sound, how = {}) => heard.push({ name: 'sound', sound, ...how }) },
    hud: { say: note('say'), title: note('title'), task: note('task'), pockets: note('pockets'), blow: note('blow'), hush: note('hush') },
    onSave: note('save'), onWake: note('wake'), onTask: note('quest'), onKick: note('kick'),
  });
  return { heard, tell, of: (name) => heard.filter((h) => h.name === name) };
}
const { adventure } = start();
const player = { x: 0, y: 0, z: 0, yaw: 0 };
const told = (event, who = player) => {
  const it = page();
  it.tell([event], who, adventure);
  return it;
};

describe('what happens in the adventure', () => {
  const happened = new Map();
  journey(['bridge', 'ruins', 'waterfall'], {
    who: 'clumsy', falls: true,
    tell(_, game) {
      for (const e of game.all) if (!happened.has(e.what)) happened.set(e.what, e);
    },
  });

  it('never passes without a sign or a sound', () => {
    assert.ok(happened.size > 20, [...happened.keys()].join());
    for (const [what, event] of happened) {
      if (what === 'jumped') continue; // the ring went by below: that is its own reward
      assert.ok(told(event).heard.length, `nobody notices ${what}`);
    }
  });

  it('uses only sounds that there are', () => {
    for (const event of happened.values()) for (const { sound } of told(event).of('sound')) assert.ok(SOUNDS[sound], sound);
  });

  it('may one day be something new, which does no harm', () => {
    assert.deepEqual(told({ what: 'something else' }).heard, []);
  });
});

describe('a blow', () => {
  const hurt = { what: 'hurt', foe: 'camp-1', lost: 12, move: 'grab', from: 1, x: 3, z: 4 };

  it('is felt on the side from which it came, seen from the player', () => {
    const { of } = told(hurt, { ...player, yaw: 0.25 });
    assert.ok(Math.abs(of('blow')[0].what[0] - 0.75) < 1e-9);
    assert.ok(Math.abs(of('kick')[0].what[0] - 0.75) < 1e-9);
    assert.equal(of('sound')[0].sound, 'hurt');
  });

  it('sounds like the size of whoever strikes', () => {
    const pitch = (id) => told({ what: 'lands', foe: id, move: 'x', x: 1, z: 1 }).of('sound')[0].pitch;
    const big = adventure.folk.all.find((f) => f.k.size === 'big').id;
    const small = adventure.folk.all.find((f) => f.k.size === 'small').id;
    assert.ok(pitch(big) < pitch(small));
  });

  it('is heard where it happens', () => {
    const [{ x, z }] = told({ what: 'crumble', foe: 'camp-1', x: 7, z: -3 }).of('sound');
    assert.deepEqual([x, z], [7, -3]);
  });
});

describe('words', () => {
  it('are said by who says them, and a hint stays longer', () => {
    const { of } = told({ what: 'say', line: 'It’s nothing personal.', who: 'Tallow' });
    assert.deepEqual(of('say')[0].what.slice(0, 2), ['It’s nothing personal.', 'Tallow']);
    assert.ok(told({ what: 'say', line: 'Click to strike.', who: '', hint: true }).of('say')[0].what[2] >= 5);
  });

  it('are dropped when the player goes cold, and then only that is said', () => {
    const it = page();
    it.tell([{ what: 'falls' }, { what: 'say', line: 'You go cold.', who: '' }], player, adventure);
    assert.deepEqual(it.heard.map((h) => h.name).filter((n) => n !== 'sound'), ['hush', 'say']);
  });

  it('of a new task go to the pause menu too', () => {
    const task = { title: 'a', text: 'b', parts: [] };
    const { of } = told({ what: 'task', task });
    assert.equal(of('task')[0].what[0], task);
    assert.equal(of('quest')[0].what[0], task);
  });
});

it('a save is passed on, and so is where the player wakes up', () => {
  assert.equal(told({ what: 'save' }).of('save').length, 1);
  assert.deepEqual(told({ what: 'wakes', yaw: 1, pitch: 0.2 }).of('wake')[0].what[0], { yaw: 1, pitch: 0.2 });
});
