// Checks on what the stone folk look like while they sleep, come, strike and fall: they are as tall as the rules of the fight
// say, both arms are up before every blow, nothing jumps from one pose into another, and every blow makes them warmer.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { BODIES } from '../src/folk/bodies.js';
import { NAMES } from '../src/folk/motion.js';
import { createMoves, SIZE } from '../src/folk/moves.js';
import { stone } from '../src/folk/stones.js';
import { FOLLOWS, KINDS } from '../src/quest/fight.js';
import { DT, spot, visit } from './valley.js';

const SIZES = ['small', 'man', 'ward', 'big', 'elder'];
/** One of the stone folk on level ground, doing nothing yet. */
const foe = (k, more = {}) => ({ n: 0, k, act: 'idle', t: 0, move: null, long: 0, hp: k.hp, full: k.hp, x: 0, y: 0, z: 0, yaw: 0, ...more });
/** Shows it for so many seconds. `each(look, t)` sees every frame, and may change the foe before the next. */
function show(moves, f, seconds, each = () => {}, with_ = {}) {
  let look;
  for (let t = 0; t < seconds; t += DT) {
    look = moves.step(DT, with_);
    each(look, t);
    f.t += DT;
  }
  return look;
}
const at = (look, k, name) => look.boulders[NAMES[k.size].indexOf(name)].at;

const turned = ([x, y, z, w], [a, b, c]) => {
  const u = [y * c - z * b + w * a, z * a - x * c + w * b, x * b - y * a + w * c];
  return [a + 2 * (y * u[2] - z * u[1]), b + 2 * (z * u[0] - x * u[2]), c + 2 * (x * u[1] - y * u[0])];
};
const shapes = Object.fromEntries(SIZES.map((size) => [size, NAMES[size].map((name) => stone(BODIES[size][name]).position)]));
/** How high the highest and the lowest corner of its stones are above its feet, in metres. */
function heights(look, size) {
  let [top, low] = [-9, 9];
  look.boulders.forEach((b, i) => {
    if (NAMES[size][i] === 'core') return;
    const p = shapes[size][i];
    for (let c = 0; c < p.length; c += 3) {
      const y = (turned(b.turn, [p[c], p[c + 1], p[c + 2]])[1] + b.at[1]) * SIZE[size];
      top = Math.max(top, y);
      low = Math.min(low, y);
    }
  });
  return { top, low };
}

describe('the bodies', () => {
  it('are as tall as the rules of the fight say, and stand on the ground', () => {
    for (const size of SIZES) {
      const f = foe(KINDS[size]);
      const { top, low } = heights(show(createMoves(f), f, 0.5), size);
      assert.ok(Math.abs(top / KINDS[size].height - 1) < 0.08, `${size}: ${top.toFixed(2)} m tall, and ${KINDS[size].height} m in the fight`);
      assert.ok(low > -0.12 && low < 0.08, `${size}: its feet are ${low.toFixed(2)} m above the ground`);
    }
  });

  it('lie low while they sleep and when they are beaten, so that a sleeper is never taken for one that stands', () => {
    for (const size of SIZES) for (const act of ['sleep', 'heap']) {
      const f = foe(KINDS[size], { act });
      const { top } = heights(show(createMoves(f), f, 4), size);
      assert.ok(top < 0.64 * KINDS[size].height, `${size}, ${act}: ${top.toFixed(2)} m high`);
    }
  });
});

describe('a blow', () => {
  const all = [...Object.values(KINDS), ...Object.values(FOLLOWS)];

  it('comes only after both arms have been up, from halfway through the warning until it falls', () => {
    for (const k of all) for (const move of k.moves) {
      const f = foe(k, { act: 'ring', move, long: move.up });
      const moves = createMoves(f);
      show(moves, f, 0.4);
      Object.assign(f, { act: 'up', t: 0 });
      show(moves, f, move.up, (look, t) => {
        if (t < 0.55 * move.up) return;
        for (const hand of ['handR', 'handL']) {
          assert.ok(at(look, k, hand)[1] > at(look, k, 'brow')[1] - 0.05, `${k.size}, ${move.id}: ${hand} is not up after ${t.toFixed(2)} of ${move.up} seconds`);
        }
      });
      Object.assign(f, { act: 'strike', t: 0 });
      const down = show(moves, f, move.time);
      for (const hand of ['handR', 'handL']) assert.ok(at(down, k, hand)[1] < at(down, k, 'chest')[1], `${k.size}, ${move.id}: ${hand} is still up when the blow has fallen`);
    }
  });

  it('that sweeps round begins on one side and ends on the other, so that it can be told from one that falls', () => {
    const k = KINDS.big;
    const turnOf = (id) => {
      const move = k.moves.find((m) => m.id === id);
      const f = foe(k, { act: 'up', move, long: move.up });
      const moves = createMoves(f);
      const middle = (look) => Math.atan2(at(look, k, 'handR')[0] + at(look, k, 'handL')[0], -(at(look, k, 'handR')[2] + at(look, k, 'handL')[2]) + 1);
      const before = middle(show(moves, f, move.up));
      Object.assign(f, { act: 'strike', t: 0 });
      return [before, middle(show(moves, f, move.time))];
    };
    const [a, b] = turnOf('sweep');
    assert.ok(a * b < 0 && Math.abs(a - b) > 0.8, `from ${a.toFixed(2)} to ${b.toFixed(2)}`);
    for (const turn of turnOf('slam')) assert.ok(Math.abs(turn) < 0.15, `a slam comes from straight above: ${turn.toFixed(2)}`);
  });
});

