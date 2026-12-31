// Checks on how all the stone folk look together in the finished valley: who can be seen, how their boulders lie on the ground
// and on the floors, and who feels the warmth of a fire.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { STONE } from '../src/folk/bodies.js';
import { createCrowd, REACH } from '../src/folk/crowd.js';
import { SIZE } from '../src/folk/moves.js';
import { apart, DT, places, spot, visit, world } from './valley.js';

const eyes = (p) => ({ x: p.x, y: p.y + 1.7, z: p.z });
const everybody = (shown) => Object.values(shown).flat();
/** Where a boulder is in the valley. */
function middle({ x, y, z, yaw, size }, { at: [a, b, c] }) {
  const [cos, sin] = [Math.cos(yaw), Math.sin(yaw)];
  return { x: x + size * (a * cos + c * sin), y: y + size * b, z: z + size * (c * cos - a * sin) };
}

describe('all the stone folk together', () => {
  it('are drawn where they are, in their own size and in the stone of their place', () => {
    const { folk } = visit(spot('bridge', 0, 34));
    const crowd = createCrowd(world, folk.all);
    const f = folk.all.find((g) => g.group === 'bridge');
    const seen = crowd.step(DT, { eye: eyes(f), player: f, fires: [] });
    assert.equal(seen.small.length, 4);
    const [b] = seen.small;
    assert.deepEqual([b.x, b.y, b.z, b.yaw, b.size], [f.x, f.y, f.z, f.yaw, SIZE.small]);
    assert.equal(b.color, STONE.river);
    const at = (group) => {
      const g = folk.all.find((o) => o.group === group);
      return everybody(crowd.step(DT, { eye: eyes(g), player: g, fires: [] })).find((o) => o.x === g.x && o.z === g.z).color;
    };
    assert.deepEqual(['camp', 'ruins', 'waterfall', 'road', 'high'].map(at), [STONE.slope, STONE.hall, STONE.wet, STONE.slope, STONE.pale]);
  });

  it('are left out when they are too far away to be seen, the small ones first', () => {
    const { folk } = visit(spot('bridge', 0, 34));
    const crowd = createCrowd(world, folk.all);
    assert.ok(REACH.small < REACH.man && REACH.man <= REACH.ward && REACH.ward < REACH.big && REACH.big <= REACH.elder);
    for (const f of [folk.all.find((g) => g.k.size === 'big'), folk.all.find((g) => g.group === 'bridge')]) {
      const { size } = f.k;
      const from = (far) => crowd.step(DT, { eye: { x: f.x + far, y: f.y, z: f.z }, player: f, fires: [] })[size].some((b) => b.x === f.x && b.z === f.z);
      assert.ok(from(REACH[size] - 5), `${size} from ${REACH[size] - 5} m`);
      assert.ok(!from(REACH[size] + 5), `${size} from ${REACH[size] + 5} m`);
    }
  });

  it('lie and sit on the land or on their floor with every boulder, wherever they are at home', () => {
    const { folk } = visit(spot('bridge', 0, 34));
    const crowd = createCrowd(world, folk.all);
    for (const f of folk.all) {
      const b = everybody(crowd.step(DT, { eye: eyes(f), player: { x: 0, y: 0, z: 0 }, fires: [] })).find((o) => o.x === f.x && o.z === f.z);
      const land = Math.abs(world.heightAt(f.x, f.z) - f.y) < 0.35;
      const over = b.boulders.map((stone) => {
        const p = middle(b, stone);
        return p.y - (land ? world.heightAt(p.x, p.z) : f.y);
      });
      const low = Math.min(...over);
      assert.ok(low > 0 && low < 0.35 * f.k.height, `${f.home.id}: the middle of its lowest boulder is ${low.toFixed(2)} m above the ground`);
    }
  });

  it('stay in one piece while they walk over the bank and over the bridge', () => {
    const play = visit(spot('bridge', 0, 34), { only: 'bridge' });
    const crowd = createCrowd(world, play.folk.all);
    let [worst, frames] = [0, 0];
    play.walk([spot('bridge', 0, 12, 5)], () => {
      for (const b of crowd.step(DT, { eye: eyes(play.player), player: play.player, fires: [] }).small) {
        frames++;
        const core = b.boulders[b.boulders.length - 1];
        for (const stone of b.boulders) worst = Math.max(worst, Math.hypot(...stone.at.map((v, i) => v - core.at[i])) * b.size);
      }
    });
    assert.ok(frames > 1000);
    assert.ok(worst < 1.1, `a boulder is ${worst.toFixed(2)} m from the middle of a small one`);
  });

  it('are less cold and brighter inside the nearer they are to a fire', () => {
    const { folk } = visit(spot('bridge', 0, 34));
    const high = folk.all.filter((f) => f.group === 'high');
    const [fire] = world.castles.find((c) => c.id === 'high').fires.filter((o) => high.every((f) => apart(f, o) < 6));
    const look = (fires) => createCrowd(world, high).step(DT, { eye: eyes(fire), player: { x: 0, y: 0, z: 0 }, fires });
    const [without, with_] = [everybody(look([])), everybody(look([fire]))];
    without.forEach((b, i) => {
      assert.ok(with_[i].cold < b.cold - 0.15, `${b.cold} without, ${with_[i].cold} with a fire`);
      assert.ok(with_[i].light > b.light + 0.05);
    });
    // A fire on the floor below does not warm.
    const below = everybody(look([{ ...fire, y: fire.y - 9 }]));
    without.forEach((b, i) => assert.equal(below[i].cold, b.cold));
  });

  it('hold still while the game stands still', () => {
    const { folk } = visit(spot('high', 0, 24, 8.4));
    const crowd = createCrowd(world, folk.all);
    const f = folk.all.find((g) => g.group === 'high');
    const see = (dt) => JSON.stringify(everybody(crowd.step(dt, { eye: eyes(f), player: f, fires: places.fires })));
    const before = see(DT);
    assert.equal(see(0), before);
    assert.notEqual(see(0.3), before);
  });
});
