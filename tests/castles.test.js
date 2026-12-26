// Checks on the three castles: sound shapes, walls without holes, and gates. Shut gates can be reached but not passed;
// an open one is the only way in and out.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCastle } from '../src/castles/build.js';
import { CAMERA, MOVE } from '../src/config.js';
import { CASTLES, inCastle, LEDGE } from '../src/layout.js';
import { createPlayer, stepPlayer } from '../src/player.js';
import { indexColliders } from '../src/world/index.js';

const STEP_UP = 0.45; // as in src/player.js
const JUMP = MOVE.jump ** 2 / (2 * MOVE.gravity) + STEP_UP; // highest thing anyone gets onto from level ground

/**
 * Look along a ray. Tells how far away the first triangle is that faces this way, and the first that shows its back.
 * p and n hold the positions and normals of all triangles.
 */
function look(p, n, [ox, oy, oz], [dx, dy, dz]) {
  let front = Infinity;
  let back = Infinity;
  for (let i = 0; i < p.length; i += 9) {
    // Where the ray meets the plane of triangle a, b, c is a + u * ab + v * ac.
    const abx = p[i + 3] - p[i], aby = p[i + 4] - p[i + 1], abz = p[i + 5] - p[i + 2];
    const acx = p[i + 6] - p[i], acy = p[i + 7] - p[i + 1], acz = p[i + 8] - p[i + 2];
    const sx = ox - p[i], sy = oy - p[i + 1], sz = oz - p[i + 2];
    const hx = dy * acz - dz * acy, hy = dz * acx - dx * acz, hz = dx * acy - dy * acx;
    const size = abx * hx + aby * hy + abz * hz;
    const u = (sx * hx + sy * hy + sz * hz) / size;
    if (!(u >= 0 && u <= 1)) continue;
    const qx = sy * abz - sz * aby, qy = sz * abx - sx * abz, qz = sx * aby - sy * abx;
    const v = (dx * qx + dy * qy + dz * qz) / size;
    if (v < 0 || u + v > 1) continue;
    const distance = (acx * qx + acy * qy + acz * qz) / size;
    if (distance < 0) continue;
    if (n[i] * dx + n[i + 1] * dy + n[i + 2] * dz < 0) front = Math.min(front, distance);
    else back = Math.min(back, distance);
  }
  return { front, back };
}

/** Is the first thing in sight the back of a triangle? Nothing below `ground` can be seen. */
function seesBack(p, n, from, ray, ground) {
  const { front, back } = look(p, n, from, ray);
  return back < front - 0.05 && from[1] + ray[1] * back > ground;
}

/** Sorts triangles by the square they lie in. Returns a function that gives the positions and normals of all that come near a spot. */
function sortTriangles(p, n) {
  const size = 4;
  const squares = new Map();
  for (let i = 0; i < p.length; i += 9) {
    const [x0, x1, z0, z1] = [0, 2].flatMap((c) => {
      const values = [p[i + c], p[i + c + 3], p[i + c + 6]];
      return [Math.floor((Math.min(...values) - 0.5) / size), Math.floor((Math.max(...values) + 0.5) / size)];
    });
    for (let a = x0; a <= x1; a++) {
      for (let b = z0; b <= z1; b++) {
        const square = squares.get(a * 65536 + b) ?? [[], []];
        square[0].push(...p.subarray(i, i + 9));
        square[1].push(...n.subarray(i, i + 9));
        squares.set(a * 65536 + b, square);
      }
    }
  }
  return (x, z) => squares.get(Math.floor(x / size) * 65536 + Math.floor(z / size)) ?? [[], []];
}

/** Distance from (x, z) to a collider seen from above; negative inside. */
function gap(c, x, z) {
  const [dx, dz] = [x - c.x, z - c.z];
  if (c.kind === 'cyl') return Math.hypot(dx, dz) - c.r;
  const a = Math.abs(dx * c.cos + dz * c.sin) - c.hx;
  const b = Math.abs(dz * c.cos - dx * c.sin) - c.hz;
  return a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b);
}

