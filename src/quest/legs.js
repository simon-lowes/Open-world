// How the stone folk get about: their bodies, and the way to the player. The rules of the fight say what one of them wants,
// and this says where that gets it. Runs in Node.
//
// Four times a second each looks for its way: straight ahead if nothing is between it and the player, and otherwise along
// the prints that people have left (roads.js), from the nearest one it can walk to.

import { createBody, stepBody, walkStraight } from '../player.js';

const SEES = 40; // metres within which one looks for a straight way
const LOOKS = 0.25; // seconds between two looks
const COUNTS = 0.2; // seconds between two counts of the prints
const CAREFUL = 4; // seconds without short cuts after running into something

const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const input = { forward: 0, right: 0, sprint: false, walk: false, jump: false, pace: 0 };

export function createLegs(world, roads) {
  const all = [];
  let count = 0;

  /** Can it walk straight from where it stands to this spot? */
  const free = ({ body }, to, y) => Math.abs(walkStraight(world, body, body, to) - y) < 0.8;

  /** The nearest print from which the player can be reached, and to which this one can walk; or -1. */
  function nearestPrint(leg) {
    const { body } = leg;
    const close = [];
    roads.prints.forEach((p, n) => {
      const up = Math.abs(p.y - body.y);
      if (Math.abs(p.x - body.x) < 9 && Math.abs(p.z - body.z) < 9 && up < 2 && roads.leads(n)) close.push([flat(p, body) + 2 * up, n]);
    });
    close.sort((a, b) => a[0] - b[0]);
    for (let i = 0, tries = 0; i < close.length && tries < 8; i += 1 + (i >> 1), tries++) {
      const n = close[i][1];
      if (free(leg, roads.prints[n], roads.prints[n].y)) return n;
    }
    return -1;
  }

  function look(leg, player) {
    leg.straight = flat(leg.body, player) < SEES && Math.abs(leg.body.y - player.y) < 6 && free(leg, player, player.y);
    if (leg.straight) {
      leg.print = -1;
      leg.seen = roads.newest();
      return;
    }
    const known = (n) => n >= 0 && roads.prints[n] && roads.leads(n);
    if (!known(leg.print)) {
      // First to where it last saw the player.
      const seen = roads.prints[leg.seen];
      leg.print = known(leg.seen) && free(leg, seen, seen.y) ? leg.seen : nearestPrint(leg);
      leg.seen = -1;
    } else if (leg.careful <= 0) {
      // Cut the corners.
      let ahead = leg.print;
      for (let i = 0; i < 8; i++) ahead = roads.next(ahead);
      const p = roads.prints[ahead];
      if (ahead !== leg.print && flat(leg.body, p) < 6 && free(leg, p, p.y)) leg.print = ahead;
    }
  }

  return {
    all,

    /** One more of them, standing at this height. */
    add({ x, y, z, yaw = 0, radius, height }) {
      const body = createBody(world, { x, z, yaw, radius, height, wade: 0 });
      Object.assign(body, { x, z, y: y ?? world.heightAt(x, z) });
      const leg = {
        body,
        straight: false, // nothing is between it and the player
        print: -1, // the print it is walking to, or -1
        seen: -1, // the print where it last saw the player, or -1
        look: (all.length % 5) * 0.05, // seconds until it looks again; they take turns
        careful: 0, // seconds without short cuts
        stuck: 0, // times it has run into something
        since: 0, walks: false, fromX: x, fromZ: z, // to notice that it gets nowhere
      };
      all.push(leg);
      return leg;
    },

    /** Stand it somewhere else, at rest. */
    put(leg, { x, y, z, yaw = leg.body.yaw }) {
      Object.assign(leg.body, { x, y, z, yaw, vx: 0, vy: 0, vz: 0, speed: 0, grounded: true, sliding: false, sunk: false });
      Object.assign(leg, { straight: false, print: -1, seen: -1, careful: 0, since: 0, walks: false, fromX: x, fromZ: z });
    },

    /** Step aside at once by so many metres, unless something is in the way. */
    nudge({ body }, dx, dz) {
      const far = Math.hypot(dx, dz);
      const share = Math.min(1, 0.2 / far);
      const to = { x: body.x + dx * share, z: body.z + dz * share };
      const y = walkStraight(world, body, body, to, 0.5);
      if (Number.isNaN(y)) return;
      Object.assign(body, to);
      if (body.grounded) body.y = y;
    },

    /** Call once in every step, before the others. */
    begin(dt, player) {
      roads.tread(player);
      if ((count -= dt) > 0) return;
      count = COUNTS;
      roads.count(player);
    },

    /** The direction to walk in now to get to the player: [x, z] of length 1, or null when there is no way. */
    way(leg, player, dt) {
      const { body } = leg;
      if ((leg.look -= dt) <= 0) {
        leg.look += LOOKS;
        look(leg, player);
      }
      leg.careful -= dt;
      let goal = leg.straight ? player : null;
      if (!goal && leg.print >= 0) {
        for (let i = 0; i < 6; i++) {
          const p = roads.prints[leg.print];
          if (!p || flat(body, p) > 0.6 || Math.abs(body.y - p.y) > 1) break;
          const next = roads.next(leg.print);
          if (next === leg.print) break;
          leg.print = next;
        }
        goal = roads.prints[leg.print];
      }
      leg.since += dt;
      if (leg.since > 1) {
        const moved = Math.hypot(body.x - leg.fromX, body.z - leg.fromZ);
        if (goal && leg.walks && moved < 0.25) {
          // It gets nowhere: back to the nearest print.
          leg.stuck++;
          leg.careful = CAREFUL;
          leg.print = -1;
        }
        Object.assign(leg, { since: 0, walks: false, fromX: body.x, fromZ: body.z });
      }
      if (!goal) return null;
      const d = flat(body, goal) || 1;
      return [(goal.x - body.x) / d, (goal.z - body.z) / d];
    },

    /** Metres to the player along the way. */
    behind(leg, player) {
      const print = roads.prints[leg.print];
      return print ? flat(leg.body, print) + 0.55 * roads.toGo(leg.print) : flat(leg.body, player);
    },

    /**
     * Move at this speed, in metres per second. With `now` at once, as in a leap or after a blow: then it may land in the
     * water, where it otherwise never goes. Without, it picks up speed.
     */
    step(leg, vx, vz, now, dt) {
      const { body } = leg;
      const v = Math.hypot(vx, vz);
      if (v > 0.5) leg.walks = true;
      if (now) Object.assign(body, { vx, vz });
      body.wade = now ? 9 : 0;
      const sin = Math.sin(body.yaw);
      const cos = Math.cos(body.yaw);
      input.forward = v ? -(vx * sin + vz * cos) / v : 0;
      input.right = v ? (vx * cos - vz * sin) / v : 0;
      input.pace = v;
      stepBody(body, input, dt, world);
    },
  };
}
