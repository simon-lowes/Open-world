// The player's eyes: the camera sits in them, sees close things when there are any, jolts after a blow, and sinks to the
// ground with a player who has gone cold. Runs in Node.

import { CAMERA } from './config.js';
import { clamp, smooth } from './world/noise.js';

const CLOSE = 2.5; // metres to somebody who may be close enough to touch the eyes
const WALL = 1.5; // the same for a wall
const KICK = (2.5 * Math.PI) / 180;
const KICK_TIME = 0.18; // seconds
const DOWN = 0.95; // metres from the eyes of somebody who stands to those of somebody who has sunk down

/** `steady()` tells whether the player would rather not have the view shaken. */
export function createView(camera, { steady = () => false } = {}) {
  let left = 0; // seconds of the jolt
  let side = 0;
  return {
    /** A blow came from this side: 0 is ahead, and the left counts up. */
    kick(from) {
      left = KICK_TIME;
      side = from;
    },

    /** Call this once in every frame. `others` is everybody who stands about: { x, z }, and `dark` how far gone the player is, from 0 to 1. */
    place(dt, player, { others = [], dark = 0 } = {}) {
      const close = player.wading || player.clearance < WALL || others.some((o) => Math.hypot(o.x - player.x, o.z - player.z) < CLOSE);
      const near = close ? CAMERA.nearClose : CAMERA.near;
      if (camera.near !== near) {
        camera.near = near;
        camera.updateProjectionMatrix();
      }
      const passed = 1 - left / KICK_TIME;
      const jolt = steady() || left <= 0 ? 0 : KICK * (passed < 0.25 ? passed / 0.25 : 1 - smooth(0.25, 1, passed));
      left = Math.max(0, left - dt);
      const sunk = steady() ? 0 : DOWN * smooth(0, 1, clamp(dark, 0, 1));
      camera.position.set(player.x, player.y + player.eye - sunk, player.z);
      camera.rotation.set(player.pitch + jolt * Math.cos(side), player.yaw, -jolt * Math.sin(side));
      camera.updateMatrixWorld();
    },
  };
}
