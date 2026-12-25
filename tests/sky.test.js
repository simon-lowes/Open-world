// Checks on the sky: clouds are whole and within budget, and the storks fly smoothly without hitting anything.

import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { CASTLES, LEDGE } from '../src/layout.js';
import { buildSky } from '../src/sky.js';
import { buildCloud } from '../src/sky/cloudshape.js';
import { createWorld } from '../src/world/index.js';
import * as THREE from '../vendor/three/three.module.js';

const allRound = [-9000, 9000].flatMap((x) => [-9000, 9000].flatMap((y) => [-9000, 9000].map((z) => [x, y, z])));
const shapes = {
  'a small cloud': { tuft: [700, 220], cell: 30, seed: 5, seenFrom: allRound },
  'a large cloud': { row: [3000, 1400], cell: 110, seed: 5, seenFrom: allRound },
};

describe('one cloud', () => {
  it('comes out the same for the same seed and different for another', () => {
    const cloud = shapes['a small cloud'];
    assert.deepEqual(buildCloud(cloud), buildCloud(cloud));
    assert.notDeepEqual(buildCloud(cloud).position, buildCloud({ ...cloud, seed: 6 }).position);
  });

  for (const [name, cloud] of Object.entries(shapes)) {
    it(`is a closed skin that faces outwards for ${name}`, () => {
      const { position } = buildCloud(cloud);
      assert.ok(position.every(Number.isFinite));
      const [a, b, c, facing] = Array.from({ length: 4 }, () => new THREE.Vector3());
      const sum = new THREE.Vector3();
      let area = 0;
      let volume = 0;
      for (let i = 0; i < position.length; i += 9) {
        a.fromArray(position, i);
        b.fromArray(position, i + 3).sub(a);
        c.fromArray(position, i + 6).sub(a);
        facing.crossVectors(b, c);
        sum.add(facing);
        area += facing.length();
        volume += facing.dot(a) / 6;
      }
      assert.ok(sum.length() < area * 1e-5, 'there is a hole in it');
      assert.ok(volume > 0, 'it is inside out');
    });

    it(`stands on its base line and is as tall as asked for ${name}`, () => {
      const { position } = buildCloud(cloud);
      const heights = position.filter((_, i) => i % 3 === 1);
      const tall = (cloud.tuft ?? cloud.row)[1];
      assert.ok(Math.min(...heights) > -0.35 * tall && Math.min(...heights) < 0);
      assert.ok(Math.max(...heights) > 0.75 * tall && Math.max(...heights) < 1.25 * tall);
    });
  }
});

describe('the whole sky', () => {
  const { object } = buildSky();

  it('stays within 10 draw calls and 60,000 triangles', () => {
    let calls = 0;
    let triangles = 0;
    object.traverse(({ isMesh, geometry, count = 1 }) => {
      if (!isMesh) return;
      calls++;
      triangles += ((geometry.index ?? geometry.attributes.position).count / 3) * count;
    });
    assert.ok(calls <= 10, `${calls} calls`);
    assert.ok(triangles <= 60000, `${triangles} triangles`);
  });

  it('hangs every cloud between 1,500 and 2,300 metres', () => {
    const { position, aHome } = object.getObjectByName('clouds').geometry.attributes;
    const base = new Map();
    for (let i = 0; i < position.count; i++) base.set(aHome.getX(i), Math.min(base.get(aHome.getX(i)) ?? Infinity, position.getY(i)));
    assert.ok(base.size > 10);
    for (const y of base.values()) assert.ok(y > 1500 && y < 2300, `a base at ${y.toFixed(0)} m`);
  });
});

describe('the storks', () => {
  const sky = buildSky();
  const storks = sky.object.getObjectByName('birds');
  const camera = { position: new THREE.Vector3(LEDGE.x, LEDGE.y + 1.7, LEDGE.z) };
  const matrix = new THREE.Matrix4();
  const at = (time) => {
    sky.update(0, time, camera);
    return Array.from({ length: storks.count }, (_, i) => {
      storks.getMatrixAt(i, matrix);
      return new THREE.Vector3().setFromMatrixPosition(matrix);
    });
  };
  let world;
  before(async () => {
    world = await createWorld();
  });

  it('fly at a steady pace without sudden turns', () => {
    let [last, now] = [at(0), at(1)];
    for (let time = 2; time < 300; time++) {
      const next = at(time);
      next.forEach((p, i) => {
        const before = now[i].clone().sub(last[i]);
        const after = p.clone().sub(now[i]);
        assert.ok(after.length() > 5 && after.length() < 17, `${after.length().toFixed(1)} m/s at ${time} s`);
        assert.ok(before.angleTo(after) < 0.4, `turns too sharply at ${time} s`);
      });
      [last, now] = [now, next];
    }
  });

  it('keep clear of the land, the trees and the castles', () => {
    for (let time = 0; time < 300; time++) {
      for (const p of at(time)) {
        const above = p.y - world.heightAt(p.x, p.z);
        assert.ok(above > 20, `only ${above.toFixed(0)} m above the land at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
        for (const { id, x, y, z, radius, height } of CASTLES) {
          assert.ok(Math.hypot(p.x - x, p.z - z) > radius + 5 || p.y > y + height + 5, `into the ${id} castle at ${time} s`);
        }
      }
    }
  });

  it('pass close in front of the ledge within the first minute', () => {
    let nearest = Infinity;
    for (let time = 0; time < 60; time++) for (const p of at(time)) nearest = Math.min(nearest, p.distanceTo(camera.position));
    assert.ok(nearest > 50 && nearest < 150, `${nearest.toFixed(0)} m`);
  });
});
