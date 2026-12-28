// Checks on trees, rocks and grass: they have the size they should, cost what they may, and grow where they belong.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { GROUND, NEAR_SHADOW, TREE_KINDS } from '../src/config.js';
import { CARPETS, createCarpet } from '../src/plants/cover.js';
import { rockShapes } from '../src/plants/rocks.js';
import { NUMBERS_PER_TRIANGLE } from '../src/plants/shape.js';
import { arrange, leafColor, NUMBERS_PER_PLANT } from '../src/plants/standing.js';
import { treeShapes, VARIANTS } from '../src/plants/trees.js';
import { undergrowthShapes } from '../src/plants/undergrowth.js';
import { buildPlants } from '../src/plants.js';
import { TIMES } from '../src/times.js';
import { createWorld } from '../src/world/index.js';
import { clamp, random } from '../src/world/noise.js';
import { fakeWorld } from '../tools/fakeworld.js';
import * as THREE from '../vendor/three/three.module.js';

/** The triangles of a packed shape. */
const unpack = (data) =>
  Array.from({ length: data.length / NUMBERS_PER_TRIANGLE }, (_, i) => {
    const t = data.subarray(i * NUMBERS_PER_TRIANGLE, (i + 1) * NUMBERS_PER_TRIANGLE);
    return { corners: [0, 4, 8].map((k) => t.subarray(k, k + 3)), sway: [t[3], t[7], t[11]], normal: t.subarray(12, 15), leaf: t[15], color: t.subarray(16, 19) };
  });

/** The plants in a list of them, without the places where nothing grows. */
const grown = (numbers) =>
  Array.from({ length: numbers.length / NUMBERS_PER_PLANT }, (_, i) => numbers.subarray(i * NUMBERS_PER_PLANT, (i + 1) * NUMBERS_PER_PLANT)).filter((p) => p[3] > 0);

const near = (value, wanted, part, what) => assert.ok(Math.abs(value - wanted) <= part * wanted, `${what} is ${value.toFixed(2)}, not ${wanted}`);

const shapes = { tree: treeShapes(), rock: rockShapes(), 'ground plant': undergrowthShapes() };

describe('the shapes', () => {
  it('of trees fill the sizes that shadows and collisions count on', () => {
    shapes.tree.forEach((levels, shape) => {
      const kind = TREE_KINDS[Math.floor(shape / VARIANTS)];
      levels.forEach((data, level) => {
        const name = `${kind.id} ${shape % VARIANTS} at level ${level}`;
        const leaves = unpack(data).filter((t) => t.leaf).flatMap((t) => t.corners);
        near(Math.max(...leaves.map((p) => p[1])), kind.height, 0.08, `the height of ${name}`);
        near(Math.min(...leaves.map((p) => p[1])), kind.crown, 0.08, `the lowest leaf of ${name}`);
        near(Math.max(...leaves.map((p) => Math.hypot(p[0], p[2]))), kind.radius, 0.08, `the radius of ${name}`);
      });
      const trunk = unpack(levels[0]).filter((t) => !t.leaf).flatMap((t) => t.corners).filter((p) => p[1] > 0.4 && p[1] < 0.7);
      near(Math.max(...trunk.map((p) => Math.hypot(p[0], p[2]))), kind.trunk, 0.08, `the trunk of ${kind.id}`);
    });
  });

  it('of rocks are 1 m in radius and partly in the ground', () => {
    for (const levels of shapes.rock) {
      for (const data of levels) {
        const corners = unpack(data).flatMap((t) => t.corners);
        near(Math.max(...corners.map((p) => Math.hypot(p[0], p[2]))), 1, 0.08, 'the radius');
        assert.ok(Math.min(...corners.map((p) => p[1])) < -0.3);
      }
    }
  });

  const budgets = { tree: [[150, 260], [30, 50], [8, 16]], rock: [[20, 260], [10, 50], [4, 16]], 'ground plant': [[8, 16], [4, 8], [2, 4]] };
  for (const [what, budget] of Object.entries(budgets)) {
    it(`of every ${what} have as many triangles as they may`, () => {
      for (const levels of shapes[what]) {
        assert.equal(levels.length, 3);
        levels.forEach((data, level) => {
          const count = data.length / NUMBERS_PER_TRIANGLE;
          assert.ok(count >= budget[level][0] && count <= budget[level][1], `${count} triangles at level ${level}`);
        });
      }
    });

    it(`of every ${what} have no broken numbers`, () => {
      for (const { corners, sway, normal, leaf, color } of shapes[what].flat().flatMap(unpack)) {
        assert.ok([...corners.flatMap((p) => [...p]), ...sway].every(Number.isFinite));
        assert.ok(Math.abs(Math.hypot(...normal) - 1) < 1e-3);
        assert.ok(leaf === 0 || leaf === 1);
        assert.ok(color.every((v) => v >= 0 && v < 2));
        corners.forEach((p, k) => assert.ok(sway[k] >= 0 && sway[k] <= 0.6 && (p[1] > 0 || sway[k] === 0), 'the wind moves the top, not the foot'));
      }
    });
  }

  it('are the same every time', () => {
    assert.deepEqual([treeShapes(), rockShapes(), undergrowthShapes()], Object.values(shapes));
  });
});