/** Can a person stand at (x, z), coming from height `from` and able to rise by `climb`? Gives the new height, or null. */
function footing(colliders, ground, x, z, from, climb) {
  const touched = colliders.filter((c) => gap(c, x, z) < MOVE.radius);
  const floor = Math.max(ground, ...touched.map((c) => c.y1).filter((y) => y <= from + climb));
  const head = Math.max(floor, from) + MOVE.height; // what hangs higher than this is not in the way
  return touched.some((c) => c.y1 > from + climb && c.y0 < head) ? null : floor;
}

/**
 * Spread out from some spots [x, z, y] over everywhere a person can get by walking, jumping and falling: under a flight of
 * stairs as well as on it. Returns a function that tells the greatest height reached at a spot, or -Infinity, and calls
 * `visit(x, z, y)` along the way. People move by `step` metres at a time.
 */
function explore(site, colliders, starts, visit, step = 0.4) {
  const near = indexColliders(colliders);
  const half = Math.ceil((site.radius + 4) / step);
  const row = 2 * half + 1;
  const reached = new Map(); // the heights people get to in each cell
  const open = [];
  const reach = (i, j, y) => {
    const heights = reached.get(j * row + i) ?? [];
    if (heights.includes(y)) return;
    reached.set(j * row + i, [...heights, y]);
    visit(site.x + (i - half) * step, site.z + (j - half) * step, y);
    open.push([i, j, y]);
  };
  const cell = (x, z) => [Math.round((x - site.x) / step) + half, Math.round((z - site.z) / step) + half];
  for (const [x, z, y] of starts) reach(...cell(x, z), y);
  while (open.length) {
    const [i, j, from] = open.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [k, l] = [i + di, j + dj];
      if (k < 0 || l < 0 || k >= row || l >= row) continue;
      const [x, z] = [site.x + (k - half) * step, site.z + (l - half) * step];
      const y = footing(near(x, z), site.y, x, z, from, JUMP);
      if (y !== null) reach(k, l, y);
    }
  }
  return (x, z) => {
    const [i, j] = cell(x, z);
    return Math.max(...(reached.get(j * row + i) ?? [-Infinity]));
  };
}

/** A flat field with nothing on it but this castle. */
const field = (site, colliders) => ({ heightAt: () => site.y, waterAt: () => -Infinity, inside: () => true, collidersNear: indexColliders(colliders) });

/** Something to shut an open gate with, for a test. */
function barrier(site) {
  const [x, z] = inCastle(site, 0, 29);
  const l = Math.hypot(...site.gate);
  return { kind: 'box', x, z, hx: 5, hz: 1, cos: site.gate[1] / l, sin: -site.gate[0] / l, y0: site.y - 5, y1: site.y + 30 };
}

/** A spot `r` metres from [x, z], `turn` degrees from the front towards the right. */
const around = ([x, z], r, turn) => [x + r * Math.sin((turn * Math.PI) / 180), z + r * Math.cos((turn * Math.PI) / 180)];

/**
 * What people should find in the castles that are open. Spots are given in castle coordinates, and heights are counted from
 * the ground in front of the castle.
 *   places   [what it is, x, z, height], first of all the middle of the yard
 *   view     where people stand to look over the valley: goes along it from 0 to 1 and gives [spot, height, which way they
 *            look, in degrees from the front]
 *   tower    a tower to climb: its middle, the spot in front of its door, the heights of its foot and of its top, and which
 *            way its stairs wind: from how many degrees to how many
 *   most     how many triangles and colliders it may be made of
 */