describe('the way they move', () => {
  it('never jumps from one pose into another, in fights at every place', () => {
    const scenes = {
      bridge: [spot('bridge', 0, 34), spot('bridge', 0, 18)],
      ruins: [spot('ruins', 0, 16, 0), spot('ruins', 0, 4, 0)],
      waterfall: [spot('waterfall', 11, 34), spot('waterfall', 11, 28)],
    };
    const seen = new Set();
    for (const [group, [from, to]] of Object.entries(scenes)) {
      const play = visit(from, { only: group });
      const looks = play.group(group).map((f) => ({ f, moves: createMoves(f), act: f.act, was: null }));
      const each = () => {
        for (const l of looks) {
          const { boulders } = l.moves.step(DT, { near: Math.hypot(l.f.x - play.player.x, l.f.z - play.player.z) });
          const now = boulders.map((b) => [...b.at]);
          const changed = l.act !== l.f.act;
          const most = (changed ? 0.11 : l.f.act === 'strike' ? 0.6 : 0.3) * (l.f.k.height / 1.9) + 0.03; // the arms come down like a hammer
          boulders.forEach((b, i) => {
            assert.ok(b.at.every(Number.isFinite) && Math.abs(Math.hypot(...b.turn) - 1) < 1e-6, `${l.f.id}, ${l.f.act}: a stone is nowhere`);
            if (!l.was) return;
            const way = Math.hypot(...b.at.map((v, k) => v - l.was[i][k]));
            assert.ok(way < most, `${l.f.id}, from ${l.act} to ${l.f.act}: ${NAMES[l.f.k.size][i]} jumps ${way.toFixed(2)} m`);
          });
          l.was = now;
          l.act = l.f.act;
          seen.add(l.f.act);
        }
      };
      play.walk([to], each).battle('average', group, { seconds: 40, each });
    }
    for (const act of ['sleep', 'sit', 'wake', 'notice', 'come', 'ring', 'up', 'strike', 'rest', 'flinch', 'heap', 'kneel']) assert.ok(seen.has(act), `nobody did this: ${act}`);
  });

  it('has a look for everything else that they do as well', () => {
    for (const size of SIZES) for (const act of ['idle', 'held', 'home', 'climb', 'walk', 'tumble', 'reel', 'scurry', 'heap']) {
      const f = foe({ ...KINDS[size] }, { act, move: KINDS[size].moves[0] });
      const look = show(createMoves(f), f, 1, () => (f.z -= 0.01), { near: 2 });
      assert.equal(look.boulders.length, NAMES[size].length, `${size}, ${act}`);
      assert.ok(look.boulders.every((b) => [...b.at, ...b.turn].every(Number.isFinite)), `${size}, ${act}`);
    }
  });

  it('sets its hands and feet down and leaves them there until the next step', () => {
    for (const [size, speed] of [['man', 1.1], ['man', 3.2], ['big', 2.6], ['elder', 2.8]]) {
      const f = foe(KINDS[size], { act: 'come' });
      const moves = createMoves(f);
      show(moves, f, 1, () => (f.z -= speed * DT));
      const still = { footL: 0, footR: 0, handL: 0, handR: 0 };
      let was = null;
      let frames = 0;
      show(moves, f, 3, (look) => {
        const now = Object.fromEntries(Object.keys(still).map((name) => [name, at(look, f.k, name)[2] * SIZE[size] + f.z]));
        if (was) for (const name of Object.keys(still)) if (Math.abs(now[name] - was[name]) < 0.25 * speed * DT) still[name]++;
        was = now;
        frames++;
        f.z -= speed * DT;
      });
      for (const [name, n] of Object.entries(still)) assert.ok(n / frames > 0.5, `${size} at ${speed} m/s: its ${name} stands still only ${Math.round((100 * n) / frames)} % of the time`);
    }
    const f = foe(KINDS.ward, { act: 'come' });
    const moves = createMoves(f);
    show(moves, f, 1, () => (f.z -= 2.8 * DT));
    const still = { footL: 0, footR: 0 };
    let was = null;
    let frames = 0;
    show(moves, f, 3, (look) => {
      const now = Object.fromEntries(Object.keys(still).map((name) => [name, at(look, f.k, name)[2] * SIZE.ward + f.z]));
      if (was) for (const name of Object.keys(still)) if (Math.abs(now[name] - was[name]) < 0.25 * 2.8 * DT) still[name]++;
      for (const hand of ['handL', 'handR']) assert.ok(at(look, f.k, hand)[1] > at(look, f.k, 'hip')[1], `ward lowered ${hand}`);
      was = now;
      frames++;
      f.z -= 2.8 * DT;
    });
    for (const [name, n] of Object.entries(still)) assert.ok(n / frames > 0.5, `ward: its ${name} stands still only ${Math.round((100 * n) / frames)} % of the time`);
  });

  it('holds both hands out to the fire when it sits, clear of its head, with the palms to the flame', () => {
    for (const size of SIZES) {
      const k = KINDS[size];
      const f = foe(k, { act: 'sit' });
      const look = show(createMoves(f), f, 3);
      const tall = k.height / SIZE[size];
      const brow = at(look, k, 'brow');
      for (const name of ['handR', 'handL']) {
        const [, y, z] = at(look, k, name);
        assert.ok(brow[2] - z > 0.28 * tall, `${size}: ${name} is only ${(brow[2] - z).toFixed(2)} m before its face`);
        assert.ok(Math.abs(y - brow[1]) < 0.15 * tall, `${size}: ${name} is ${(y - brow[1]).toFixed(2)} m above its brow`);
        const palm = turned(look.boulders[NAMES[size].indexOf(name)].turn, [0, 0, -1]);
        assert.ok(palm[2] < -0.75, `${size}: the palm of ${name} looks ${palm.map((v) => v.toFixed(1))}`);
      }
    }
  });

  it('holds out a hand to somebody it cannot come any nearer to', () => {
    const k = KINDS.man;
    const reaches = (act, near) => {
      const f = foe(k, { act });
      const look = show(createMoves(f), f, 1.5, () => {}, { near });
      return Math.min(at(look, k, 'handR')[2], at(look, k, 'handL')[2]);
    };
    assert.ok(reaches('held', 5) < reaches('idle', 5) - 0.25, 'at the edge of the water');
    assert.ok(reaches('climb', 2.5) < reaches('climb', 9) - 0.25, 'on the stairs');
  });
});

