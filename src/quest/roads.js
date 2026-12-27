// Ways that people have walked: some are laid beforehand (up the tower, onto the broken wall, over the bridge), and the
// others are the player's own footprints. Whoever follows the player goes from print to print, so they climb stairs and
// find doors without knowing what stairs and doors are. One count of the prints serves everybody who follows.
// Runs in Node.
//
// A print is { x, y, z, on, by }: the numbers of the prints that one can walk on to from here, and of those that lead here.
// They differ where there is a drop, which people take downwards only.

import { MOVE } from '../config.js';
import { createPlayer, stepPlayer, walkStraight } from '../player.js';

const STEP = 0.5; // metres between two prints
const MOST = 600; // prints of the player's own that are kept
const MEET = 1.6; // metres over which the end of a laid way joins another one
const BESIDE = 1.9; // metres from the player at which a print counts as being there
const LOST = 1e6; // the count of a print that does not lead to the player

/** The narrowest and driest of those who follow. */
const WALKER = { radius: MOVE.radius, height: MOVE.height, wade: 0, swims: false };

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

/** `laid` holds the ways laid beforehand: [{ id, start: { x, y, z }, points: [{ x, z }, ...] }, ...]. */
export function createRoads(world, laid = []) {
  const prints = [];
  let oldest = 0; // of the player's own, once there are as many as are kept
  let last = -1; // the player's newest print
  let toGo = new Int32Array(0);

  const walks = (a, b) => Math.abs(walkStraight(world, WALKER, a, b) - b.y) < 0.3;

  /** Join two prints in every direction that people can walk between them. */
  function join(a, b) {
    for (const [from, to] of [[a, b], [b, a]]) {
      if (prints[from].on.includes(to) || !walks(prints[from], prints[to])) continue;
      prints[from].on.push(to);
      prints[to].by.push(from);
    }
  }

  /** Set a print down after the one `before`, and join it to the others within `reach` as well. */
  function put(n, { x, y, z }, before, reach) {
    prints[n] = { x, y, z, on: [], by: [] };
    if (before >= 0) join(before, n);
    for (let i = 0, joined = 0; i < prints.length && joined < 6; i++) {
      const p = prints[i];
      if (i === n || i === before || Math.abs(p.x - x) > reach || Math.abs(p.z - z) > reach || Math.abs(p.y - y) > 1.5) continue;
      join(i, n);
      joined++;
    }
    return n;
  }

  /** Take a print away, so that its number can be used again. */
  function lift(n) {
    const { on, by } = prints[n];
    for (const k of on) prints[k].by = prints[k].by.filter((m) => m !== n);
    for (const k of by) prints[k].on = prints[k].on.filter((m) => m !== n);
  }

  // Somebody walks the laid ways once, with the player's own legs, and leaves prints.
  const ways = []; // which prints belong to which
  for (const { id, start, points } of laid) {
    const first = prints.length;
    const walker = Object.assign(createPlayer(world, start), start);
    let n = put(prints.length, walker, -1, MEET);
    for (const goal of points) {
      for (let i = 0; flat(walker, goal) > 0.4; i++) {
        if (i > 1800) throw new Error(`nobody can walk to ${goal.x.toFixed(1)}, ${goal.z.toFixed(1)}: stuck at ${walker.x.toFixed(1)}, ${walker.y.toFixed(1)}, ${walker.z.toFixed(1)}`);
        walker.yaw = Math.atan2(walker.x - goal.x, walker.z - goal.z);
        stepPlayer(walker, { forward: 1, right: 0 }, 1 / 60, world);
        if (walker.grounded && flat(walker, prints[n]) + Math.abs(walker.y - prints[n].y) > STEP) n = put(prints.length, walker, n, 0.8);
      }
    }
    ways.push({ id, first, last: put(prints.length, walker, n, MEET) });
  }
  const fixed = prints.length;

  /** Forget the player's own prints. */
  function clear() {
    for (let n = fixed; n < prints.length; n++) lift(n);
    prints.length = fixed;
    oldest = 0;
    last = -1;
  }

  return {
    prints,
    /** The ways laid beforehand: [{ id, first, last }], the numbers of their prints. */
    laid: ways,
    /** How many of the prints were laid beforehand. */
    fixed,
    clear,
    /** How many prints it is from this one to the player, or a very high number. */
    toGo: (n) => toGo[n] ?? LOST,
    /** The player's newest print, or -1. */
    newest: () => last,
    /** Does this print lead to the player? */
    leads: (n) => toGo[n] < LOST,
    /** The next print on the way to the player, or the same one at the end. */
    next(n) {
      let best = n;
      for (const k of prints[n].on) if (toGo[k] < toGo[best]) best = k;
      return best;
    },

    /** Call after every step of the player: leaves a print every half metre. */
    tread(player) {
      if (!player.grounded) return;
      let leap = true; // the print before is further off than a step
      if (last >= 0) {
        const far = flat(player, prints[last]);
        const up = Math.abs(player.y - prints[last].y);
        if (far + up < STEP) return;
        if (far > 10) clear(); // the player has been put somewhere else
        else leap = far > 0.9 || up > 0.5;
      }
      const before = last;
      last = prints.length;
      if (last - fixed >= MOST) {
        last = fixed + oldest;
        oldest = (oldest + 1) % MOST;
        lift(last);
      }
      put(last, player, before, leap ? 2.5 : 1);
    },

    /** Count from every print how many it is to the player. Call a few times a second. */
    count(player) {
      if (toGo.length < prints.length) toGo = new Int32Array(prints.length + 300);
      toGo.fill(LOST);
      const queue = [];
      const reached = (n, steps) => {
        if (steps >= toGo[n]) return;
        toGo[n] = steps;
        queue.push(n);
      };
      const around = [];
      const wet = world.waterAt(player.x, player.z) > player.y;
      for (let n = 0; n < prints.length; n++) {
        const p = prints[n];
        const dx = Math.abs(p.x - player.x);
        const dz = Math.abs(p.z - player.z);
        const dy = Math.abs(p.y - player.y);
        if (dx > 40 || dz > 40 || dy > 6) continue;
        if (dx < BESIDE && dz < BESIDE && dy < 1.5 && !Number.isNaN(walkStraight(world, WALKER, p, player))) reached(n, 0);
        else if (p.by.length) around.push([flat(p, player) + 4 * dy, n]);
      }
      if (!queue.length) {
        // The player has gone where nobody has walked: the nearest print from which one can walk there.
        around.sort((a, b) => a[0] - b[0]);
        for (let i = 0; i < around.length && i < 40 && around[i][0] < 9; i += 2) {
          const [far, n] = around[i];
          if (Number.isNaN(walkStraight(world, WALKER, prints[n], player))) continue;
          reached(n, Math.round(far / STEP));
          break;
        }
        // There is no way, or water is in between: as near as possible.
        if (!queue.length) for (const [far, n] of around) if (wet || far < 9) reached(n, Math.round((6 * far) / STEP));
      }
      for (const n of queue) for (const k of prints[n].by) reached(k, toGo[n] + 1);
    },
  };
}
