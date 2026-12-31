// Checks on the gate of the lake castle, which opens as the adventure goes on: its two leaves, and the wardrobes that
// people have pushed against them.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCastle } from '../src/castles/build.js';
import { buildLakeGate, SWING, turnOf } from '../src/castles/lakegate.js';
import { PEOPLE, SLEEPER } from '../src/castles/people.js';
import { CAMERA } from '../src/config.js';
import { CASTLES, inCastle } from '../src/layout.js';
import { assertNoNooks, assertNothingWalkedThrough, assertSound, assertWayBack, explore, footing, look } from './stones.js';

const site = CASTLES.find((c) => c.id === 'lake');
const castle = buildCastle(site);
const spot = (right, front) => inCastle(site, right, front);
const before = [castle.gate.x, castle.gate.z, site.y]; // the spot in front of the gate

/** The triangles of a leaf where it stands when it is so many degrees open. */
function leafAt(leaf, degrees) {
  const turn = turnOf(leaf, degrees);
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const turned = (list, { x, y, z }) => list.map((v, i) => (i % 3 === 0 ? x + v * cos + list[i + 2] * sin : i % 3 === 1 ? y + v : z - list[i - 2] * sin + v * cos));
  return { positions: turned(leaf.positions, leaf), normals: turned(leaf.normals, { x: 0, y: 0, z: 0 }) };
}

/** The castle as it is with its gate in one of its states: everything one sees, and everything one bumps into. */
function castleWith(state) {
  const gate = buildLakeGate(site);
  gate.set(state);
  const parts = [castle, ...gate.leaves.map((leaf, i) => leafAt(leaf, SWING[state][i])), gate.wardrobes[state === 'open' ? 'out' : 'in']];
  const all = (name) => Float32Array.from(parts.flatMap((p) => [...p[name]]));
  return { positions: all('positions'), normals: all('normals'), colliders: [...castle.colliders, ...gate.colliders], gate };
}
const scenes = Object.fromEntries(Object.keys(SWING).map((state) => [state, castleWith(state)]));

describe('the gate of the lake castle', () => {
  it('is made of sound triangles, and not of many', () => {
    const gate = buildLakeGate(site);
    for (const leaf of gate.leaves) assertSound(leaf, 260);
    for (const set of [gate.wardrobes.in, gate.wardrobes.out]) assertSound(set, 1500);
  });

  it('begins shut, and comes out the same every time', () => {
    const gate = buildLakeGate(site);
    assert.equal(gate.state, 'shut');
    const again = buildLakeGate(site);
    again.set('open');
    again.set('shut');
    for (const part of ['leaves', 'wardrobes', 'colliders']) assert.deepEqual(again[part], gate[part]);
  });

  it('covers the whole way in while it is shut', () => {
    const { positions, normals } = scenes.shut;
    const eye = [before[0], site.y + CAMERA.eye, before[1]];
    for (const x of [-2.4, -1.2, -0.05, 0, 0.05, 1.2, 2.4]) {
      for (const y of [0.1, 1.5, 3, 4.6]) {
        const [aimX, aimZ] = spot(x, 38);
        const ray = [aimX - eye[0], site.y + y - eye[1], aimZ - eye[2]];
        const far = Math.hypot(...ray);
        const { front } = look(positions, normals, eye, ray.map((v) => v / far));
        assert.ok(front < far + 0.4, `there is a way to look through at ${x}, ${y}`);
      }
    }
  });

  it('lets nobody in while it is shut, and everybody as soon as one leaf stands open', () => {
    for (const [state, { colliders }] of Object.entries(scenes)) {
      const height = explore(site, colliders, [before], () => {});
      const [middle, garden] = [height(...spot(14, 19)), height(...spot(13, -25))];
      if (state === 'shut') assert.equal(middle, -Infinity, 'there is a way in');
      else assert.deepEqual([middle, garden], [site.y, site.y], `nobody gets in while it is ${state}`);
    }
  });

  for (const [state, scene] of Object.entries(scenes)) {
    it(`lets nobody walk through anything they see while it is ${state}`, () => assertNothingWalkedThrough(site, scene, [before]));
  }

  it('lets out whoever has come in', () => assertWayBack(site, scenes.ajar, [before]));

  for (const state of ['ajar', 'open']) {
    it(`has no nook in which people get caught while its gate is ${state}`, () => assertNoNooks(site, scenes[state], inCastle(site, 0.6, 24)));
  }

  it('has eleven wardrobes, by day and by night, and none of them stands in a wall or in another one', () => {
    for (const [state, name] of [['ajar', 'in'], ['open', 'out']]) {
      const { colliders, gate } = scenes[state];
      const own = gate.wardrobes[name].colliders;
      assert.equal(own.length, 11);
      for (const box of own) {
        const others = colliders.filter((c) => c !== box);
        for (const [i, j] of [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 0], [0, 1], [1, -1], [1, 0], [1, 1]]) {
          const [a, b] = [i * (box.hx - 0.02), j * (box.hz - 0.02)];
          const [x, z] = [box.x + a * box.cos - b * box.sin, box.z + a * box.sin + b * box.cos];
          for (const c of others) {
            if (c.y1 < site.y) continue;
            const [dx, dz] = [x - c.x, z - c.z];
            const inside = c.kind === 'cyl' ? Math.hypot(dx, dz) < c.r : Math.abs(dx * c.cos + dz * c.sin) < c.hx && Math.abs(dz * c.cos - dx * c.sin) < c.hz;
            assert.ok(!inside, `${name}: a wardrobe stands in something at ${(x - site.x).toFixed(1)}, ${(z - site.z).toFixed(1)}`);
          }
        }
      }
    }
  });

  it('leaves room to stand on every side of the way in', () => {
    for (const front of [37.8, 36, 33, 29]) assert.equal(footing(scenes.ajar.colliders, site.y, ...spot(1.2, front), site.y, 0), site.y, `something stands ${front} m from the middle`);
  });
});

