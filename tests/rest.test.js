// Checks on resting at a fire, which is the only way to another time of day.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { turnBetween } from '../src/angles.js';
import { createPlayer, stepPlayer } from '../src/player.js';
import { awake } from '../src/quest/fight.js';
import { towards, wayFires } from '../src/quest/places.js';
import { HINTS, PROMPTS, REST } from '../src/quest/words.js';
import { START, TIMES } from '../src/times.js';
import { fire, guest, saved, start } from './quest.js';
import { apart, DT, places, spot, world } from './valley.js';
import { keys } from './yard.js';

const TORCH = 0.55; // how big the flames on the walls are
const wayside = ['bridge', 'ruins', 'waterfall', 'high', 'pass'];
const everywhere = [...world.castles, ...world.finds].flatMap((b) => b.fires.map((f) => ({ ...f, id: b.site.id })));
const hearths = [...everywhere.filter((f) => f.size > TORCH), ...wayFires(places, wayside)];
const cookfire = hearths.find((f) => f.id === 'lake' && f.size === 0.72);

/** Everybody lies down, all the fires burn, and the gate of the lake castle is open. */
const peace = (more = {}) => saved({ beaten: places.homes.map((h) => h.id), fires: ['camp', ...wayside], said: ['welcome', 'soup', 'rest'], ...more });

/** How to look from here into the flames of a fire: { yaw, pitch }. */
const into = (from, f) => ({ yaw: towards(from, f), pitch: Math.atan2(f.y + f.size / 2 - from.y - 1.65, apart(from, f)) });

/** A spot so far from a fire where somebody can stand, looking into the flames, and where this holds as well. */
function beside(f, far = 2 + Math.max(0, f.size - 1), holds = () => true) {
  for (let i = 0; i < 16; i++) {
    const at = { x: f.x + far * Math.sin((i * Math.PI) / 8), y: f.y + 0.3, z: f.z + far * Math.cos((i * Math.PI) / 8) };
    const player = Object.assign(createPlayer(world, at), at);
    for (let k = 0; k < 60; k++) stepPlayer(player, keys(), DT, world);
    const { x, y, z } = player;
    if (player.grounded && Math.abs(apart(player, f) - far) < 0.1 && f.y - y < 2.3 && holds(player)) return { x, y, z, ...into(player, f) };
  }
  throw new Error(`nobody can stand ${far} m from the fire at ${f.id}`);
}
const at = (f, more, far) => start({ from: peace(more), at: beside(f, far) });
const prompt = (game) => game.tick().adventure.signs.prompt;

/** Presses the key at the fire and says this. */
function rest(game, words) {
  game.wait(0.2).use();
  assert.equal(game.adventure.signs.talk?.text, REST.ask);
  game.ask(words);
  return game;
}

describe('the time of day in a saved game', () => {
  it('is the one at which it was saved', () => {
    for (const id of Object.keys(TIMES)) {
      const game = start({ from: saved({ time: id }) });
      assert.equal(game.adventure.things.time, id);
      assert.equal(game.tick().adventure.save(game.player).time, id);
    }
  });

  it('is the afternoon in a new game, and in one from before there were others', () => {
    assert.equal(start().adventure.things.time, 'afternoon');
    assert.equal(start({ from: saved() }).adventure.things.time, 'afternoon');
  });

  it('is only believed when it is one of the four', () => {
    for (const time of ['noon', 7, null, 'toString', ['night'], { night: 1 }]) assert.equal(start({ from: saved({ time }) }).adventure.things.time, 'afternoon');
  });
});

