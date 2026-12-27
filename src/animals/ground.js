// Helpers shared by everything that walks, hops or lands: angles, and which ground is open.
//
// Angles are like the player's: 0 faces north, along -z, and turning left counts up.

import { CASTLES, FINDS, outside } from '../layout.js';
import { clamp } from '../world/noise.js';

export const FULL_TURN = Math.PI * 2;

/** The short way round from one angle to another. */
export const turnBetween = (from, to) => {
  const d = (to - from) % FULL_TURN;
  return d > Math.PI ? d - FULL_TURN : d < -Math.PI ? d + FULL_TURN : d;
};

/** The angle that faces from (x, z) to (tx, tz). */
export const facing = (x, z, tx, tz) => Math.atan2(x - tx, z - tz);

/** The spot some metres ahead of (x, z) in one direction. */
export const ahead = (x, z, angle, distance) => [x - Math.sin(angle) * distance, z - Math.cos(angle) * distance];

/** How near the way from (x, z) to (tx, tz) comes to p, in metres. */
export function passes(x, z, tx, tz, p) {
  const [dx, dz] = [tx - x, tz - z];
  const t = clamp(((p.x - x) * dx + (p.z - z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(x + t * dx - p.x, z + t * dz - p.z);
}

/** How far a spot lies from the side of something solid, seen from above. Negative inside. */
export function gapTo(c, x, z) {
  const [dx, dz] = [x - c.x, z - c.z];
  if (c.kind === 'cyl') return Math.hypot(dx, dz) - c.r;
  const along = Math.abs(dx * c.cos + dz * c.sin) - c.hx;
  const across = Math.abs(dz * c.cos - dx * c.sin) - c.hz;
  return along > 0 && across > 0 ? Math.hypot(along, across) : Math.max(along, across);
}

/**
 * Can an animal with these habits be here? It keeps inside the valley, away from castles, trunks, boulders and deep water.
 * steepest: rise over run it climbs. deepest: water it wades through. girth: metres it keeps from trunks and boulders.
 */
export function isOpen(world, { steepest, deepest, girth }, x, z) {
  if (world.valley.edge(x, z) > -14) return false;
  const up = world.normalAt(x, z)[1];
  if (Math.sqrt(1 - up * up) > steepest * up) return false;
  if (world.waterAt(x, z) - world.heightAt(x, z) > deepest) return false;
  for (const c of CASTLES) if (Math.hypot(x - c.x, z - c.z) < c.radius + 8) return false;
  if (FINDS.some((f) => outside(f, x, z) < girth)) return false;
  return world.collidersNear(x, z).every((c) => gapTo(c, x, z) >= girth);
}