describe('the people in the yard', () => {
  const when = { shut: 'dark', ajar: 'dark', open: 'lit' };
  /** How far a spot is from the edge of something solid. */
  const gap = (c, x, z) => {
    const [dx, dz] = [x - c.x, z - c.z];
    if (c.kind === 'cyl') return Math.hypot(dx, dz) - c.r;
    const [a, b] = [Math.abs(dx * c.cos + dz * c.sin) - c.hx, Math.abs(dz * c.cos - dx * c.sin) - c.hz];
    return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b);
  };
  const there = ({ colliders }) => colliders.filter((c) => c.y1 > site.y + 0.1);
  /** Everybody who is there in a state, with the spot in front of them where somebody would stop to talk. */
  const all = (state) => [...PEOPLE.map((p) => ({ ...p, ...p[when[state]] })), ...(state === 'open' ? [{ id: 'the sleeper', ...SLEEPER }] : [])].map((p) => {
    const far = Math.hypot(p.to[0] - p.at[0], p.to[1] - p.at[1]);
    return { ...p, front: p.at.map((v, i) => v + ((p.to[i] - v) * 1.5) / far) };
  });

  for (const [state, scene] of Object.entries(scenes)) {
    it(`have room, and are in nobody’s way while the gate is ${state}`, () => {
      for (const { id, at, sits, up = 0 } of all(state)) {
        const [x, z] = spot(...at);
        const floor = site.y + up;
        const own = there(scene).filter((c) => c.kind === 'cyl' && Math.hypot(c.x - x, c.z - z) < 0.01);
        assert.equal(own.length, 1, `nothing stops anybody at ${id}`);
        assert.equal(footing(scene.colliders, site.y, x, z, floor, 1.3), null, `somebody can stand on ${id}`);
        for (const c of there(scene)) {
          if (c === own[0] || c.y1 <= floor + 0.01 || c.y0 >= floor + 2.6 || (sits && c.y1 < floor + 0.6)) continue;
          assert.ok(gap(c, x, z) > 0.27, `${id} stands ${gap(c, x, z).toFixed(2)} m from the middle of something`);
        }
      }
    });
  }

  it('can all be talked to, face to face, by whoever has come in', () => {
    for (const state of ['ajar', 'open']) {
      const height = explore(site, scenes[state].colliders, [before], () => {});
      for (const { id, front, up = 0 } of all(state)) assert.equal(height(...spot(...front)), site.y + up, `nobody gets to ${id} while it is ${state}`);
    }
  });

  it('are out of reach for whoever stands before the shut gate', () => {
    for (const { id, at } of all('shut')) assert.ok(Math.hypot(at[0], at[1] - 38.4) > 2.9, `one could talk to ${id} through the wood`);
  });
});