describe('leaves', () => {
  it('turn gold and rust on some broadleaf trees and on no conifer', () => {
    TREE_KINDS.forEach(({ id }, kind) => {
      for (let tint = 0; tint < 1; tint += 0.01) {
        const [r, g, b] = leafColor(kind, tint);
        const turned = tint >= 0.72 && (id === 'oak' || id === 'birch');
        assert.ok(turned ? r > g && g > b : g > r && g > b, `${id} at ${tint.toFixed(2)}`);
      }
    });
  });
});

/** Trees and rocks strewn over a flat valley of 2.2 by 3.2 km, and slopes around it. */
function strewn(trees, farTrees, rocks) {
  const rand = random(5);
  const strew = (count, wide, long) => {
    const list = { count, x: [], y: [], z: [], size: [], turn: [], kind: [], tint: [] };
    for (let i = 0; i < count; i++) {
      list.x.push((rand() - 0.5) * wide);
      list.y.push(130 + rand());
      list.z.push((rand() - 0.5) * long);
      list.size.push(0.7 + rand() * 0.6);
      list.turn.push(rand() * 6);
      list.kind.push(Math.floor(rand() * 4));
      list.tint.push(rand());
    }
    return list;
  };
  return {
    heightAt: () => 130,
    normalAt: () => [0, 1, 0],
    waterAt: () => -Infinity,
    collidersNear: () => [],
    groundAt: (x, z, out) => Object.assign(out, { y: 130, normal: [0, 1, 0], color: [0.2, 0.3, 0.1], kind: GROUND.grass }),
    trees: strew(trees, 2200, 3200),
    farTrees: strew(farTrees, 4000, 5000),
    rocks: strew(rocks, 2200, 3200),
  };
}

describe('the list of all trees and rocks', () => {
  const world = strewn(3000, 500, 400);
  const { data, patches, cells, regions } = arrange(world);

  it('holds each of them once', () => {
    const key = (x, y, z) => [x, y, z].map(Math.fround).join();
    const wanted = [world.trees, world.farTrees, world.rocks].flatMap((list) => list.x.map((x, i) => key(x, list.y[i], list.z[i])));
    assert.deepEqual(grown(data).map(([x, y, z]) => key(x, y, z)).sort(), wanted.sort());
  });

  it('is cut into stretches that leave nothing out and know where their plants stand', () => {
    for (const stretches of [patches, cells, regions]) {
      let next = 0;
      for (const { from, to, x, y, z, radius, tall } of stretches) {
        assert.equal(from, next);
        next = to;
        for (let i = from; i < to; i++) {
          const [px, py, pz, size, , shape] = data.subarray(i * NUMBERS_PER_PLANT);
          assert.ok(Math.hypot(px - x, py - y, pz - z) <= radius + 0.01);
          assert.ok(size * (TREE_KINDS[Math.floor(shape / VARIANTS)]?.height ?? 1) <= tall + 0.01);
        }
      }
      assert.equal(next * NUMBERS_PER_PLANT, data.length);
    }
  });
});