describe('their warmth', () => {
  it('is none while they sleep: there is rime on their stones and no light between them', () => {
    const f = foe(KINDS.man, { act: 'sleep' });
    const look = show(createMoves(f), f, 1);
    assert.ok(look.cold > 0.95 && look.light < 0.05, `cold ${look.cold}, light ${look.light}`);
  });

  it('grows with every blow', () => {
    for (const size of SIZES) {
      const k = KINDS[size];
      const [full, less, least] = [1, 0.6, 0.2].map((share) => {
        const f = foe(k, { act: 'ring', hp: k.hp * share });
        return show(createMoves(f), f, 3);
      });
      assert.ok(full.light + 0.15 < less.light && less.light + 0.15 < least.light, `${size}: ${[full, less, least].map((l) => l.light.toFixed(2))}`);
      assert.ok(full.cold > less.cold && less.cold > least.cold, `${size}: ${[full, less, least].map((l) => l.cold.toFixed(2))}`);
    }
  });

  it('shines at the blow that beats one, fades slowly, and never quite goes', () => {
    const f = foe(KINDS.man, { act: 'ring', hp: 1 });
    const moves = createMoves(f);
    show(moves, f, 1);
    Object.assign(f, { act: 'heap', t: 0, hp: 0 });
    const lights = [];
    show(moves, f, 30, ({ light, cold }, t) => {
      lights.push(light);
      if (t > 3) assert.ok(cold < 0.05, `${cold}`);
    });
    assert.ok(Math.max(...lights.slice(0, 30)) > 0.85, `at first ${Math.max(...lights.slice(0, 30))}`);
    const late = lights.at(-1);
    assert.ok(late > 0.08 && late < 0.4, `after half a minute ${late}`);
    assert.ok(lights[Math.round(4 / DT)] > late + 0.1, 'it does not go out at once');
  });

  it('of one that lay there before the game was opened is the small rest that stays', () => {
    const f = foe(KINDS.man, { act: 'heap', hp: 0 });
    const look = show(createMoves(f), f, DT);
    assert.ok(look.light < 0.4 && look.cold < 0.05, `cold ${look.cold}, light ${look.light}`);
  });

  it('comes from a fire as well, without a blow', () => {
    const f = foe(KINDS.man, { act: 'sit' });
    const moves = createMoves(f);
    const far = { ...show(moves, f, 4, () => {}, { warm: 0 }) };
    const near = show(moves, f, 6, () => {}, { warm: 1 });
    assert.ok(near.cold < far.cold - 0.4 && near.light > far.light + 0.1, `far: cold ${far.cold}, light ${far.light}; near: cold ${near.cold}, light ${near.light}`);
  });

  it('flares in one that raises its arms, and lies open while the big one is weak', () => {
    const k = KINDS.big;
    const light = (act, more = {}) => {
      const f = foe(k, { act, move: k.moves[0], long: 1.3, ...more });
      return show(createMoves(f), f, 0.9).light;
    };
    assert.ok(light('up') > light('ring') + 0.15, 'arms up');
    for (const act of ['rest', 'reel', 'kneel']) assert.ok(light(act) > light('ring') + 0.3, act);
  });
});
