// Checks on the three castles: sound shapes, walls without holes, and gates. Shut gates can be reached but not passed;
// an open one is the only way in and out.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCastle } from '../src/castles/build.js';
import { CAMERA, MOVE } from '../src/config.js';
import { CASTLES, inCastle } from '../src/layout.js';
import { createPlayer, stepPlayer } from '../src/player.js';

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
  const touched = colliders.filter((c) => c.y0 < from + climb + MOVE.height && gap(c, x, z) < MOVE.radius);
  if (touched.some((c) => c.y1 > from + climb)) return null;
  return Math.max(ground, ...touched.map((c) => c.y1));
}

/**
 * Spread out from some spots over everywhere a person can get by walking, jumping and falling. Returns a function that
 * tells the greatest height reached at a spot, or -Infinity, and calls `visit(x, z, y)` along the way.
 */
function explore(site, colliders, starts, visit) {
  const step = 0.4;
  const half = Math.ceil((site.radius + 4) / step);
  const row = 2 * half + 1;
  const best = new Float64Array(row * row).fill(-Infinity);
  const open = [];
  const reach = (i, j, y) => {
    if (y <= best[j * row + i]) return;
    best[j * row + i] = y;
    visit(site.x + (i - half) * step, site.z + (j - half) * step, y);
    open.push([i, j]);
  };
  const cell = (x, z) => [Math.round((x - site.x) / step) + half, Math.round((z - site.z) / step) + half];
  for (const [x, z] of starts) reach(...cell(x, z), site.y);
  while (open.length) {
    const [i, j] = open.pop();
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [k, l] = [i + di, j + dj];
      if (k < 0 || l < 0 || k >= row || l >= row) continue;
      const y = footing(colliders, site.y, site.x + (k - half) * step, site.z + (l - half) * step, best[j * row + i], JUMP);
      if (y !== null) reach(k, l, y);
    }
  }
  return (x, z) => {
    const [i, j] = cell(x, z);
    return best[j * row + i];
  };
}

/** A flat field with nothing on it but this castle. */
const field = (site, colliders) => ({ heightAt: () => site.y, waterAt: () => -Infinity, inside: () => true, collidersNear: () => colliders });

/** Something to shut an open gate with, for a test. */
function barrier(site) {
  const [x, z] = inCastle(site, 0, 29);
  const l = Math.hypot(...site.gate);
  return { kind: 'box', x, z, hx: 5, hz: 1, cos: site.gate[1] / l, sin: -site.gate[0] / l, y0: site.y - 5, y1: site.y + 30 };
}

/** Where people should be able to get to inside an open castle: [what it is, x, z, height], x and z in castle coordinates. */
const INSIDE = {
  near: [
    ['the middle of the yard', 1, 13, 0],
    ['the front of the stable', 19, 14, 0],
    ['the door of the keep', -9, 1.5, 2.94],
    ['the door of the chapel', -28, 15, 0],
    ['the lane beside the hall', 8, -12, 0],
    ['the garden behind the keep', -8, -28, 0],
    ['the walk on top of the wall', -6, -36, 13],
  ],
};

for (const site of CASTLES) {
  describe(`${site.id} castle`, () => {
    const castle = buildCastle(site);
    const { positions, normals, colors, colliders, gate } = castle;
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
      assert.ok(positions.length / 9 <= (site.open ? 20000 : 14000), `${positions.length / 9} triangles`);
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

    it(`cannot be entered${site.open ? ' except through its gate' : ''}, not even by jumping`, () => {
      assert.ok(colliders.length < (site.open ? 180 : 90), `${colliders.length} colliders`);
      const edge = site.radius + 3;
      const around = Array.from({ length: 16 }, (_, i) => (i / 8) * Math.PI).map((a) => [site.x + edge * Math.cos(a), site.z + edge * Math.sin(a)]);
      explore(site, site.open ? [...colliders, barrier(site)] : colliders, around, (x, z) => {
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

    if (!site.open) {
      it('lets people walk up to its gate, and no further', () => {
        const stop = ahead(gate) - runAtGate(15);
        assert.ok(Math.abs(stop - (6 - MOVE.radius)) < 0.05, `they stop ${stop.toFixed(2)} m behind the spot`);
      });
    } else {
      const inside = INSIDE[site.id].map(([what, x, z, y]) => [what, ...inCastle(site, x, z), site.y + y]);
      const [, startX, startZ] = inside[0];

      it('lets people in through its gate', () => {
        const end = runAtGate(10); // 64 m to the middle, at 5 m/s
        assert.ok(end < 16, `they are stopped ${end.toFixed(1)} m in front of the middle`);
      });

      it('can be looked into through its gate', () => {
        for (const x of [-1.5, 0, 1.5]) {
          const eye = [gate.x, site.y + CAMERA.eye, gate.z];
          const aim = inCastle(site, x, 14);
          const far = Math.hypot(aim[0] - eye[0], aim[1] - eye[2]);
          const { front, back } = look(positions, normals, eye, [(aim[0] - eye[0]) / far, 0, (aim[1] - eye[2]) / far]);
          assert.ok(Math.min(front, back) > far, `something is in the way after ${Math.min(front, back).toFixed(1)} m`);
        }
      });

      it('has a yard to explore, with walls that nobody gets over', () => {
        const edge = site.radius;
        const height = explore(site, [...colliders, barrier(site)], [[startX, startZ]], (x, z) => {
          assert.ok(Math.hypot(x - site.x, z - site.z) < edge, `there is a way out over the walls`);
        });
        for (const [what, x, z, y] of inside) assert.ok(Math.abs(height(x, z) - y) < 0.02, `${what} is reached at ${(height(x, z) - site.y).toFixed(2)} m`);
      });

      it('gives a wide view over the valley from the walk on top of its wall', () => {
        let open = 0;
        for (let i = 0; i < 400; i++) {
          // Look away from the gate, up to 50 degrees to either side, from the skyline down to 12 degrees below it.
          const [along, turn, tilt] = [0.6180339887, 0.755, 0.57].map((step) => (i * step) % 1);
          const [x, z] = inCastle(site, -12 + 18 * along, -37.3);
          const [a, b] = [Math.atan2(-fz, -fx) + (turn - 0.5) * 1.75, -tilt * 0.21];
          const { front, back } = look(positions, normals, [x, site.y + 13 + CAMERA.eye, z], [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]);
          if (Math.min(front, back) > 30) open++;
        }
        assert.ok(open > 360, `the wall leaves only ${(open / 4).toFixed(0)}% of the view open`);
      });

      it('shows neither holes nor the inside of a wall to people in it', () => {
        const spots = [];
        explore(site, colliders, [[startX, startZ]], (x, z, y) => {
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