const OPEN = {
  near: {
    places: [
      ['the middle of the yard', 1, 13, 0],
      ['the front of the stable', 19, 14, 0],
      ['the door of the keep', -9, 1.5, 2.94],
      ['the door of the chapel', -28, 15, 0],
      ['the lane beside the hall', 8, -12, 0],
      ['the garden behind the keep', -8, -28, 0],
      ['the walk on top of the wall', -6, -36, 13],
    ],
    view: (t) => [[-12 + 18 * t, -37.3], 13, 180],
    most: { triangles: 20000, colliders: 180 },
  },
  high: {
    places: [
      ['the front of the court', 0, 15, 8.4],
      ['the door of the great hall', 0, 5, 9.24],
      ['the lane behind the front tower', -29, 13, 8.4],
      ['the west court', -31, -6, 8.4],
      ['the far end of the west court', -31, -17, 8.4],
      ['the top of the tower, beside its flag', -46, -11, 43],
      ['the south edge of its top', -44, -4, 43],
    ],
    view: (t) => [around([-44, -11], 7.2, -120 + 110 * t), 43, -120 + 110 * t],
    tower: { middle: [-44, -11], door: [-33, -11], foot: 8.4, top: 43, from: 74, to: -690 },
    most: { triangles: 24000, colliders: 300 },
  },
};