describe('a fire', () => {
  it('offers a rest to whoever looks into it, in the castles and beside the way', () => {
    assert.equal(hearths.length, 22);
    for (const f of hearths) assert.equal(prompt(at(f)), PROMPTS.rest, `the one of ${f.size} at ${f.id}`);
  });

  it('offers none from further off, or to whoever looks elsewhere', () => {
    for (const id of wayside) {
      const f = wayFires(places, [id])[0];
      const game = at(f);
      assert.equal(game.tick({ yaw: game.player.yaw + 1 }).adventure.signs.prompt, null, 'past it');
      assert.equal(game.tick({ yaw: game.player.yaw + 1 }).adventure.signs.prompt, null, 'away from it');
      assert.equal(prompt(at(f, {}, 3.4)), null);
    }
  });

  it('has to burn', () => {
    for (const id of wayside) assert.equal(prompt(start({ at: beside(wayFires(places, [id])[0]) })), null);
  });

  it('on a wall is a torch, and nobody rests at one', () => {
    let near = 0;
    for (const f of everywhere.filter((t) => t.size === TORCH)) {
      let from;
      try {
        from = beside(f, 1.6);
      } catch {
        continue; // nobody comes that near to it
      }
      near++;
      assert.equal(prompt(start({ from: peace(), at: from })), null, f.id);
    }
    assert.ok(near > 4, `${near} of them were tried`);
  });

  it('gives way to whoever sits beside it: the key goes to what the player looks at', () => {
    const { x, y, z } = guest;
    const [talk, rests] = [{ x, y, z, yaw: guest.yaw, pitch: 0 }, { x, y, z, ...into(guest, { ...fire('camp'), size: 0.62 }) }];
    assert.ok(Math.abs(turnBetween(talk.yaw, rests.yaw)) < 0.5, 'the keeper sits behind the fire');
    assert.equal(prompt(start({ from: peace(), at: talk })), PROMPTS.talk);
    assert.equal(prompt(start({ from: peace(), at: rests })), PROMPTS.rest);
    const { dark } = places.people.find((p) => p.id === 'marrow'); // who cooks
    const there = beside(cookfire, 2, (p) => apart(p, dark) < 2.5);
    assert.equal(prompt(start({ from: peace(), at: { ...there, yaw: towards(there, dark), pitch: 0 } })), PROMPTS.talk);
    assert.equal(prompt(start({ from: peace(), at: there })), PROMPTS.rest);
  });

  it('is the keeper’s first of all, until they have said what there is to do', () => {
    const from = beside(hearths.find((f) => f.id === 'camp'));
    for (const stage of ['practice', 'hear']) assert.notEqual(prompt(start({ from: peace({ stage }), at: from })), PROMPTS.rest, stage);
    assert.notEqual(prompt(start({ at: from })), PROMPTS.rest);
    assert.equal(prompt(start({ at: beside(cookfire) })), PROMPTS.rest, 'any other fire will do');
  });

  it('is no place to rest while one of the stone folk is up', () => {
    const f = wayFires(places, ['bridge'])[0];
    const game = start({ from: saved({ fires: ['camp', 'bridge'] }), at: beside(f) });
    assert.equal(prompt(game), PROMPTS.rest);
    const { folk } = game.adventure;
    const cold = folk.all.find((s) => s.id === 'fork-1');
    folk.put(cold, { x: f.x + 16, z: f.z + 6, y: world.heightAt(f.x + 16, f.z + 6) });
    folk.rouse('fork');
    game.wait(4, {}, () => !awake(cold));
    assert.ok(awake(cold) && apart(cold, game.player) > 10);
    assert.equal(prompt(game), null);
  });
});

