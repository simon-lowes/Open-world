// Checks on the three castles: sound shapes, walls without holes, and gates that can be reached but not passed.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCastle } from '../src/castles/build.js';
import { MOVE } from '../src/config.js';
import { CASTLES } from '../src/layout.js';
import { createPlayer, stepPlayer } from '../src/player.js';

const STEP_UP = 0.45; // as in src/player.js
const JUMP = MOVE.jump ** 2 / (2 * MOVE.gravity) + STEP_UP; // highest thing anyone gets onto from level ground

/**
 * Look along a ray and tell whether the first thing in sight is the back of a triangle. p and n hold the positions
 * and normals of all triangles, and nothing below `ground` can be seen.
 */
function seesBack(p, n, [ox, oy, oz], [dx, dy, dz], ground) {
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
    if (n[i] * dx + n[i + 1] * dy + n[i + 2] * dz < 0) front = Math.min(front, distance);
    else back = Math.min(back, distance);
  }
  return back < front - 0.05 && oy + dy * back > ground;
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
  if (touched.some((c) => c.y1 > from + climb)) return null;
  return Math.max(ground, ...touched.map((c) => c.y1));
}

for (const site of CASTLES) {
  describe(`${site.id} castle`, () => {
    const castle = buildCastle(site);
    const { positions, normals, colors, colliders, gate } = castle;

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
      assert.ok(positions.length / 9 <= 14000, `${positions.length / 9} triangles`);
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

    it('cannot be entered, not even by jumping', () => {
      assert.ok(colliders.length < 90, `${colliders.length} colliders`);
      const step = 0.4;
      const half = Math.ceil((site.radius + 4) / step);
      const row = 2 * half + 1;
      const best = new Float64Array(row * row).fill(-Infinity); // greatest height reached at each spot
      const open = [];
      const visit = (i, j, y) => {
        if (y <= best[j * row + i]) return;
        best[j * row + i] = y;
        open.push([i, j]);
      };
      for (let i = 0; i < row; i++) for (const j of [0, row - 1]) (visit(i, j, site.y), visit(j, i, site.y));
      while (open.length) {
        const [i, j] = open.pop();
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [k, l] = [i + di, j + dj];
          if (k < 0 || l < 0 || k >= row || l >= row) continue;
          const y = footing(colliders, site.y, site.x + (k - half) * step, site.z + (l - half) * step, best[j * row + i], JUMP);
          if (y === null) continue;
          assert.ok(Math.hypot(k - half, l - half) * step > 25, 'there is a way into the yard');
          visit(k, l, y);
        }
      }
    });

    it('lets people walk up to its gate, and no further', () => {
      const [fx, fz] = site.gate.map((v) => v / Math.hypot(...site.gate));
      const out = (gate.x - site.x) * fx + (gate.z - site.z) * fz;
      const aside = (gate.x - site.x) * fz - (gate.z - site.z) * fx;
      assert.ok(out > 25 && Math.abs(aside) < 0.01, 'the spot is not in front of the gate');
      assert.equal(footing(colliders, site.y, gate.x, gate.z, gate.y, 0), gate.y, 'something stands on the spot');

      const world = { heightAt: () => site.y, waterAt: () => -Infinity, inside: () => true, collidersNear: () => colliders };
      const player = createPlayer(world, { x: site.x + fx * (site.radius + 8), z: site.z + fz * (site.radius + 8), yaw: Math.atan2(fx, fz) });
      const input = { forward: 1, right: 0, sprint: false, walk: false, jump: false };
      let passed = Infinity;
      for (let t = 0; t < 15; t += 1 / 60) {
        stepPlayer(player, input, 1 / 60, world);
        passed = Math.min(passed, Math.hypot(player.x - gate.x, player.y - gate.y, player.z - gate.z));
      }
      const stop = out - ((player.x - site.x) * fx + (player.z - site.z) * fz);
      assert.ok(passed < 0.3, `the way passes the spot by ${passed.toFixed(1)} m`);
      assert.ok(Math.abs(stop - (6 - MOVE.radius)) < 0.05, `they stop ${stop.toFixed(2)} m behind the spot`);
    });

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