for (const site of CASTLES) {
  describe(`${site.id} castle`, () => {
    const castle = buildCastle(site);
    const { positions, normals, colors, colliders, gate } = castle;
    const open = OPEN[site.id];
    const most = open?.most ?? { triangles: 14000, colliders: 90 };
    const [fx, fz] = site.gate.map((v) => v / Math.hypot(...site.gate)); // the way the gate faces
    const ahead = (p) => (p.x - site.x) * fx + (p.z - site.z) * fz; // how far in front of the middle something is

    it('has the planned size', () => {
      let [top, bottom, reach] = [-Infinity, Infinity, 0];
      for (let i = 0; i < positions.length; i += 3) {
        top = Math.max(top, positions[i + 1]);
        bottom = Math.min(bottom, positions[i + 1]);
        if (positions[i + 1] > site.y) reach = Math.max(reach, Math.hypot(positions[i] - site.x, positions[i + 2] - site.z));
      }
      assert.ok(Math.abs(top - site.y - site.height) < 1.5, `it is ${(top - site.y).toFixed(1)} m tall`);
      assert.ok(reach < site.radius * 0.89, `it reaches ${reach.toFixed(1)} m from its middle`);
      assert.ok(site.y - bottom > (site.id === 'high' ? 24.9 : 7.9), 'its foundations are too shallow');
    });

    it('is made of sound triangles', () => {
      assert.ok(positions.length / 9 <= most.triangles, `${positions.length / 9} triangles`);
      assert.equal(normals.length, positions.length);
      assert.equal(colors.length, positions.length);
      assert.ok(positions.every(Number.isFinite) && colors.every((v) => v >= 0 && v <= 1));
      for (let i = 0; i < positions.length; i += 9) {
        const [ax, ay, az, bx, by, bz, cx, cy, cz] = positions.subarray(i, i + 9);
        const [ux, uy, uz, vx, vy, vz] = [bx - ax, by - ay, bz - az, cx - ax, cy - ay, cz - az];
        const wound = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
        for (const k of [0, 3, 6]) {
          const [nx, ny, nz] = normals.subarray(i + k, i + k + 3);
          const along = wound[0] * nx + wound[1] * ny + wound[2] * nz;
          assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-4 && along > 0.999 * Math.hypot(...wound), `triangle ${i / 9} faces the wrong way`);
        }
      }
    });

    it('shows neither holes nor the inside of a wall', () => {
      let wrong = 0;
      for (let i = 0; i < 1500; i++) {
        // Look from all around, level to steeply down, at points spread over the castle.
        const [turn, tilt, side, far, up] = [2.4, 0.755, 0.57, 0.317, 0.139].map((step) => (i * step) % 1);
        const [a, b, c] = [turn * Math.PI * 2, tilt * 1.1, side * Math.PI * 2];
        const ray = [Math.cos(a) * Math.cos(b), -Math.sin(b), Math.sin(a) * Math.cos(b)];
        const spread = Math.sqrt(far) * site.radius * 0.8;
        const aim = [site.x + spread * Math.cos(c), site.y + 1 + up * site.height * 0.7, site.z + spread * Math.sin(c)];
        if (seesBack(positions, normals, aim.map((v, k) => v - ray[k] * 300), ray, site.y)) wrong++;
      }
      assert.ok(wrong <= 3, `${wrong} of 1500 looks end on the back of a wall`); // a look can slip in behind the edge of a corner stone
    });

    it('has its gate open or shut as the map says', () => assert.equal(Boolean(site.open), Boolean(open)));

    it(`cannot be entered${open ? ' except through its gate' : ''}, not even by jumping`, () => {
      assert.ok(colliders.length < most.colliders, `${colliders.length} colliders`);
      const edge = site.radius + 3;
      const outside = Array.from({ length: 16 }, (_, i) => (i / 8) * Math.PI).map((a) => [site.x + edge * Math.cos(a), site.z + edge * Math.sin(a), site.y]);
      explore(site, open ? [...colliders, barrier(site)] : colliders, outside, (x, z) => {
        assert.ok(Math.hypot(x - site.x, z - site.z) > 25, 'there is a way into the yard');
      });
    });

    it('stands behind a spot in front of its gate', () => {
      const aside = (gate.x - site.x) * fz - (gate.z - site.z) * fx;
      assert.ok(ahead(gate) > 25 && Math.abs(aside) < 0.01, 'the spot is not in front of the gate');
      assert.equal(footing(colliders, site.y, gate.x, gate.z, gate.y, 0), gate.y, 'something stands on the spot');
    });

    /** Run from the path straight at the gate, past the spot in front of it. Gives how far in front of the middle that ends. */
    function runAtGate(seconds) {
      const world = field(site, colliders);
      const player = createPlayer(world, { x: site.x + fx * (site.radius + 8), z: site.z + fz * (site.radius + 8), yaw: Math.atan2(fx, fz) });
      const input = { forward: 1, right: 0, sprint: false, walk: false, jump: false };
      let passed = Infinity;
      for (let t = 0; t < seconds; t += 1 / 60) {
        stepPlayer(player, input, 1 / 60, world);
        passed = Math.min(passed, Math.hypot(player.x - gate.x, player.y - gate.y, player.z - gate.z));
      }
      assert.ok(passed < 0.3, `the way passes the spot by ${passed.toFixed(1)} m`);
      return ahead(player);
    }

    if (!open) {
      it('lets people walk up to its gate, and no further', () => {
        const stop = ahead(gate) - runAtGate(15);
        assert.ok(Math.abs(stop - (6 - MOVE.radius)) < 0.05, `they stop ${stop.toFixed(2)} m behind the spot`);
      });
    } else {
      const inside = open.places.map(([what, x, z, y]) => [what, ...inCastle(site, x, z), site.y + y]);
      const [, ...start] = inside[0];

      it('lets people in through its gate', () => {
        const end = runAtGate(20); // it is up to 80 m to the middle, at 5 m/s, and there may be steps on the way
        assert.ok(end < 16, `they are stopped ${end.toFixed(1)} m in front of the middle`);
      });

      it('can be looked into through its gate', () => {
        for (const x of [-1.5, 0, 1.5]) {
          const eye = [gate.x, gate.y + CAMERA.eye, gate.z];
          const aim = inCastle(site, x, 14);
          const far = Math.hypot(aim[0] - eye[0], aim[1] - eye[2]);
          const { front, back } = look(positions, normals, eye, [(aim[0] - eye[0]) / far, 0, (aim[1] - eye[2]) / far]);
          assert.ok(Math.min(front, back) > far, `something is in the way after ${Math.min(front, back).toFixed(1)} m`);
        }
      });

      it('has a yard to explore, with walls that nobody gets over', () => {
        const edge = site.radius;
        const [lowest, highest] = [Math.min, Math.max].map((most) => most(...inside.map(([, , , y]) => y)));
        const height = explore(site, [...colliders, barrier(site)], [start], (x, z, y) => {
          assert.ok(Math.hypot(x - site.x, z - site.z) < edge, `there is a way out over the walls`);
          assert.ok(y > lowest - 0.02, `people fall through the floor at ${x.toFixed(1)}, ${z.toFixed(1)}`);
          assert.ok(y < highest + 0.02, `people get onto something ${(y - highest).toFixed(2)} m higher than the highest walk, and could jump over the wall from there`);
        }, 0.2);
        for (const [what, x, z, y] of inside) assert.ok(Math.abs(height(x, z) - y) < 0.02, `${what} is reached at ${(height(x, z) - site.y).toFixed(2)} m`);
      });

      it('gives a wide view over the valley from its highest walk', () => {
        let clear = 0;
        for (let i = 0; i < 400; i++) {
          // Look up to 50 degrees to either side, from the skyline down to 12 degrees below it.
          const [along, turn, tilt] = [0.6180339887, 0.755, 0.57].map((step) => (i * step) % 1);
          const [spot, y, towards] = open.view(along);
          const [x, z] = inCastle(site, ...spot);
          const [a, b] = [Math.atan2(fz, fx) - ((towards + (turn - 0.5) * 100) * Math.PI) / 180, -tilt * 0.21];
          const { front, back } = look(positions, normals, [x, site.y + y + CAMERA.eye, z], [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]);
          if (Math.min(front, back) > 30) clear++;
        }
        assert.ok(clear > 360, `the stone leaves only ${(clear / 4).toFixed(0)}% of the view open`);
      });

      it('shows neither holes nor the inside of a wall to people in it', () => {
        const spots = [];
        explore(site, colliders, [start], (x, z, y) => {
          if (Math.hypot(x - site.x, z - site.z) < site.radius * 0.85) spots.push([x, y + CAMERA.eye, z]);
        });
        const wrong = [];
        for (let i = 0; i < 2500; i++) {
          const [turn, tilt, spot] = [2.4, 0.755, 0.6180339887].map((step) => (i * step) % 1);
          const [a, b] = [turn * Math.PI * 2, (tilt - 0.35) * 1.5];
          const eye = spots[Math.floor(spot * spots.length)];
          if (seesBack(positions, normals, eye, [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)], site.y)) wrong.push(eye.map((v) => v.toFixed(1)).join(','));
        }
        assert.ok(wrong.length <= 3, `${wrong.length} of 2500 looks end on the back of a wall, from ${wrong.slice(0, 8).join(' and ')}`);
      });

      it('lets nobody walk through anything they see', () => {
        const [stones, solids] = [sortTriangles(positions, normals), indexColliders(colliders)];
        const step = 0.4;
        const wrong = new Set();
        explore(site, colliders, [start], (x, z, y) => {
          for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const [nx, nz] = [x + dx * step, z + dz * step];
            const next = footing(solids(nx, nz), site.y, nx, nz, y, STEP_UP);
            if (next === null) continue;
            for (const h of [0.6, 1.2, CAMERA.eye]) { // from the knees to the eyes
              const { front } = look(...stones(x, z), [x, Math.max(y, next) + h, z], [dx, 0, dz]);
              if (front < step) wrong.add(`${x.toFixed(0)}, ${(y + h).toFixed(0)}, ${z.toFixed(0)}`);
            }
          }
        });
        assert.equal(wrong.size, 0, `they do at ${[...wrong].slice(0, 6).join(' and at ')}`);
      });

      it('keeps people out of its fires', () => {
        explore(site, colliders, [start], (x, z, y) => {
          for (const fire of castle.fires) {
            const away = Math.hypot(x - fire.x, z - fire.z) - MOVE.radius;
            const level = y < fire.y + fire.size && y + MOVE.height > fire.y;
            assert.ok(!level || away > 0.45 * fire.size, `people get within ${away.toFixed(2)} m of the middle of a fire that is ${fire.size} m high`);
          }
        });
      });

      if (open.tower) {
        const { middle, door, foot, top, from, to } = open.tower;
        const world = field(site, colliders);
        const spot = (at) => {
          const [x, z] = inCastle(site, ...at);
          return { x, z };
        };

        /** Run from spot to spot without ever jumping. Gives how many seconds that takes. */
        function run(player, way) {
          const input = { forward: 1, right: 0, sprint: false, walk: false, jump: false };
          let time = 0;
          for (const { x, z } of way) {
            while (Math.hypot(x - player.x, z - player.z) > 0.5) {
              player.yaw = Math.atan2(player.x - x, player.z - z);
              stepPlayer(player, input, 1 / 60, world);
              time += 1 / 60;
              assert.ok(time < 60, `stuck ${(player.y - site.y).toFixed(1)} m up`);
            }
          }
          return time;
        }

        it('has a tower to climb on foot, and to come down again, on either side of its stairs', () => {
          for (const r of [3.3, 4.4, 5.5]) {
            const stairs = [];
            for (let turn = from; turn >= to; turn -= 8) stairs.push(spot(around(middle, r, turn)));
            const player = createPlayer(world, { x: site.x + site.radius + 20, z: site.z });
            Object.assign(player, spot(door), { y: site.y + foot });
            const time = run(player, [spot(around(middle, 4.4, 90)), ...stairs]);
            assert.ok(Math.abs(player.y - site.y - top) < 0.01, `${r} m from the middle people end ${(player.y - site.y).toFixed(1)} m up`);
            assert.ok(time < 30, `it takes ${time.toFixed(0)} s`);
            run(player, [...stairs.reverse(), spot(around(middle, 4.4, 90)), spot(door)]);
            assert.ok(Math.abs(player.y - site.y - foot) < 0.01, `they come down ${(player.y - site.y).toFixed(1)} m up`);
          }
        });

        it('has a rail that stops people who walk off its stairs towards the middle', () => {
          const player = createPlayer(world, { x: site.x + site.radius + 20, z: site.z });
          Object.assign(player, spot(door), { y: site.y + foot });
          run(player, [spot(around(middle, 4.4, 90))]);
          for (let turn = from; turn >= to + 20; turn -= 8) {
            run(player, [spot(around(middle, 4.4, turn))]);
            const other = { ...player, yaw: Math.atan2(player.x - spot(middle).x, player.z - spot(middle).z) };
            for (let t = 0; t < 1.5; t += 1 / 60) stepPlayer(other, { forward: 1, right: 0, sprint: false, walk: false, jump: false }, 1 / 60, world);
            assert.ok(other.y > player.y - 0.9, `${(player.y - site.y).toFixed(1)} m up they fall to ${(other.y - site.y).toFixed(1)} m`);
          }
        });

        it('shows the ledge and the other castles from the top of its tower', () => {
          const others = CASTLES.filter((c) => c !== site).map((c) => [c.label, c.x, c.y + c.height * 0.25, c.z]);
          for (const [what, x, y, z] of [['the ledge', LEDGE.x, LEDGE.y, LEDGE.z], ...others]) {
            const seen = Array.from({ length: 36 }, (_, i) => around(middle, 7.2, i * 10)).some((at) => {
              const [ex, ez] = inCastle(site, ...at);
              const ray = [x - ex, y - site.y - top - CAMERA.eye, z - ez];
              const far = Math.hypot(...ray);
              const { front, back } = look(positions, normals, [ex, site.y + top + CAMERA.eye, ez], ray.map((v) => v / far));
              return Math.min(front, back) > 100;
            });
            assert.ok(seen, `the castle's own stone hides ${what}`);
          }
        });

        it('lets out whoever falls down the middle of the tower', () => {
          const [mx, mz] = inCastle(site, ...middle);
          const height = explore(site, colliders, [[mx, mz, site.y + foot]], () => {});
          assert.ok(height(...inCastle(site, ...door)) > -Infinity, 'there is no way from there to its door');
        });
      }
    }

    it('flies its flags on poles above the walls', () => {
      assert.ok(castle.flags.length > 0);
      for (const { x, y, z, length, width, color } of castle.flags) {
        assert.ok([x, y, z, ...color].every(Number.isFinite) && length > width && width > 0);
        assert.ok(y > site.y + 10 && y < site.y + site.height + 10);
      }
    });

    it('comes out the same every time', () => {
      assert.deepEqual(buildCastle(site), castle);
    });
  });
}
