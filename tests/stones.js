// Ways to check anything built of stone: looking at it along rays, and spreading people over it. Not a test by itself.

import assert from 'node:assert/strict';
import { CAMERA, MOVE } from '../src/config.js';
import { indexColliders } from '../src/world/index.js';

export const STEP_UP = 0.45; // as in src/player.js
const JUMP = MOVE.jump ** 2 / (2 * MOVE.gravity) + STEP_UP; // highest thing anyone gets onto from level ground

/**
 * Look along a ray. Tells how far away the first triangle is that faces this way, and the first that shows its back.
 * p and n hold the positions and normals of all triangles.
 */
export function look(p, n, [ox, oy, oz], [dx, dy, dz]) {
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

/**
 * Numbers between 0 and 1 for the i-th look: `count` of them, spread evenly over all looks without ever repeating. The steps
 * are powers of the root of g ** (count + 1) = g + 1, as golden ratios are for one number.
 */
function spread(i, count) {
  let g = 1.3;
  for (let k = 0; k < 40; k++) g = (1 + g) ** (1 / (count + 1));
  return Array.from({ length: count }, (_, k) => (0.5 + i / g ** (k + 1)) % 1);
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
export function footing(colliders, ground, x, z, from, climb) {
  const touched = colliders.filter((c) => gap(c, x, z) < MOVE.radius);
  const floor = Math.max(ground, ...touched.map((c) => c.y1).filter((y) => y <= from + climb));
  const head = Math.max(floor, from) + MOVE.height; // what hangs higher than this is not in the way
  return touched.some((c) => c.y1 > from + climb && c.y0 < head) ? null : floor;
}

/**
 * Spread out from some spots [x, z, y] over everywhere a person can get by walking, jumping and falling: under a flight of
 * stairs as well as on it. Returns a function that tells the greatest height reached at a spot, or -Infinity, and calls
 * `visit(x, z, y)` along the way. People move by `step` metres at a time, and `move(from, to)` hears of every step they can
 * take, with a name for each of the two places.
 */
export function explore(site, colliders, starts, visit, step = 0.4, move = () => {}) {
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
      if (y === null) continue;
      reach(k, l, y);
      move(`${i} ${j} ${from}`, `${k} ${l} ${y}`);
    }
  }
  return (x, z) => {
    const [i, j] = cell(x, z);
    return Math.max(...(reached.get(j * row + i) ?? [-Infinity]));
  };
}

/** Nobody gets stuck: from wherever people get to, there is a way back to the first of the spots they started from. */
export function assertWayBack(site, { colliders }, starts) {
  const comesFrom = new Map(); // for every place, the places that lead to it
  explore(site, colliders, starts, () => {}, 0.4, (from, to) => {
    if (!comesFrom.has(from)) comesFrom.set(from, []);
    if (comesFrom.has(to)) comesFrom.get(to).push(from);
    else comesFrom.set(to, [from]);
  });
  const first = comesFrom.keys().next().value;
  const home = new Set([first]);
  for (const place of home) for (const from of comesFrom.get(place)) home.add(from); // a Set can grow while it is read
  const stuck = [...comesFrom.keys()].filter((place) => !home.has(place));
  const half = Math.ceil((site.radius + 4) / 0.4);
  const name = (place) => place.split(' ').map((v, i) => (i < 2 ? ((v - half) * 0.4).toFixed(1) : (v - site.y).toFixed(1))).join(', ');
  assert.equal(stuck.length, 0, `people get stuck in ${stuck.length} of ${comesFrom.size} places, like ${stuck.slice(0, 5).map(name).join(' and ')} from the middle`);
}

/**
 * There is no nook in which people get caught: none behind a slit that they only just fit through, and none behind something
 * they leap over from a thing `high` metres high but cannot climb from below. `start` is a spot [x, z] from which they walk.
 */