describe('resting', () => {
  const order = Object.keys(TIMES); // from the morning on
  const next = (time, n) => order[(order.indexOf(time) + n) % order.length];

  it('lasts until one of the other times, and the player is asked which, the nearest first', () => {
    for (const time of order) {
      const { talk } = at(cookfire, { time }).wait(0.2).use().adventure.signs;
      assert.deepEqual([talk.name, talk.text, talk.face], ['', REST.ask, null]);
      assert.deepEqual(talk.answers, [...[1, 2, 3].map((n) => REST.until[next(time, n)]), REST.leave]);
    }
  });

  it('leads there in the dark, and leaves the player where they were', () => {
    for (const from of order) {
      for (const to of [1, 2, 3].map((n) => next(from, n))) {
        const game = at(cookfire, { time: from }).wait(0.2).use().wait(0.7);
        const { x, y, z, yaw, pitch } = game.player;
        const said = game.lines.length;
        game.tick({ choice: 1 + game.adventure.signs.talk.answers.indexOf(REST.until[to]) });
        assert.equal(game.of('rests').length, 1);
        let [changed, gone, light] = [0, 0, 1];
        game.wait(6, { forward: 1 }, () => {
          const { signs, things } = game.adventure;
          assert.ok(Math.abs(signs.dark - (1 - light)) < 0.05, 'it does not get dark or light at once');
          light = 1 - signs.dark;
          if (signs.dark > 0) assert.equal(signs.prompt, null);
          assert.equal(game.of('slept').length, things.time === from ? 0 : 1, 'whoever has to know is told when the light changes');
          if (things.time !== from && !changed) {
            changed = game.now;
            assert.equal(things.time, to);
            assert.ok(signs.dark === 1 && gone > 0.2, `it was dark for ${gone} s when the light changed`);
          }
          if (signs.dark === 1) gone += DT;
          return !changed || signs.dark > 0;
        });
        assert.ok(game.adventure.signs.dark === 0 && gone > 0.5, 'the light has time to change');
        assert.ok(apart(game.player, { x, z }) < 1.5 && Math.abs(game.player.y - y) < 0.1, 'nobody walks far with their eyes shut');
        assert.deepEqual([game.player.yaw, game.player.pitch], [yaw, pitch]);
        assert.deepEqual(game.lines.slice(said), [REST.up[to]]);
      }
    }
  });

  it('does not take long', () => {
    const game = rest(at(cookfire), REST.until.night);
    const begun = game.now;
    game.wait(10, {}, () => game.adventure.signs.dark > 0);
    assert.ok(game.now - begun < 4, `${game.now - begun} s`);
    assert.equal(prompt(game), PROMPTS.rest, 'and then one can rest again');
  });

  it('warms right through, and is kept at once', () => {
    const game = at(cookfire);
    game.adventure.folk.me.hp = 9;
    rest(game, REST.until.evening);
    const saves = game.of('save').length;
    game.wait(2);
    assert.equal(game.adventure.signs.warmth, game.adventure.signs.most);
    assert.equal(game.of('save').length, saves + 1);
    const { time, place } = JSON.parse(JSON.stringify(game.adventure.save(game.player)));
    assert.equal(time, 'evening');
    assert.equal(start({ from: saved({ time, place }) }).adventure.things.time, 'evening');
  });

  it('works before anything is worth saving', () => {
    const game = rest(start({ at: beside(cookfire) }), REST.until.night).wait(5);
    assert.equal(game.adventure.things.time, 'night');
    assert.equal(game.adventure.save(game.player), null);
  });

  it('can be thought better of', () => {
    const game = rest(at(cookfire), REST.leave).wait(5);
    assert.equal(game.adventure.things.time, START);
    assert.equal(game.of('rests').length, 0);
    game.use().wait(4, { forward: -1 });
    assert.equal(game.adventure.signs.talk, null, 'or walked away from');
    assert.equal(game.adventure.things.time, START);
  });

  it('comes to nothing when the player goes elsewhere in the menu meanwhile', () => {
    const game = rest(at(cookfire), REST.until.night);
    game.jump({ x: 0, z: 1430 }).wait(5);
    assert.equal(game.adventure.things.time, START);
    assert.equal(game.adventure.signs.dark, 0);
    assert.equal(game.of('slept').length, 0);
  });

  it('gives everybody the time to go home', () => {
    const f = wayFires(places, ['bridge'])[0];
    const game = start({ from: saved({ fires: ['camp', 'bridge'] }), at: beside(f) });
    const { folk } = game.adventure;
    const cold = folk.all.find((s) => s.id === 'fork-1');
    folk.put(cold, { x: f.x + 45, z: f.z, y: world.heightAt(f.x + 45, f.z) });
    folk.rouse('fork');
    game.wait(0.5);
    rest(game, REST.until.night).wait(4);
    assert.ok(apart(cold, cold.home) < 0.1);
  });

  it('gives them the time to come up to the lamp, once that burns', () => {
    const great = hearths.find((f) => f.size > 2);
    const game = start({ from: saved({ stage: 'set', stones: ['bridge', 'ruins', 'waterfall'] }), at: { ...spot('high', -42, -9.4, 43), yaw: 0 } });
    game.wait(0.2, { yaw: towards(game.player, places.lamp) }).use();
    game.wait(20, {}, () => game.adventure.things.lamp !== 'lit').wait(2);
    assert.equal(game.adventure.things.lamp, 'lit');
    game.jump(beside(great));
    Object.assign(game.player, beside(great));
    rest(game, REST.until.night).wait(4);
    assert.ok(game.adventure.folk.all.filter((s) => s.group === 'high').every((s) => s.act === 'sit' && s.y > places.lamp.y - 1));
    assert.equal(game.adventure.things.keeper, 'tower');
  });

  it('is told about once, beside the first fire after the task', () => {
    const told = (game) => game.of('say').filter((e) => e.hint && e.line === HINTS.rest).length;
    const f = wayFires(places, ['bridge'])[0];
    const game = start({ from: saved({ fires: ['camp', 'bridge'] }), at: beside(f, 4) });
    assert.equal(told(game.wait(20)), 1);
    const { said } = game.adventure.save(game.player);
    assert.equal(told(start({ from: saved({ said }), at: beside(f, 4) }).wait(20)), 0);
    assert.equal(told(start({ from: saved({ stage: 'hear' }), at: guest }).wait(20)), 0, 'the keeper has more to say');
    const woken = start({ from: saved(), at: guest }).chill().wait(12);
    assert.equal(told(woken), 0, 'the player has just come round there');
    assert.equal(told(woken.wait(8)), 1);
    assert.equal(told(start({ from: saved(), at: { x: 0, z: 1430 } }).wait(20)), 0, 'there is no fire');
  });

  it('is not told about in the moment when the keeper has given the task, however long the talk was', () => {
    const told = (game) => game.of('say').filter((e) => e.hint && e.line === HINTS.rest).length;
    const game = start({ from: saved({ stage: 'hear' }), at: guest }).wait(0.2).use();
    const from = game.now;
    for (let i = 0; i < 60 && game.wait(3).adventure.signs.talk; i++) game.tick(game.adventure.signs.talk.answers.length ? { choice: 1 } : { use: true }); // the player reads slowly, and asks everything
    assert.equal(game.adventure.signs.talk, null);
    assert.ok(game.now - from > 30);
    assert.equal(told(game.wait(6)), 0);
    assert.equal(told(game.wait(8)), 1);
  });

  it('needs no telling once the player has found out', () => {
    const game = rest(start({ from: saved(), at: beside(hearths.find((f) => f.id === 'camp')) }), REST.until.night).wait(30);
    assert.equal(game.of('say').filter((e) => e.hint && e.line === HINTS.rest).length, 0);
  });
});
