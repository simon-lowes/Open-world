// The whole adventure, played from the ledge to the last word: on foot, in every order, by players who fight badly, and with
// the page closed and opened again after every step.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { MOVE } from '../src/config.js';
import { KINDS } from '../src/quest/fight.js';
import { lerp } from '../src/world/noise.js';
import { deepJourney, journey, saved, way } from './quest.js';
import { apart, places } from './valley.js';

const ORDERS = [
  ['bridge', 'ruins', 'waterfall'], ['bridge', 'waterfall', 'ruins'], ['ruins', 'bridge', 'waterfall'],
  ['ruins', 'waterfall', 'bridge'], ['waterfall', 'bridge', 'ruins'], ['waterfall', 'ruins', 'bridge'],
];

const DEEP_ORDERS = [
  ['hollow', 'gorge', 'crags'], ['hollow', 'crags', 'gorge'], ['gorge', 'hollow', 'crags'],
  ['gorge', 'crags', 'hollow'], ['crags', 'hollow', 'gorge'], ['crags', 'gorge', 'hollow'],
];

/** What must be true at the end of every journey. */
function finished(game) {
  const { adventure, player } = game;
  const kept = adventure.save(player);
  assert.equal(kept.stage, 'done');
  assert.equal(kept.stones.length, 3);
  assert.equal(adventure.things.lamp, 'lit');
  assert.equal(adventure.things.keeper, 'tower');
  assert.ok(adventure.folk.all.filter((f) => f.group === 'high').every((f) => f.act === 'sit'), 'somebody at the lamp does not sit');
}

function settled(game) {
  const { adventure, player } = game;
  const kept = adventure.save(player);
  assert.equal(kept.stage, 'peace');
  assert.ok(adventure.folk.all.filter((f) => f.home.deep).every((f) => f.act === 'heap'), 'somebody in a deep hollow still stands');
}

describe('the whole adventure', () => {
  it('can be walked from the ledge to the end, and takes about a quarter of an hour', () => {
    const game = journey(ORDERS[0], { onFoot: true, who: 'average' });
    finished(game);
    assert.ok(game.minutes > 12 && game.minutes < 25, `${game.minutes.toFixed(1)} minutes`);
  });

  it('and by somebody who fights badly', () => {
    finished(journey(ORDERS[0], { onFoot: true, who: 'clumsy', seed: 5 }));
  });

  for (const [i, who, seed] of [[3, 'average', 2], [4, 'good', 3]]) {
    it(`can be walked in another order, too: ${ORDERS[i].join(', ')} (${who})`, () => {
      finished(journey(ORDERS[i], { onFoot: true, who, seed }));
    });
  }

  it('leaves nobody alone for two minutes who runs along the trails with a summerstone', () => {
    const stones = ORDERS[0];
    for (const from of stones) for (const to of [...stones, 'high']) {
      if (from === to) continue;
      const list = way(from, to);
      let alone = 0;
      for (let i = 1; i < list.length; i++) {
        const steps = Math.ceil(apart(list[i - 1], list[i]) / 2);
        for (let n = 1; n <= steps; n++) {
          const here = { x: lerp(list[i - 1].x, list[i].x, n / steps), z: lerp(list[i - 1].z, list[i].z, n / steps) };
          const met = places.homes.some((h) => h.group !== 'camp' && apart(h, here) < KINDS[h.kind].feels + 4);
          alone = met ? 0 : alone + apart(list[i - 1], list[i]) / steps;
          assert.ok(alone < 120 * MOVE.run, `from the ${from} to the ${to}: nobody for two minutes at (${here.x.toFixed(0)}, ${here.z.toFixed(0)})`);
        }
      }
    }
  });

  ORDERS.forEach((order, i) => {
    const who = i % 2 ? 'average' : 'clumsy';
    it(`${order.join(', ')}: with the menu, a new page after every step and one fall (${who})`, () => {
      finished(journey(order, { reload: true, falls: true, who, seed: 10 * i + 2 }));
    });
  });
});

describe('the last run', () => {
  it('is no lonely one, however good the player: they come up the tower behind', () => {
    let climbing = 0;
    let near = 0;
    const game = journey(ORDERS[0], {
      who: 'good', seed: 3,
      tell(what, { adventure, player }) {
        const following = adventure.folk.all.filter((f) => f.group === 'high' && f.act === 'climb');
        if (/on top of the tower/.test(what)) climbing = following.length;
        if (/lamp has been lit/.test(what)) near = following.filter((f) => f.y > player.y - 8).length; // on the last turns of the stairs, or up here
      },
    });
    finished(game);
    assert.ok(climbing >= 7, `only ${climbing} are on their way up`);
    assert.ok(near >= 6, `only ${near} are near when the lamp is lit`);
  });
});

describe('out of sight of the tower', () => {
  it('can be walked right on after the lamp is lit', () => {
    const first = journey(ORDERS[0], { onFoot: true, who: 'average', seed: 1 });
    finished(first);
    const second = deepJourney(DEEP_ORDERS[0], { game: first, from: null, onFoot: true, who: 'good', seed: 14 });
    settled(second);
  });

  it('can be begun from an older save made after the light, even if Fen was talked to before', () => {
    const older = saved({ stage: 'done', stones: ORDERS[0], said: ['welcome', 'soup'], counts: { 'fen lit': 2 } });
    settled(deepJourney(DEEP_ORDERS[0], { from: older, reload: true, who: 'average', seed: 7 }));
  });

  DEEP_ORDERS.forEach((order, i) => {
    const who = i % 3 === 0 ? 'good' : i % 3 === 1 ? 'average' : 'clumsy';
    it(`${order.join(', ')}: with the menu and a new page after every step (${who})`, () => {
      const done = saved({ stage: 'done', stones: ORDERS[0], said: ['welcome', 'soup'] });
      settled(deepJourney(order, { from: done, reload: true, who, seed: 20 + i * 7 }));
    });
  });
});