export function assertNoNooks(site, { colliders }, [x0, z0], high = 1, step = 0.15) {
  const near = indexColliders(colliders);
  const half = Math.ceil((site.radius + 4) / step);
  const row = 2 * half + 1;
  const spot = (k) => [x0 + ((k % row) - half) * step, z0 + (Math.floor(k / row) - half) * step];
  const free = (k, radius, over) => {
    const [x, z] = spot(k);
    return !near(x, z).some((c) => c.y1 > site.y + over && c.y0 < site.y + MOVE.height && gap(c, x, z) < radius);
  };
  /** Everywhere that somebody this wide gets to who can cross what is at most `over` metres high. */
  const spread = (radius, over) => {
    const seen = new Uint8Array(row * row);
    const open = [half * row + half];
    seen[open[0]] = 1;
    while (open.length) {
      const k = open.pop();
      const i = k % row;
      for (const l of [i > 0 ? k - 1 : -1, i < row - 1 ? k + 1 : -1, k - row, k + row]) {
        if (l < 0 || l >= row * row || seen[l] || !free(l, radius, over)) continue;
        seen[l] = 1;
        open.push(l);
      }
    }
    return seen;
  };
  const [easy, daring] = [spread(MOVE.radius + 0.05, JUMP), spread(MOVE.radius - 0.05, high + JUMP)];
  const beside = Math.ceil(0.6 / step);
  const caught = [];
  for (let k = 0; k < row * row; k++) {
    if (!daring[k] || easy[k] || !free(k, MOVE.radius, JUMP)) continue;
    let out = false;
    for (let b = -beside; b <= beside && !out; b++) for (let a = -beside; a <= beside && !out; a++) out = Boolean(easy[k + b * row + a]);
    if (!out) caught.push(spot(k));
  }
  assert.equal(caught.length, 0, `people get caught in ${caught.length} spots, like ${caught.filter((_, i) => i % Math.ceil(caught.length / 5) === 0).map(([x, z]) => `${(x - site.x).toFixed(1)}, ${(z - site.z).toFixed(1)}`).join(' and ')} from the middle`);
}

/** A flat field with nothing on it but these solid things. */
export const field = (site, colliders) => ({ heightAt: () => site.y, waterAt: () => -Infinity, inside: () => true, collidersNear: indexColliders(colliders) });

/** Every triangle has numbers for everything, and faces the way its normals say. */
export function assertSound({ positions, normals, colors }, most) {
  assert.ok(positions.length / 9 <= most, `${positions.length / 9} triangles`);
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
}

/** From wherever people get to, `looks` of them, in all directions, end on the front of a stone. `starts` are spots as for explore(). */
export function assertNoHolesFromWithin(site, { positions, normals, colliders }, starts, looks = 2500) {
  const spots = [];
  explore(site, colliders, starts, (x, z, y) => {
    if (Math.hypot(x - site.x, z - site.z) < site.radius * 0.85) spots.push([x, y + CAMERA.eye, z]);
  });
  const wrong = [];
  for (let i = 0; i < looks; i++) {
    const [spot, turn, tilt] = spread(i, 3);
    const [a, b] = [turn * Math.PI * 2, (tilt - 0.35) * 1.5];
    const eye = spots[Math.floor(spot * spots.length)];
    if (seesBack(positions, normals, eye, [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)], site.y)) wrong.push(eye.map((v) => v.toFixed(1)).join(','));
  }
  assert.ok(wrong.length <= 3, `${wrong.length} of ${looks} looks end on the back of a wall, from ${wrong.slice(0, 8).join(' and ')}`);
}

/** Wherever people get to, whatever they see within a step of them stops them. */
export function assertNothingWalkedThrough(site, { positions, normals, colliders }, starts) {
  const [stones, solids] = [sortTriangles(positions, normals), indexColliders(colliders)];
  const step = 0.4;
  const wrong = new Set();
  explore(site, colliders, starts, (x, z, y) => {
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
}

/** Nobody gets close enough to a fire to stand in its flames. */
export function assertOutOfFires(site, { colliders, fires }, starts) {
  explore(site, colliders, starts, (x, z, y) => {
    for (const fire of fires) {
      const away = Math.hypot(x - fire.x, z - fire.z) - MOVE.radius;
      const level = y < fire.y + fire.size && y + MOVE.height > fire.y;
      assert.ok(!level || away > 0.45 * fire.size, `people get within ${away.toFixed(2)} m of the middle of a fire that is ${fire.size} m high`);
    }
  });
}

/**
 * From all around, level to steeply down, `looks` of them end on the front of a stone. `aim` gives the points they are
 * directed at: it turns three numbers between 0 and 1 into a place in the world.
 */
export function assertNoHolesFromOutside({ site, positions, normals }, aim, looks = 1500) {
  const wrong = [];
  for (let i = 0; i < looks; i++) {
    const [turn, tilt, ...place] = spread(i, 5);
    const [a, b] = [turn * Math.PI * 2, tilt * 1.1];
    const ray = [Math.cos(a) * Math.cos(b), -Math.sin(b), Math.sin(a) * Math.cos(b)];
    const target = aim(...place);
    if (seesBack(positions, normals, target.map((v, k) => v - ray[k] * 300), ray, site.y)) wrong.push(target.map((v) => v.toFixed(1)).join(','));
  }
  assert.ok(wrong.length <= 3, `${wrong.length} of ${looks} looks end on the back of a wall, near ${wrong.slice(0, 8).join(' and ')}`); // a look can slip in behind the edge of a corner stone
}
