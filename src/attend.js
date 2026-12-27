// Turns the player's eyes to whoever begins to talk: gently, once for each talk, and no further than it takes to see the face
// above the words. The player can look around all the while. Runs in Node.

import { bearing, turnBetween } from './angles.js';
import { clamp, smooth } from './world/noise.js';

const rad = Math.PI / 180;
const TIME = 0.6; // seconds
/** Where a face can be seen well: so far to either side of the middle of the view, and between these two above it. */
const SIDE = 14 * rad;
const ABOVE = [4 * rad, 15 * rad];

/** How far to turn: { yaw, pitch }, each 0 if the face can be seen well as it is. */
function turnTo(face, { x, y, z, eye, yaw, pitch }) {
  const side = turnBetween(yaw, bearing(x, z, face.x, face.z));
  const above = Math.atan2(face.y - y - eye, Math.hypot(face.x - x, face.z - z)) - pitch;
  return { yaw: side - clamp(side, -SIDE, SIDE), pitch: above - clamp(above, ...ABOVE) };
}

/** `look` is where the player looks, { yaw, pitch }, and is changed. `steady()` tells who would rather not have the view moved. */
export function createAttention(look, { steady = () => false } = {}) {
  let listening = false;
  let turn = null;
  let t = 0;
  return {
    /** Call this once in every frame. `talk` is that of the adventure's signs, and null while nobody talks. */
    step(dt, player, talk) {
      if (!talk) turn = null;
      else if (!listening) {
        turn = talk.face && !steady() ? turnTo(talk.face, player) : null;
        t = 0;
      }
      listening = Boolean(talk);
      if (!turn) return;
      const share = smooth(0, TIME, t + dt) - smooth(0, TIME, t);
      t += dt;
      look.yaw += turn.yaw * share;
      look.pitch += turn.pitch * share;
      if (t >= TIME) turn = null;
    },
  };
}