describe('the ground cover', () => {
  const world = fakeWorld();
  const quiet = () => {};

  it('is the same whichever way the player comes', () => {
    for (const options of CARPETS) {
      const straight = createCarpet(world, options, 0, quiet);
      const roundabout = createCarpet(world, options, 0, quiet);
      straight.plant(60, 40, Infinity);
      for (let i = 60; i >= 0; i--) roundabout.plant(60 + i * 2, 40 - i, Infinity);
      const sorted = ({ numbers }) => grown(numbers).map((p) => p.join()).sort();
      assert.ok(sorted(straight).length > 500);
      assert.deepEqual(sorted(straight), sorted(roundabout));
    }
  });

  it('spreads its work over many frames', () => {
    let changes = 0;
    const carpet = createCarpet(world, CARPETS[0], 0, () => changes++);
    carpet.plant(60, 40, 2);
    assert.equal(changes, 2);
    carpet.plant(60, 40, Infinity);
    assert.equal(changes, 169);
    carpet.plant(60.01, 40, Infinity);
    assert.equal(changes, 169, 'standing still costs nothing');
  });

  it('stands on the ground, and not on paths, rock, snow or river beds', () => {
    const kinds = Object.values(GROUND);
    const kindAt = (x) => kinds[((Math.floor(x / 4) % kinds.length) + kinds.length) % kinds.length];
    const groundAt = (x, z, out) => Object.assign(out, { y: 100, normal: [0, 1, 0], color: [0.2, 0.3, 0.1], kind: kindAt(x) });
    const striped = { ...world, waterAt: () => 99.8, groundAt };
    const seen = new Set();
    for (const options of CARPETS) {
      const carpet = createCarpet(striped, options, 0, quiet);
      carpet.plant(0, 0, Infinity);
      for (const [x, y] of grown(carpet.numbers)) {
        assert.equal(y, 100);
        seen.add(kindAt(x));
      }
    }
    assert.deepEqual([...seen].sort(), [GROUND.grass, GROUND.meadow, GROUND.forest, GROUND.shore].sort());
  });

  it('does not grow through walls and tree trunks', () => {
    const lawn = strewn(0, 0, 0);
    const [cos, sin] = [Math.cos(0.6), Math.sin(0.6)];
    const walls = [{ kind: 'box', x: 3, z: 2, hx: 4, hz: 1, cos, sin, y0: 129, y1: 140 }, { kind: 'cyl', x: -5, z: -3, r: 2, y0: 129, y1: 140 }];
    const inside = ([px, , pz]) => [Math.abs((px - 3) * cos + (pz - 2) * sin) < 4 && Math.abs((pz - 2) * cos - (px - 3) * sin) < 1, Math.hypot(px + 5, pz + 3) < 2];
    const count = (colliders) => {
      const carpet = createCarpet({ ...lawn, collidersNear: () => colliders }, CARPETS[0], 0, quiet);
      carpet.plant(0, 0, Infinity);
      return grown(carpet.numbers).filter((p) => inside(p).some(Boolean)).length;
    };
    assert.ok(count([]) > 50);
    assert.equal(count(walls), 0);
  });
});

