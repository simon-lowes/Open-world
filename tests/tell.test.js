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
    hud: { say: note('say'), hint: note('hint'), title: note('title'), task: note('task'), pockets: note('pockets'), blow: note('blow'), warn: note('warn'), hush: note('hush') },
    onSave: note('save'), onWake: note('wake'), onKick: note('kick'),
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

describe('the lake castle', () => {
  it('can be heard opening its gate, from where the gate is', () => {
    const [sound] = told({ what: 'gate', x: 5, z: 8 }).of('sound');
    assert.deepEqual([Boolean(SOUNDS[sound.sound]), sound.x, sound.z], [true, 5, 8]);
  });

  it('has soup that one hears going down', () => {
    assert.equal(told({ what: 'soup' }).of('sound')[0].sound, 'heal');
  });
});

describe('words', () => {
  it('are said by who says them, and at once when they only make sense now', () => {
    const say = (more) => told({ what: 'say', line: 'Arms up, see.', who: 'Tallow', ...more }).of('say')[0].what;
    assert.deepEqual(say({}).slice(0, 2), ['Arms up, see.', 'Tallow']);
    assert.ok(!say({})[2]?.urgent);
    assert.ok(say({ urgent: true })[2].urgent);
  });

  it('about how to play have a place of their own', () => {
    const { of } = told({ what: 'say', line: 'Click to strike.', who: '', hint: true });
    assert.deepEqual([of('say').length, of('hint')[0].what], [0, ['Click to strike.']]);
  });

  it('are dropped when the player rests until another time of day, which has a sound of its own', () => {
    const { heard, of } = told({ what: 'rests' });
    assert.deepEqual(heard.map((h) => h.name).sort(), ['hush', 'sound']);
    assert.ok(SOUNDS[of('sound')[0].sound]);
  });

  it('are dropped when the player goes cold, and then only that is said', () => {
    const it = page();
    it.tell([{ what: 'falls' }, { what: 'say', line: 'You go cold.', who: '' }], player, adventure);
    assert.deepEqual(it.heard.map((h) => h.name).filter((n) => n !== 'sound'), ['hush', 'say']);
  });

  it('of a new task are shown as a task', () => {
    const task = { title: 'a', text: 'b', parts: [] };
    const { of } = told({ what: 'task', task });
    assert.equal(of('task')[0].what[0], task);
  });
});

it('a save is passed on, and so is where the player wakes up', () => {
  assert.equal(told({ what: 'save' }).of('save').length, 1);
  assert.deepEqual(told({ what: 'wakes', yaw: 1, pitch: 0.2 }).of('wake')[0].what[0], { yaw: 1, pitch: 0.2 });
});

describe('a blow of the sword', () => {
  const hit = (soft) => ({ what: 'hit', foe: 'camp-1', bite: 1, soft, x: 0, z: -2 });

  it('sounds as if it went in, or as on a rock where the shell is hard', () => {
    const sound = (soft) => told(hit(soft)).of('sound').map((s) => s.sound);
    assert.deepEqual(sound(true), ['hit']);
    assert.deepEqual(sound(false), ['block']);
  });
});

describe('arms that go up', () => {
  const up = (x, z) => ({ what: 'up', foe: 'camp-1', move: 'leap', long: 0.8, x, z });

  it('are heard, and seen by whoever looks that way', () => {
    const { of } = told(up(0.5, -3));
    assert.equal(of('sound').length, 1);
    assert.deepEqual(of('warn'), []);
  });

  it('show at the edge of the view on that side when they are behind the player', () => {
    for (const [x, z, from] of [[-3, 0, Math.PI / 2], [3, 0, -Math.PI / 2], [0.01, 3, -Math.PI]]) {
      const [warning] = told(up(x, z)).of('warn');
      assert.ok(Math.abs(warning.what[0] - from) < 0.01, `${warning.what[0]}`);
      assert.equal(warning.what[1], 0.8);
    }
  });
});
