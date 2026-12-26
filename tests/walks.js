// Ways to try out the finished world: walking along paths, and looking from one place to another. Not a test by itself.

import { MOVE, TREE_KINDS } from '../src/config.js';
import { stepPlayer } from '../src/player.js';

export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/**
 * Send the player along a path at a run, always heading for a point at least `ahead` metres away. `each` is called after
 * every step. Returns the seconds it took.
 */
export function follow(world, player, points, { dt = 1 / 30, ahead = 4, each = () => {} } = {}) {
  const input = { forward: 1, right: 0, sprint: false, walk: false, jump: false };
  let next = 0;
  for (let time = 0; time < 1200; time += dt) {
    while (next < points.length && distance(player, points[next]) < ahead) next++;
    if (next === points.length) return time;
    player.yaw = Math.atan2(player.x - points[next].x, player.z - points[next].z);
    stepPlayer(player, input, dt, world);
    each(player);
  }
  throw new Error(`stuck at ${player.x.toFixed(1)}, ${player.y.toFixed(1)}, ${player.z.toFixed(1)}`);
}

/** Is there nothing of the land between the eye and this place? */
export function clear(world, [ex, ey, ez], [x, y, z]) {
  for (let t = 0.004; t < 0.97; t += 0.002) {
    if (world.heightAt(ex + (x - ex) * t, ez + (z - ez) * t) > ey + (y - ey) * t) return false;
  }
  return true;
}

/** The same, with the trees counted as well: does somebody with their eyes there see this place? */
export function sees(world, eye, place) {
  if (!clear(world, eye, place)) return false;
  const { trees } = world;
  const [ex, ey, ez] = eye;
  const [dx, dy, dz] = place.map((v, i) => v - eye[i]);
  for (let i = 0; i < trees.count; i++) {
    const t = ((trees.x[i] - ex) * dx + (trees.z[i] - ez) * dz) / (dx * dx + dz * dz);
    if (t < 0.002 || t > 0.985) continue;
    const kind = TREE_KINDS[trees.kind[i]];
    const [x, y, z] = [ex + dx * t, ey + dy * t, ez + dz * t];
    if (Math.hypot(x - trees.x[i], z - trees.z[i]) > 0.7 * kind.radius * trees.size[i]) continue;
    if (y < trees.y[i] + 0.9 * kind.height * trees.size[i]) return false;
  }
  return true;
}

/**
 * Spread out from `home` over the bare land within `reach` metres of `middle`: down as far as it goes, but up only where
 * people can walk. Returns the places from which nobody would find a way back.
 */
export function traps(world, middle, reach, home, step = 0.75) {
  const half = Math.ceil(reach / step);
  const row = 2 * half + 1;
  const [x0, z0] = [middle.x - half * step, middle.z - half * step];
  const height = Float32Array.from({ length: row * row }, (_, k) => world.heightAt(x0 + (k % row) * step, z0 + Math.floor(k / row) * step));
  /** All squares that a walk leads to from home, or with `back`, all from which one leads home. */
  const spread = (back) => {
    const seen = new Uint8Array(row * row);
    const queue = [Math.round((home.z - z0) / step) * row + Math.round((home.x - x0) / step)];
    seen[queue[0]] = 1;
    for (const k of queue) {
      const [i, j] = [k % row, Math.floor(k / row)];
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          const m = k + b * row + a;
          if (i + a < 0 || i + a >= row || j + b < 0 || j + b >= row || seen[m]) continue;
          const climb = back ? height[k] - height[m] : height[m] - height[k];
          if (climb > MOVE.maxClimb * step * Math.hypot(a, b)) continue;
          seen[m] = 1;
          queue.push(m);
        }
      }
    }
    return seen;
  };
  const [reached, safe] = [spread(false), spread(true)];
  return [...reached.keys()].filter((k) => reached[k] && !safe[k]).map((k) => ({ x: x0 + (k % row) * step, z: z0 + Math.floor(k / row) * step }));
}