describe('all plants together', () => {
  /** What the camera would draw: the meshes in view, as three.js picks them. */
  function look(plants, [x, y, z], yaw, pitch = 0) {
    const camera = new THREE.PerspectiveCamera(55, 16 / 9, 0.8, 26000);
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
    camera.position.set(x, y, z);
    camera.updateMatrixWorld();
    plants.update(1 / 60, 0, camera);
    const view = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const meshes = plants.object.children.filter((m) => m.visible && (!m.frustumCulled || view.intersectsSphere(m.geometry.boundingSphere)));
    const triangles = meshes.reduce((sum, { geometry }) => sum + (geometry.instanceCount * geometry.attributes.position.count) / 3, 0);
    return { view, meshes, triangles };
  }

  it('draws every tree close by in full, and draws it once', () => {
    const world = fakeWorld();
    const plants = buildPlants(world);
    for (const [x, z, yaw] of [[120, 0, 0], [118, 1, 0.1], [-200, 90, 2], [-200, 90, 4], [0, 0, 1]]) {
      const eye = [x, world.heightAt(x, z) + 1.7, z];
      const { view, meshes } = look(plants, eye, yaw);
      const { array } = meshes.find((m) => m.castShadow).geometry.attributes.place.data;
      const count = meshes.find((m) => m.castShadow).geometry.instanceCount;
      const full = Array.from({ length: count }, (_, i) => `${array[i * NUMBERS_PER_PLANT]} ${array[i * NUMBERS_PER_PLANT + 2]}`);
      assert.equal(new Set(full).size, count, 'none is drawn twice');
      const { trees } = world;
      for (let i = 0; i < trees.count; i++) {
        const height = TREE_KINDS[trees.kind[i]].height * trees.size[i];
        const tree = new THREE.Sphere(new THREE.Vector3(trees.x[i], trees.y[i] + height / 2, trees.z[i]), height / 2);
        if (Math.hypot(trees.x[i] - eye[0], trees.y[i] - eye[1], trees.z[i] - eye[2]) > 130 || !view.intersectsSphere(tree)) continue;
        assert.ok(full.includes(`${Math.fround(trees.x[i])} ${Math.fround(trees.z[i])}`), `the tree at ${trees.x[i].toFixed(1)}, ${trees.z[i].toFixed(1)} is missing`);
      }
    }
  });

  it('lets every tree throw its shadow whose shadow comes near, however long it is at that time of day', () => {
    const world = fakeWorld();
    const plants = buildPlants(world);
    const { trees } = world;
    for (const [id, time] of Object.entries(TIMES)) {
      plants.setTime(time);
      for (const [x, z, yaw] of [[120, 0, 0], [-200, 90, 2], [0, 0, 1]]) {
        const { meshes } = look(plants, [x, world.heightAt(x, z) + 1.7, z], yaw);
        const near = meshes.find((m) => m.castShadow);
        near.onBeforeShadow();
        const { array } = near.geometry.attributes.place.data;
        const casting = new Set(Array.from({ length: near.geometry.instanceCount }, (_, i) => `${array[i * NUMBERS_PER_PLANT]} ${array[i * NUMBERS_PER_PLANT + 2]}`));
        near.onAfterShadow();
        for (let i = 0; i < trees.count; i++) {
          const [dx, dz] = [trees.x[i] - x, trees.z[i] - z];
          if (Math.hypot(dx, dz) > 125) continue;
          const tall = TREE_KINDS[trees.kind[i]].height * trees.size[i];
          const [sx, sz] = [(-time.from[0] / time.from[1]) * tall, (-time.from[2] / time.from[1]) * tall];
          const along = clamp(-(dx * sx + dz * sz) / (sx * sx + sz * sz), 0, 1);
          if (Math.hypot(dx + along * sx, dz + along * sz) > NEAR_SHADOW.full) continue;
          assert.ok(casting.has(`${Math.fround(trees.x[i])} ${Math.fround(trees.z[i])}`), `in the ${id} the tree at ${trees.x[i].toFixed(1)}, ${trees.z[i].toFixed(1)} has no shadow`);
        }
      }
    }
  });

  it('stays within 70 draw calls anywhere, and within 700,000 triangles from the ledge', async () => {
    const world = await createWorld();
    const plants = buildPlants(world);
    const from = ({ x, z, yaw, pitch }, turn = 0) => look(plants, [x, world.heightAt(x, z) + 1.7, z], yaw + turn, pitch);
    for (const place of world.places) {
      for (let turn = 0; turn < 6; turn++) {
        const calls = from(place, turn).meshes.length;
        assert.ok(calls <= 70, `${calls} draw calls from ${place.id}`);
      }
    }
    const { triangles } = from(world.places[0]);
    assert.ok(triangles <= 700000, `${triangles} triangles`);
    plants.setDetail(0);
    assert.ok(from(world.places[0]).triangles < 0.85 * triangles, 'a weak computer gets less to do');
  });
});
