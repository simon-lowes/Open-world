// The whole adventure, played from the ledge to the last word: on foot, in every order, by players who fight badly, and with
// the page closed and opened again after every step.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { journey } from './quest.js';

const ORDERS = [
  ['bridge', 'ruins', 'waterfall'], ['bridge', 'waterfall', 'ruins'], ['ruins', 'bridge', 'waterfall'],
  ['ruins', 'waterfall', 'bridge'], ['waterfall', 'bridge', 'ruins'], ['waterfall', 'ruins', 'bridge'],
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

describe('the whole adventure', () => {
  it('can be walked from the ledge to the end, and takes about a quarter of an hour', () => {
    const game = journey(ORDERS[0], { onFoot: true, who: 'average' });
    finished(game);
    assert.ok(game.minutes > 12 && game.minutes < 25, `${game.minutes.toFixed(1)} minutes`);
  });

  it('and by somebody who fights badly', () => {
    finished(journey(ORDERS[0], { onFoot: true, who: 'clumsy', seed: 5 }));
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
