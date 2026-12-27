// The player's right hand with the old sword, as numbers. Nothing here needs a browser.
//
// Everything is in the space of the eye, in metres: x to the right, y up, and -z ahead. A hold is where the grip is, where the
// blade points, and which way its edge looks: [x, y, z,  bx, by, bz,  ex, ey, ez].

import { turnBetween } from '../angles.js';
import { MOVE } from '../config.js';
import { BLOWS } from '../quest/fight.js';
import { clamp, smooth } from '../world/noise.js';

export const HOLD = {
  rest: [0.34, -0.32, -0.66, -0.16, 0.27, -0.94, -1, -0.2, 0.05], // low on the right, so that the view belongs to the valley
  guard: [0.27, -0.24, -0.56, -0.93, 0.32, -0.2, -0.25, -0.7, -0.66],
  away: [0.42, -0.78, -0.44, 0.1, 0.25, -0.96, -1, 0, 0],
};

/** The elbow stays about here, whatever the hand does. */
export const ELBOW = [0.46, -0.66, -0.16];

/** For each blow of the fight: drawn back, in the middle of the view when it hits, and through. The edge always leads. */
const WAYS = [
  // From the right to the left, a little downwards.
  [[0.4, -0.08, -0.5, 0.42, 0.88, 0.1, -0.75, 0.3, -0.6], [0.14, -0.13, -0.68, -0.12, 0.42, -0.9, -1, -0.1, 0.05], [-0.16, -0.25, -0.6, -0.86, 0.06, -0.5, -0.45, -0.35, 0.8]],
  // Back again, from the left to the right.
  [[-0.16, -0.12, -0.5, -0.72, 0.68, -0.05, 0.65, 0.4, -0.65], [0.08, -0.13, -0.68, 0.02, 0.42, -0.9, 1, -0.1, 0], [0.36, -0.25, -0.58, 0.82, 0.05, -0.56, 0.5, -0.3, 0.8]],
  // From above, with the weight of the arm.
  [[0.2, 0.09, -0.5, -0.12, 0.9, 0.42, 0, 0.45, -0.88], [0.14, -0.05, -0.68, -0.08, 0.62, -0.78, 0, -0.78, -0.62], [0.1, -0.3, -0.62, -0.1, -0.2, -0.97, 0, -0.97, 0.2]],
].map((way) => [HOLD.rest, ...way, HOLD.rest]);

const SWING = 0.06; // seconds from drawn back to the middle, and on from there
const BLEND = 0.12; // seconds from one thing the hand does to the next
const RAISE = 0.7; // seconds for bringing the sword up, or out of the way
const LAY_DOWN = 2.4; // seconds for the last time, when the arm goes down by itself
const GLOW = 0.6; // seconds in which the blade warms up
const LAG = 0.12; // seconds by which the hand follows a turn of the head

const blend = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** Where the sword is `t` seconds into a blow: slow to draw back, fast through the middle, soft on the way home. */
function blowAt(blow, t) {
  const { up, next } = BLOWS[blow];
  const at = [0, up - SWING, up, up + SWING, next];
  let k = 0;
  while (k < 3 && t > at[k + 1]) k++;
  const u = clamp((t - at[k]) / (at[k + 1] - at[k]), 0, 1);
  return blend(WAYS[blow][k], WAYS[blow][k + 1], k === 0 || k === 3 ? smooth(0, 1, u) : u);
}

/** What the hand does now, before it swings with the steps. `me` is the player in the fight (src/quest/fight.js). */
const holdOf = (me) => (me.act === 'strike' ? blowAt(me.blow, me.t) : me.act === 'guard' ? HOLD.guard : HOLD.rest);

/**
 * The hand, from the moment at which the keeper gives the player the sword.
 * step(dt, state) with { sword: 'fire' | 'hand' | 'down', stones: how many the player carries, me, player, talking, dark }.
 */
export function createHand() {
  let up = 0; // 1 when the sword is held ready
  let doing = 'ready';
  let begun = 0; // seconds that it has done so, as the fight counts them
  let from = HOLD.rest; // where the sword was when the hand began something else ...
  let since = BLEND; // ... that many seconds ago
  let last = HOLD.rest;
  let yaw = null;
  let behind = 0; // radians that the hand has yet to follow
  let pace = 0; // 0 standing, 1 walking, 2 running
  let step = 0; // the way through a footstep, 0 to 1 ...
  let foot = 0; // ... of the one foot or the other
  let time = 0;

  const hand = {
    shown: false,
    hold: HOLD.away,
    glow: 0, // 0 to 3: one for every summerstone

    step(dt, { sword, stones, me, player, talking = false, dark = 0 }) {
      const held = sword === 'hand' && !talking && dark < 0.1 && player.swimTime === 0;
      up = held ? Math.min(1, up + dt / RAISE) : Math.max(0, up - dt / (sword === 'down' ? LAY_DOWN : RAISE));
      hand.shown = sword !== 'fire' && up > 0;
      hand.glow += (stones - hand.glow) * (1 - Math.exp(-dt / GLOW));

      const now = me.act === 'strike' ? me.act + me.blow : me.act;
      if (now !== doing || me.t < begun) [doing, from, since] = [now, last, 0];
      begun = me.t;
      since += dt;
      last = blend(from, holdOf(me), clamp(since / BLEND, 0, 1));

      behind = clamp((behind + turnBetween(yaw ?? player.yaw, player.yaw)) * Math.exp(-dt / LAG), -1.2, 1.2);
      yaw = player.yaw;
      const wanted = player.speed < MOVE.walk ? player.speed / MOVE.walk : Math.min(2, 1 + (player.speed - MOVE.walk) / (MOVE.run - MOVE.walk));
      pace += (wanted - pace) * (1 - Math.exp(-dt / 0.15));
      if (player.stride < step - 0.5) foot = 1 - foot;
      step = player.stride;
      time += dt;
      hand.hold = blend(HOLD.away, carried(last), smooth(0, 1, up));

      /** The hand on its way: it swings with the steps, breathes, and stays a little behind when the head turns. */
      function carried(hold) {
        const [swing, running] = [Math.sin((step + foot) * Math.PI), Math.max(0, pace - 1)];
        const h = [...hold];
        h[0] += 0.012 * pace * swing + 0.05 * behind;
        h[1] += -0.014 * pace * Math.abs(swing) - 0.03 * running + 0.004 * Math.sin(time * 1.7);
        h[2] += 0.035 * running;
        h[4] += 0.1 * running + 0.02 * pace * swing;
        return h;
      }
    },
  };
  return hand;
}

/** The directions of the hand's own x, y and z, from where the blade points and where its edge looks. */
export function frameOf([, , , bx, by, bz, ex, ey, ez]) {
  const long = Math.hypot(bx, by, bz);
  const y = [bx / long, by / long, bz / long];
  const along = ex * y[0] + ey * y[1] + ez * y[2];
  const edge = [ex - along * y[0], ey - along * y[1], ez - along * y[2]];
  const x = edge.map((v) => v / Math.hypot(...edge));
  return { x, y, z: [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]] };
}
