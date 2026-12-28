// Checks on the shapes of the water: nothing folded, nothing running uphill, and no edge that shows.

import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { TIMES } from '../src/times.js';
import { buildFalls } from '../src/water/falls.js';
import { bakeMirror, REACH } from '../src/water/mirror.js';
import { buildSurface } from '../src/water/surface.js';
import { createWorld } from '../src/world/index.js';
import { fakeWorld } from '../tools/fakeworld.js';

/** A river that doubles back on itself in a bend far tighter than the river is wide. */
function hairpin() {
  const line = [];
  for (let z = -60; z < 0; z += 6) line.push([-5, z]);
  for (let a = 0; a <= 180; a += 30) line.push([-5 * Math.cos((a * Math.PI) / 180), 5 * Math.sin((a * Math.PI) / 180)]);
  for (let z = -6; z >= -60; z -= 6) line.push([5, z]);
  const points = line.map(([x, z], i) => ({ x, z, y: 100 - i * 0.05, half: 9, depth: 1 }));
  const heightAt = (x, z) => 98 + 0.2 * Math.min(...points.map((p) => Math.hypot(p.x - x, p.z - z)));
  return { heightAt, water: { channels: [{ id: 'hairpin', points }], lakes: [], falls: [] } };
}

const worlds = { 'the small world': fakeWorld(), 'a hairpin bend': hairpin() };
before(async () => {
  worlds['the valley'] = await createWorld();
});
const names = ['the small world', 'a hairpin bend', 'the valley'];

/** Every triangle as [ax, az, bx, bz, cx, cz]. */
function* triangles({ position, index }) {
  for (let i = 0; i < index.length; i += 3) yield [0, 1, 2].flatMap((k) => [position[index[i + k] * 3], position[index[i + k] * 3 + 2]]);
}
const area = ([ax, az, bx, bz, cx, cz]) => ((bz - az) * (cx - ax) - (bx - ax) * (cz - az)) / 2;

describe('the water surface', () => {
  for (const name of names) {
    it(`has no broken numbers and no folded triangles in ${name}`, () => {
      const sheet = buildSurface(worlds[name]);
      for (const key of ['position', 'flow', 'water', 'layer']) assert.ok(sheet[key].every(Number.isFinite), key);
      for (const t of triangles(sheet)) assert.ok(area(t) > 1e-5, `folded or flat at ${t[0].toFixed(1)}, ${t[1].toFixed(1)}`);
    });

    it(`never rises on its way down in ${name}`, () => {
      const { position, flow, layer } = buildSurface(worlds[name]);
      for (let i = 1; i < layer.length; i++) {
        if (layer[i] === 0 || layer[i] !== layer[i - 1]) continue;
        assert.ok(flow[i * 4] >= flow[i * 4 - 4]);
        assert.ok(position[i * 3 + 1] <= position[i * 3 - 2], `uphill at ${position[i * 3].toFixed(0)}, ${position[i * 3 + 2].toFixed(0)}`);
      }
    });

    it(`ends under the bank, or fades out, in ${name}`, () => {
      const { heightAt, water } = worlds[name];
      const { position, water: numbers, index } = buildSurface(worlds[name]);
      const count = position.length / 3;
      const uses = new Map(); // an edge that only one triangle uses is an outer edge
      for (let i = 0; i < index.length; i++) {
        const [a, b] = [index[i], index[i % 3 === 2 ? i - 2 : i + 1]];
        const edge = Math.min(a, b) * count + Math.max(a, b);
        uses.set(edge, (uses.get(edge) ?? 0) + 1);
      }
      for (const [edge, n] of uses) {
        if (n > 1) continue;
        for (const i of [edge % count, Math.floor(edge / count)]) {
          const [x, y, z] = position.slice(i * 3, i * 3 + 3);
          const atAnEnd = water.channels.some(({ points }) => [points[0], points[points.length - 1]].some((p) => Math.hypot(p.x - x, p.z - z) < p.half * 1.6 + 3));
          if (atAnEnd || numbers[i * 4 + 3] === 0) continue;
          assert.ok(heightAt(x, z) > y - 0.03, `an edge shows at ${x.toFixed(1)}, ${z.toFixed(1)}`);
        }
      }
    });
  }

  it('covers no spot twice where a river bends back on itself', () => {
    const all = [...triangles(buildSurface(worlds['a hairpin bend']))];
    for (let x = -15; x <= 15; x += 0.37) {
      for (let z = -40; z <= 15; z += 0.73) {
        const over = all.filter(([ax, az, bx, bz, cx, cz]) => area([ax, az, bx, bz, x, z]) > 0 && area([bx, bz, cx, cz, x, z]) > 0 && area([cx, cz, ax, az, x, z]) > 0);
        assert.ok(over.length < 2, `${over.length} triangles over ${x.toFixed(1)}, ${z.toFixed(1)}`);
      }
    }
  });

  it('covers every wet spot in the valley', () => {
    // Draw the surface on a grid of 1 m, seen from straight above: what is lower than something already drawn is hidden.
    const world = worlds['the valley'];
    const { position, water, index } = buildSurface(world);
    const [x0, z0, nx, nz] = [-1500, -1950, 3000, 3900];
    const top = new Float32Array(nx * nz).fill(-Infinity);
    const bare = new Float32Array(nx * nz).fill(1);
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = index.slice(i, i + 3);
      const [ax, az, bx, bz, cx, cz] = [a, b, c].flatMap((k) => [position[k * 3] - x0, position[k * 3 + 2] - z0]);
      const all = area([ax, az, bx, bz, cx, cz]);
      for (let z = Math.ceil(Math.min(az, bz, cz)); z <= Math.max(az, bz, cz); z++) {
        for (let x = Math.ceil(Math.min(ax, bx, cx)); x <= Math.max(ax, bx, cx); x++) {
          const [u, v] = [area([cx, cz, ax, az, x, z]) / all, area([ax, az, bx, bz, x, z]) / all];
          if (u < 0 || v < 0 || u + v > 1) continue;
          const mix = (list, size, at) => list[a * size + at] * (1 - u - v) + list[b * size + at] * u + list[c * size + at] * v;
          const y = mix(position, 3, 1);
          const k = z * nx + x;
          if (y < top[k]) continue;
          top[k] = y;
          bare[k] *= 1 - Math.min(1, mix(water, 4, 3));
        }
      }
    }
    bare.forEach((much, k) => {
      const [x, z] = [x0 + (k % nx), z0 + Math.floor(k / nx)];
      if (much < 0.15 || world.valley.toWater(x, z) > -0.7 || world.valley.edge(x, z) > 0) return;
      const depth = world.waterAt(x, z) - world.heightAt(x, z);
      assert.ok(depth < 0.15, `the bed shows through ${depth.toFixed(1)} m of water at ${x}, ${z}`);
    });
  });

  it('is the same every time', () => {
    const make = () => JSON.stringify([buildSurface(worlds['the valley']), buildFalls(worlds['the valley'])]);
    assert.ok(make() === make());
  });
});

