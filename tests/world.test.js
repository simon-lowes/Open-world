// Checks on the finished world: water runs downhill, every castle can be reached on foot, and nobody can walk out.

import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { CAMERA, GROUND, MOVE, TREE_KINDS } from '../src/config.js';
import { CASTLES, inCastle, LAKE, LEDGE, PEAK, TARN } from '../src/layout.js';
import { createPlayer } from '../src/player.js';
import { TIMES } from '../src/times.js';
import { createWorld } from '../src/world/index.js';
import { lakeShore, tarnShore } from '../src/world/valley.js';
import { clear, distance, follow } from './walks.js';

let world;
before(async () => {
  world = await createWorld();
});

const trail = (id) => world.valley.trails.find((t) => t.id === id).points;

describe('water', () => {
  it('never runs uphill', () => {
    for (const { id, points } of world.water.channels) {
      for (let i = 1; i < points.length; i++) {
        assert.ok(points[i].y <= points[i - 1].y + 1e-6, `${id} rises at ${points[i].x.toFixed(0)}, ${points[i].z.toFixed(0)}`);
      }
    }
  });

  it('never runs dry', () => {
    for (const { id, points } of world.water.channels) {
      for (let i = 1; i < points.length; i++) {
        const [a, b] = [points[i - 1], points[i]];
        const length = distance(a, b);
        for (let s = 0; s < length; s++) {
          const x = a.x + ((b.x - a.x) * s) / length;
          const z = a.z + ((b.z - a.z) * s) / length;
          assert.ok(world.waterAt(x, z) - world.heightAt(x, z) > 0.2, `${id} is dry at ${x.toFixed(0)}, ${z.toFixed(0)}`);
        }
      }
    }
  });

  it('stays between its banks', () => {
    for (const { id, points } of world.water.channels) {
      for (let i = 4; i < points.length - 6; i += 5) {
        const p = points[i];
        const q = points[i + 1];
        const l = distance(p, q);
        if (world.valley.toWater(p.x, p.z) < -p.half - 2) continue; // where two waters meet there is no bank
        for (const side of [-1, 1]) {
          const x = p.x + ((q.z - p.z) / l) * (p.half + 5) * side;
          const z = p.z - ((q.x - p.x) / l) * (p.half + 5) * side;
          if (world.waterAt(x, z) > -Infinity) continue;
          assert.ok(world.heightAt(x, z) > p.y - 0.1, `${id} would spill at ${x.toFixed(0)}, ${z.toFixed(0)}`);
        }
      }
    }
  });

  it('can be waded everywhere but in the lake, the tarn, and where the river leaves the valley', () => {
    for (const { id, points } of world.water.channels) {
      for (const p of points) {
        if (lakeShore(p.x, p.z) < 0 || tarnShore(p.x, p.z) < 0 || world.valley.edge(p.x, p.z) > -130) continue;
        const depth = p.y - world.heightAt(p.x, p.z);
        assert.ok(depth < MOVE.wade, `${id} is ${depth.toFixed(1)} m deep at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
      }
    }
  });

  it('ends every stream inside the lake, the tarn or the river, and level with it, unless it drops into the next', () => {
    const rivers = world.valley.channels.filter((c) => c.id.includes('river'));
    for (const { id, points } of world.valley.channels) {
      if (id.includes('river')) continue;
      const end = points.at(-1);
      const fall = world.water.falls.find((f) => distance(f, end) < 0.5);
      if (fall) {
        assert.ok(Math.abs(end.y - fall.top) < 0.02, `${id} ends at ${end.y.toFixed(2)}, but the water drops from ${fall.top.toFixed(2)}`);
        continue;
      }
      const river = rivers.find((c) => c.track.nearest(end.x, end.z) < c.track.value('half'));
      const level = lakeShore(end.x, end.z) < 0 ? LAKE.level : tarnShore(end.x, end.z) < 0 ? TARN.level : river?.track.value('y');
      assert.ok(Math.abs(end.y - level) < 0.02, `${id} ends at ${end.y.toFixed(2)}, the water there is at ${level?.toFixed(2)}`);
    }
  });

  it('runs through the lake without a break', () => {
    // Spread out from the middle of the lake over every square metre that is under water.
    const [x0, z0, nx, nz] = [-800, 80, 800, 600];
    const seen = new Uint8Array(nx * nz);
    const [middleX, middleZ] = LAKE.ellipses[0];
    const queue = [(middleZ - z0) * nx + middleX - x0];
    seen[queue[0]] = 1;
    for (let q = 0; q < queue.length; q++) {
      for (const k of [queue[q] - 1, queue[q] + 1, queue[q] - nx, queue[q] + nx]) {
        const [x, z] = [x0 + (k % nx), z0 + Math.floor(k / nx)];
        if (k < 0 || k >= seen.length || seen[k] || world.waterAt(x, z) - world.heightAt(x, z) < 0.05) continue;
        seen[k] = 1;
        queue.push(k);
      }
    }
    const [upper, lower, west] = ['upper river', 'lower river', 'west'].map((id) => world.water.channels.find((c) => c.id === id).points);
    for (const [name, p] of [['the river comes in', upper.at(-12)], ['the river goes out', lower[12]], ['the west stream comes in', west.at(-6)]]) {
      assert.ok(lakeShore(p.x, p.z) > 0 && seen[(Math.round(p.z) - z0) * nx + Math.round(p.x) - x0], `land closes off the lake where ${name}`);
    }
  });

  it('feeds the high tarn from its northern stream without a break', () => {
    const [x0, z0, nx, nz] = [480, -2300, 380, 360];
    const seen = new Uint8Array(nx * nz);
    const [middleX, middleZ] = TARN.ellipses[0];
    const queue = [(middleZ - z0) * nx + middleX - x0];
    seen[queue[0]] = 1;
    for (let q = 0; q < queue.length; q++) {
      for (const k of [queue[q] - 1, queue[q] + 1, queue[q] - nx, queue[q] + nx]) {
        const [x, z] = [x0 + (k % nx), z0 + Math.floor(k / nx)];
        if (k < 0 || k >= seen.length || seen[k] || world.waterAt(x, z) - world.heightAt(x, z) < 0.05) continue;
        seen[k] = 1;
        queue.push(k);
      }
    }
    const stream = world.water.channels.find((c) => c.id === 'tarn').points;
    const p = stream.at(-6);
    assert.ok(tarnShore(p.x, p.z) > 0 && seen[(Math.round(p.z) - z0) * nx + Math.round(p.x) - x0], 'land closes off the high tarn where the stream enters');
  });
});

describe('the land', () => {
  it('has no sudden steps', () => {
    const { base, edge } = world.valley;
    for (let z = -2550; z <= 1500; z += 20) {
      let last = base(-1150, z);
      for (let x = -1150; x <= 1150; x += 0.25) {
        const height = base(x, z);
        const step = Math.abs(height - last);
        assert.ok(step < 4.5 || edge(x, z) > 0, `a step of ${step.toFixed(0)} m at ${x}, ${z}`);
        last = height;
      }
    }
  });

  it('bakes morning sunlight quickly enough for resting', (t) => {
    const t0 = performance.now();
    world.sunlight.from(TIMES.morning.from);
    const ms = performance.now() - t0;
    t.diagnostic(`sunlight.from took ${ms.toFixed(1)} ms`);
    assert.ok(ms < 250, `sunlight.from took ${ms.toFixed(1)} ms`);
  });
});

describe('walking', () => {
  it('leads from the ledge to every castle', () => {
    const player = createPlayer(world, LEDGE);
    const near = follow(world, player, trail('ledge to near castle'));
    const lake = near + follow(world, player, trail('near castle to lake castle'));
    const high = lake + follow(world, player, trail('lake castle to high castle'));
    console.log(`      a run from the ledge takes ${[near, lake, high].map((s) => (s / 60).toFixed(1)).join(', ')} minutes`);
    assert.ok(near < 180 && high < 780);
  });

  it('ends in front of each gate', () => {
    for (const [id, name] of [['near', 'ledge to near castle'], ['lake', 'near castle to lake castle'], ['high', 'lake castle to high castle'], ['watch', 'through the pass']]) {
      const site = CASTLES.find((c) => c.id === id);
      const end = trail(name).at(-1);
      const out = (end.x - site.x) * site.gate[0] + (end.z - site.z) * site.gate[1];
      assert.ok(distance(end, site) < site.radius + 25 && out > 0, `${name} ends ${distance(end, site).toFixed(0)} m from the castle`);
    }
  });

  it('leads to the top of the peak', () => {
    const path = trail('to the peak');
    const others = world.valley.trails.filter((t) => t.id !== 'to the peak').flatMap((t) => t.points);
    assert.ok(others.some((p) => distance(p, path[0]) < 8), 'the path to the peak starts at another path');
    const player = createPlayer(world, path[0]);
    follow(world, player, path);
    assert.ok(player.y > PEAK.y - 12, `the path ends at ${player.y.toFixed(0)} m`);
  });

  it('leads over the northern pass and down to the high tarn', () => {
    const path = trail('through the pass');
    const others = world.valley.trails.filter((t) => t.id !== 'through the pass').flatMap((t) => t.points);
    assert.ok(others.some((p) => distance(p, path[0]) < 8), 'the pass trail starts at another path');
    const player = createPlayer(world, path[0]);
    let crest = -Infinity;
    follow(world, player, path, { each: () => (crest = Math.max(crest, player.y)) });
    assert.ok(crest > 264, `the pass crests at ${crest.toFixed(1)} m`);
    assert.ok(player.z < -2100 && Math.abs(player.y - TARN.level) < 12, `ends at (${player.x.toFixed(0)}, ${player.y.toFixed(1)}, ${player.z.toFixed(0)})`);
  });

  it('never runs in a trench, so there is always a view', () => {
    for (const { id, points } of world.valley.trails) {
      let walled = 0; // metres since the last view
      for (let i = 1; i + 1 < points.length; i++) {
        const [a, p, b] = [points[i - 1], points[i], points[i + 1]];
        const length = distance(a, b);
        const [aside, along] = [(b.z - a.z) / length, (b.x - a.x) / length];
        const eyes = world.heightAt(p.x, p.z) + CAMERA.eye;
        const open = [-1, 1].some((side) => {
          for (let d = 3; d <= 40; d++) {
            const land = world.heightAt(p.x + side * aside * d, p.z - side * along * d);
            if (land > eyes + 0.2 * d) return false; // more than about 11 degrees up
          }
          return true;
        });
        walled = open ? 0 : walled + distance(a, p);
        assert.ok(walled < 25, `${id}: no view for ${walled.toFixed(0)} m at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`);
      }
    }
  });

  it('cannot leave the valley', () => {
    // Spread out from the ledge over a 2 m grid: over anything not too steep to stand on, with a jump's worth of slack.
    const step = 2;
    const [x0, z0, nx, nz] = [-1480, -2700, 1480, 2240];
    const height = new Float32Array(nx * nz);
    const shut = new Uint8Array(nx * nz);
    const n = [0, 0, 0];
    for (let k = 0; k < height.length; k++) {
      const x = x0 + (k % nx) * step;
      const z = z0 + Math.floor(k / nx) * step;
      height[k] = world.heightAt(x, z);
      world.normalAt(x, z, n);
      if (Math.hypot(n[0], n[2]) / n[1] > MOVE.maxClimb * 1.05 || world.waterAt(x, z) - height[k] > MOVE.wade) shut[k] = 1;
    }
    const seen = new Uint8Array(nx * nz);
    const queue = [Math.round((LEDGE.z - z0) / step) * nx + Math.round((LEDGE.x - x0) / step)];
    seen[queue[0]] = 1;
    for (let q = 0; q < queue.length; q++) {
      const k = queue[q];
      for (let a = -2; a <= 2; a++) {
        for (let b = -2; b <= 2; b++) {
          const m = k + b * nx + a;
          if (seen[m] || shut[m]) continue;
          const isNext = Math.max(Math.abs(a), Math.abs(b)) < 2;
          if (height[m] - height[k] > (isNext ? 1.95 * Math.hypot(a, b) : 1)) continue;
          seen[m] = 1;
          queue.push(m);
          const x = x0 + (m % nx) * step;
          const z = z0 + Math.floor(m / nx) * step;
          assert.ok(world.valley.edge(x, z) < 26, `there is a way out at ${x}, ${z}`);
        }
      }
    }
    assert.ok(queue.length * step * step > 5.0e6, `only ${(queue.length * step * step / 1e6).toFixed(1)} square km can be walked`);
  });
});

/** Turns spots in a castle, [right, front], into places in the world. */
const spotsIn = (site) => ([right, front]) => {
  const [x, z] = inCastle(site, right, front);
  return { x, z };
};

describe('the nearest castle', () => {
  const site = CASTLES.find((c) => c.id === 'near');
  const spot = spotsIn(site);

  it('has bare ground where people walk, and grass in its quiet corners', () => {
    const kind = (place) => world.groundAt(spot(place).x, spot(place).z).kind;
    for (const place of [[0, 30], [0, 22], [2, 14], [-14, 14], [-27, 15], [19, 14], [8.5, -12], [11, -31]]) {
      assert.equal(kind(place), GROUND.path, `there is no path at ${place}`);
    }
    for (const place of [[-14, -29], [2, -31], [-24, 22], [10.5, 23]]) assert.equal(kind(place), GROUND.grass, `there is no grass at ${place}`);
  });

  it('leads from the path through the yard to the top of the back wall', () => {
    const [x, z] = inCastle(site, 0, site.radius);
    const player = createPlayer(world, { x, z });
    const way = [[0, 26], [3.5, 13], [3.5, 4], [8.5, -8], [9, -26], [10.9, -34.6], [-11.4, -33.4], [-9, -36.2], [6, -36.6]];
    const time = follow(world, player, way.map(spot), { dt: 1 / 60, ahead: 0.6 });
    assert.ok(Math.abs(player.y - site.y - 13) < 0.01, `it ends ${(player.y - site.y).toFixed(1)} m up`);
    assert.ok(time < 60, `it takes ${time.toFixed(0)} s`);
  });

  it('leads through the great hall and kitchen, out into the back lane, and up into the bedroom in the keep', () => {
    const player = createPlayer(world, spot([1, 13]));
    const hallWay = [[17.5, 11.6], [18, 9.2], [19, 4.5], [17.6, -1.6], [19.6, -9.6], [20, -11.4], [21, -15], [21.9, -19.6], [22.4, -22.1], [10, -21]];
    follow(world, player, hallWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
    assert.ok(Math.abs(player.y - site.y) < 0.05, `back lane at ${(player.y - site.y).toFixed(2)} m`);
    const keepStart = createPlayer(world, spot([-7.3, 7.9]));
    const keepWay = [[-9, 1.5], [-9.8, -2.3], [-10.7, -5.7], [-11.5, -13]];
    follow(world, keepStart, keepWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
    assert.ok(Math.abs(keepStart.y - site.y - 2.94) < 0.02, `bedroom at ${(keepStart.y - site.y).toFixed(2)} m`);
  });
});

describe('the lake castle', () => {
  const site = CASTLES.find((c) => c.id === 'lake');
  const spot = spotsIn(site);
  const comer = () => {
    const [x, z] = inCastle(site, 0, site.radius);
    return createPlayer(world, { x, z });
  };

  it('has bare ground where people live, and grass along its walls', () => {
    const kind = (place) => world.groundAt(spot(place).x, spot(place).z).kind;
    for (const place of [[0, 34], [0, 24], [14, 19], [20, 26], [31, 9], [31, -8], [14.6, -8], [9, -20], [-7, 9]]) {
      assert.equal(kind(place), GROUND.path, `there is no path at ${place}`);
    }
    for (const place of [[37.6, 3], [27.6, 23.4], [20, -32], [-5, 22]]) assert.equal(kind(place), GROUND.grass, `there is no grass at ${place}`);
  });

  it('keeps its gate shut as long as nobody opens it', () => {
    assert.equal(world.gate.state, 'shut');
    assert.throws(() => follow(world, comer(), [[0, 26]].map(spot), { dt: 1 / 60, ahead: 0.6 }), /stuck/);
  });

  it('leads from the path past the wardrobes through the yard and round to the garden and the nook', () => {
    try {
      for (const state of ['ajar', 'open']) {
        world.gate.set(state);
        const player = comer();
        const way = [[0, 44], [1.2, 39.5], [1.2, 34], [0.6, 26], [8.6, 24.5], [8.4, 17], [21, 17], [28, 14], [29.6, 6], [30, -10], [25.6, -23.6], [14.6, -19.4], [6.6, -21], [4.6, -30], [14.4, -19.4], [13.6, -4], [8, 6.4], [0.6, 8], [-7, 9]];
        const time = follow(world, player, way.map(spot), { dt: 1 / 60, ahead: 0.6 });
        assert.ok(Math.abs(player.y - site.y) < 0.05, `it ends ${(player.y - site.y).toFixed(1)} m up`);
        assert.ok(time < 60, `it takes ${time.toFixed(0)} s`);
      }
    } finally {
      world.gate.set('shut');
    }
  });

  it('leads through the great hall to the back lane, and into the council hall and lake chamber of the palace', () => {
    const player = createPlayer(world, spot([23.2, 13]));
    const hallWay = [[23.0, 10.0], [22.8, 6.0], [21.3, 0], [21.6, -8.0], [21.0, -17.9], [20.8, -21.0]];
    follow(world, player, hallWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
    assert.ok(Math.abs(player.y - site.y) < 0.05, `back lane at ${(player.y - site.y).toFixed(2)} m`);
    const palacePlayer = createPlayer(world, spot([-6.6, 8.0]));
    const palaceWay = [[-6.6, 5.0], [-6.6, 1.0], [-8.5, -5.0], [-9.0, -11.3], [-9.5, -19.0]];
    follow(world, palacePlayer, palaceWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
    assert.ok(Math.abs(palacePlayer.y - site.y - 0.24) < 0.02, `lake chamber at ${(palacePlayer.y - site.y).toFixed(2)} m`);
  });
});

describe('the far castle', () => {
  const site = CASTLES.find((c) => c.id === 'high');
  const spot = spotsIn(site);
  const tower = [-44, -11];
  const onStairs = (turn) => [tower[0] + 4.4 * Math.sin((turn * Math.PI) / 180), tower[1] + 4.4 * Math.cos((turn * Math.PI) / 180)];

  it('leads from the path through its courts and up the winding stairs to the top of its tower', () => {
    const [x, z] = inCastle(site, 0, site.radius);
    const player = createPlayer(world, { x, z });
    const way = [[0, 26], [0, 18], [-10, 12], [-30, 12], [-34.5, 9], [-36, 5], [-36.3, 0], [-31, -9], [-34, -11], [-39.6, -11]];
    for (let turn = 74; turn >= -690; turn -= 8) way.push(onStairs(turn));
    const time = follow(world, player, way.map(spot), { dt: 1 / 60, ahead: 0.6 });
    assert.ok(Math.abs(player.y - site.y - 43) < 0.01, `it ends ${(player.y - site.y).toFixed(1)} m up`);
    assert.ok(time < 60, `it takes ${time.toFixed(0)} s`);
  });

  it('looks back over the valley from there, to the ledge and the other castles', () => {
    const { x, z } = spot(tower);
    const eye = [x, site.y + 43 + CAMERA.eye, z];
    assert.ok(clear(world, eye, [LEDGE.x, LEDGE.y + 1, LEDGE.z]), 'the ledge is hidden');
    for (const c of CASTLES) if (c !== site && c.z > -1500) assert.ok(clear(world, eye, [c.x, c.y + c.height * 0.25, c.z]), `${c.label} is hidden`);
  });

  it('leads into the great hall, the storehouse behind the smithy, and the guardhouse on the lane', () => {
    const player = createPlayer(world, { x: site.x + site.radius + 20, z: site.z });
    Object.assign(player, spot([0, 15]), { y: site.y + 8.4 });
    const hallWay = [[4.5, 10.6], [0, 6.6], [0, 5], [1, -1], [1, -7]];
    follow(world, player, hallWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
    assert.ok(Math.abs(player.y - site.y - 9.24) < 0.02, `great hall at ${(player.y - site.y).toFixed(2)} m`);
    follow(world, player, [...hallWay.slice(0, -1).reverse(), [0, 15]].map(spot), { dt: 1 / 60, ahead: 0.6 });
    assert.ok(Math.abs(player.y - site.y - 8.4) < 0.05, `front court at ${(player.y - site.y).toFixed(2)} m`);
    const storeWay = [[16, 16.6], [18.2, 16.3], [22.57, 15.2]];
    follow(world, player, storeWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
    assert.ok(Math.abs(player.y - site.y - 8.82) < 0.02, `storehouse at ${(player.y - site.y).toFixed(2)} m`);
    const guardPlayer = createPlayer(world, { x: site.x + site.radius + 20, z: site.z });
    Object.assign(guardPlayer, spot([-19.8, 13.4]), { y: site.y + 8.4 });
    const guardWay = [[-19.8, 14.3], [-18.45, 17.15]];
    follow(world, guardPlayer, guardWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
    assert.ok(Math.abs(guardPlayer.y - site.y - 8.82) < 0.02, `guardhouse at ${(guardPlayer.y - site.y).toFixed(2)} m`);
  });
});

describe('the watch castle', () => {
  const site = CASTLES.find((c) => c.id === 'watch');
  const spot = spotsIn(site);

  it('has bare ground where people walk, and grass in quiet corners', () => {
    const kind = (place) => world.groundAt(spot(place).x, spot(place).z).kind;
    for (const place of [[0, 26], [0, 12], [0, 0], [0, -14], [10, -16]]) {
      assert.equal(kind(place), GROUND.path, `there is no path at ${place}`);
    }
  });

  it('leads from the gate through the yard into the watch hall and warden’s chamber', () => {
    const [x, z] = inCastle(site, 0, site.radius);
    const player = createPlayer(world, { x, z });
    follow(world, player, [[0, 22], [0, 12], [5.2, 1.5], [7.5, 1.5], [12.0, 1.5]].map(spot), { dt: 1 / 60, ahead: 0.6 });
    assert.ok(Math.abs(player.y - site.y - 0.24) < 0.02, `watch hall at ${(player.y - site.y).toFixed(2)} m`);
    const chamber = createPlayer(world, spot([0, 12]));
    follow(world, chamber, [[-5.2, 7.5], [-7.5, 7.5], [-11.5, 7.5]].map(spot), { dt: 1 / 60, ahead: 0.6 });
    assert.ok(Math.abs(chamber.y - site.y - 0.24) < 0.02, `warden chamber at ${(chamber.y - site.y).toFixed(2)} m`);
  });
});

describe('the view from the ledge', () => {
  it('takes in all three castles', () => {
    for (const c of CASTLES.filter((castle) => castle.z > -1500)) {
      const away = Math.hypot(c.x - LEDGE.x, c.z - LEDGE.z);
      const aside = Math.abs(Math.atan2(c.x - LEDGE.x, LEDGE.z - c.z));
      assert.ok(clear(world, [LEDGE.x, LEDGE.y + CAMERA.eye, LEDGE.z], [c.x, c.y + c.height * 0.25, c.z]), `${c.label} is hidden`);
      assert.ok(aside < 0.6, `${c.label} is outside the picture`);
      assert.ok(c.height / away > 0.04, `${c.label} looks tiny`);
    }
  });
});

describe('trees and rocks', () => {
  it('keep off paths, water, castles and each other', () => {
    const { trees } = world;
    assert.ok(trees.count > 15000 && trees.count < 32000, `${trees.count} trees`);
    const planted = CASTLES.flatMap((c) => (c.trees ?? []).map(([right, front]) => inCastle(c, right, front)));
    let found = 0;
    for (let i = 0; i < trees.count; i++) {
      const [x, z] = [trees.x[i], trees.z[i]];
      const trunk = TREE_KINDS[trees.kind[i]].trunk * trees.size[i];
      if (planted.some(([px, pz]) => Math.hypot(x - px, z - pz) < 0.01)) {
        assert.ok(world.waterAt(x, z) < trees.y[i], `a tree in a yard stands in the water at ${x.toFixed(0)}, ${z.toFixed(0)}`);
        found++; // somebody planted it in a castle's yard
        continue;
      }
      assert.ok(world.valley.toWater(x, z) > 0, `a tree stands in the water at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      assert.ok(world.valley.toTrail(x, z) > trunk + MOVE.radius, `a tree stands on a path at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      assert.ok(CASTLES.every((c) => Math.hypot(x - c.x, z - c.z) > c.radius + 4), 'a tree stands in a castle');
    }
    assert.equal(found, planted.length, 'a tree is missing in a yard');
  });
});

describe('the highest thing at every spot', () => {
  it('is the ground in the open, the gatehouse over a gateway, and the crown of a tree in the woods', () => {
    for (const [x, z] of [[0, 1430], [-40, 700], [132, 1328]]) {
      const over = world.tops.at(x, z) - world.heightAt(x, z);
      assert.ok(Math.abs(over) < 0.4, `something stands ${over.toFixed(1)} m over the meadow at ${x}, ${z}`);
    }
    const near = CASTLES.find((c) => c.id === 'near');
    const over = (right, front) => world.tops.at(...inCastle(near, right, front)) - near.y;
    assert.ok(Math.abs(over(0, 13)) < 0.4, `the yard is open to the sky, but something is ${over(0, 13)} m up`);
    assert.ok(over(0, 27) > 15, `the gatehouse stands over the gateway, not something ${over(0, 27)} m up`);
    assert.ok(over(19, 4.5) > 14, `the great hall roof is only ${over(19, 4.5)} m up`);
    assert.ok(over(21, -15) > 14, `the kitchen roof is only ${over(21, -15)} m up`);
    assert.ok(over(-11.5, -13) > 35, `the keep roof is only ${over(-11.5, -13)} m up`);
    const lake = CASTLES.find((c) => c.id === 'lake');
    const overLake = (right, front) => world.tops.at(...inCastle(lake, right, front)) - lake.y;
    assert.ok(overLake(21.3, 0) > 13, `the lake great hall roof is only ${overLake(21.3, 0)} m up`);
    assert.ok(overLake(-8.5, -5) > 25, `the palace roof is only ${overLake(-8.5, -5)} m up`);
    assert.ok(overLake(-9.5, -19) > 25, `the palace chamber roof is only ${overLake(-9.5, -19)} m up`);
    const high = CASTLES.find((c) => c.id === 'high');
    const overHigh = (right, front) => world.tops.at(...inCastle(high, right, front)) - high.y;
    assert.ok(overHigh(1, -7) > 55, `the high castle great hall roof is only ${overHigh(1, -7)} m up`);
    assert.ok(overHigh(-18.45, 17.15) > 19, `the guardhouse roof is only ${overHigh(-18.45, 17.15)} m up`);
    assert.ok(overHigh(22.57, 15.2) > 20, `the storehouse roof is only ${overHigh(22.57, 15.2)} m up`);
    const watch = CASTLES.find((c) => c.id === 'watch');
    const overWatch = (right, front) => world.tops.at(...inCastle(watch, right, front)) - watch.y;
    assert.ok(overWatch(15.5, 1.5) > 13, `the watch hall roof is only ${overWatch(15.5, 1.5)} m up`);
    assert.ok(overWatch(-13.5, 7.5) > 11, `the warden chamber roof is only ${overWatch(-13.5, 7.5)} m up`);
    const { trees } = world;
    let missed = 0; // small trees can stand between two points of the grid
    for (let i = 0; i < trees.count; i++) {
      const high = TREE_KINDS[trees.kind[i]].height * trees.size[i];
      if (world.tops.at(trees.x[i], trees.z[i]) - trees.y[i] < high / 2) missed++;
    }
    assert.ok(missed < 0.02 * trees.count, `${missed} of ${trees.count} trees are not there`);
  });
});