describe('the falls', () => {
  it('drop from the cliff into the stream below', () => {
    const world = worlds['the valley'];
    const { position, water, mist } = buildFalls(world);
    assert.ok(position.every(Number.isFinite) && water.every(Number.isFinite));

    // The middle line of every sheet, from the lip down.
    const lines = [];
    for (let i = 0; i < mist.length; i++) {
      if (mist[i] || water[i * 4] !== 0) continue;
      if (water[i * 4 + 1] === 0) lines.push([]);
      lines[lines.length - 1].push(position.slice(i * 3, i * 3 + 3));
    }
    assert.equal(lines.length, world.water.falls.length);
    lines.forEach((line, i) => {
      const { top, bottom } = world.water.falls[i];
      const [, lip] = line[0];
      const [x, foot, z] = line[line.length - 1];
      assert.ok(lip <= top && lip - foot > (top - bottom) * 0.5, `fall ${i} drops from ${lip.toFixed(0)} to ${foot.toFixed(0)}`);
      const stream = world.waterAt(x, z);
      assert.ok(foot < stream && foot > stream - 1.5, `fall ${i} ends at ${foot.toFixed(1)}, the water is at ${stream.toFixed(1)}`);
      for (let k = 1; k < line.length; k++) assert.ok(line[k][1] <= line[k - 1][1]);
    });
  });
});

describe('the foot of a fall', () => {
  /** The mist of one fall, as [metres that it reaches above the water it rises from, metres that it reaches to each side]. */
  const mistOf = (world, fall) => {
    const { water, mist } = buildFalls({ ...world, water: { ...world.water, falls: [fall] } });
    const sizes = [];
    for (let i = 0; i < mist.length; i++) if (mist[i]) sizes.push(water[i * 4 + 3]);
    return sizes.map((size) => [size * 1.8, size * 1.3]); // see fallVertex in src/water/shaders.js
  };

  it('is veiled in mist that suits its height, so that a small fall does not vanish in it', () => {
    const world = worlds['the valley'];
    for (const fall of world.water.falls) {
      const tall = fall.top - fall.bottom;
      const highest = Math.max(...mistOf(world, fall).map(([up]) => up));
      assert.ok(highest < 0.5 * tall, `mist rises ${highest.toFixed(0)} m from a fall of ${tall.toFixed(0)} m`);
    }
  });

  it('is made of water that shatters only near the ground, so that people can look through a small fall', () => {
    const world = worlds['the valley'];
    for (const fall of world.water.falls) {
      const { position, water, mist } = buildFalls({ ...world, water: { ...world.water, falls: [fall] } });
      for (let i = 0; i < mist.length; i++) {
        const up = position[i * 3 + 1] - fall.bottom;
        if (!mist[i] && up > 0.3 * (fall.top - fall.bottom)) assert.ok(water[i * 4 + 2] <= 1, `a fall of ${(fall.top - fall.bottom).toFixed(0)} m is white foam ${up.toFixed(1)} m up`);
      }
    }
  });

  it('turns the stream white, for further below a tall fall than below a small one', () => {
    const world = worlds['the valley'];
    const { position, water, layer } = buildSurface(world);
    for (const fall of world.water.falls) {
      const tall = fall.top - fall.bottom;
      const { points } = world.water.channels.find((c) => Math.hypot(c.points[0].x - fall.x, c.points[0].z - fall.z) < 100);
      const [head] = points;
      let furthest = 0;
      let foam = 0;
      for (let i = 0; i < layer.length; i++) {
        const away = Math.hypot(position[i * 3] - head.x, position[i * 3 + 2] - head.z);
        if (away > 60 || Math.abs(position[i * 3 + 1] - head.y) > 5) continue;
        if (water[i * 4 + 2] > 1) furthest = Math.max(furthest, away); // whiter than any rapids
        foam = Math.max(foam, water[i * 4 + 2]);
      }
      assert.ok(foam > 1.5, `there is no foam below the fall at ${fall.x.toFixed(0)}, ${fall.z.toFixed(0)}`);
      assert.ok(furthest < tall, `the stream is white for ${furthest.toFixed(0)} m below a fall of ${tall.toFixed(0)} m`);
    }
  });
});

describe('the picture that water mirrors', () => {
  it('knows the height of the land', () => {
    const world = worlds['the small world'];
    const { size, data } = bakeMirror(world, [40, -30]);
    assert.ok(data.length === size * size * 4 && data.every(Number.isFinite));
    const middle = (size * size + size) * 2;
    assert.ok(Math.abs(data[middle + 3] - world.heightAt(40, -30)) < 3);
  });

  it('is lit from where the light comes from, as brightly as the land', () => {
    const world = worlds['the valley'];
    const map = bakeMirror(world, [40, -30]);
    const { size, data } = map;
    const { uSunlight, uSkylight } = TIMES.afternoon.shown;
    const cell = (d) => Math.floor((0.5 + (0.5 * d) / (Math.abs(d) + REACH)) * size);
    const g = {};
    const faces = { east: [], west: [] };
    for (let z = -900; z < 900; z += 40) {
      for (let x = -900; x < 900; x += 40) {
        world.groundAt(x, z, g);
        if (Math.abs(g.normal[0]) > 0.4) faces[g.normal[0] > 0 ? 'east' : 'west'].push((cell(z + 30) * size + cell(x - 40)) * 4);
      }
    }
    const lit = Object.fromEntries(Object.entries({ east: [0.8, 0.6, 0], west: [-0.8, 0.6, 0] }).map(([id, from]) => {
      map.light({ from, shown: { uSunlight, uSkylight } });
      return [id, data.slice()];
    }));
    for (const [side, other] of [['east', 'west'], ['west', 'east']]) {
      const share = faces[side].filter((i) => lit[side][i] > lit[other][i] * 1.1).length / faces[side].length;
      assert.ok(faces[side].length > 50 && share > 0.6, `of ${faces[side].length} slopes to the ${side}, ${Math.round(share * 100)}% are lighter with the light from there`);
    }

    const heights = data.filter((_, i) => i % 4 === 3);
    const mean = {};
    for (const [id, time] of Object.entries(TIMES)) {
      map.light(time);
      mean[id] = data.reduce((sum, v, i) => (i % 4 === 3 ? sum : sum + v), 0) / size ** 2;
    }
    assert.ok(mean.night < 0.65 * mean.evening && mean.evening < mean.afternoon, JSON.stringify(mean));
    assert.deepEqual(data.filter((_, i) => i % 4 === 3), heights);
  });
});
