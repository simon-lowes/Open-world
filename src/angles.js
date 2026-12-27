// Angles seen from above, as the player has them: 0 looks north, along -z, and turning left counts up. In radians.

const ROUND = 2 * Math.PI;

/** How far to turn from one direction to another, the short way round: more than 0 is to the left. */
export function turnBetween(from, to) {
  const turn = (((to - from) % ROUND) + ROUND) % ROUND;
  return turn > Math.PI ? turn - ROUND : turn;
}

/** The direction in which one spot lies, seen from another. */
export const bearing = (fromX, fromZ, toX, toZ) => Math.atan2(fromX - toX, fromZ - toZ);

/** How far a spot is from the middle of what the player sees. */
export function offMiddle({ x, y, z, eye, yaw, pitch }, spot) {
  const [dx, dy, dz] = [spot.x - x, spot.y - y - eye, spot.z - z];
  const ahead = Math.sin(pitch) * dy - Math.cos(pitch) * (Math.sin(yaw) * dx + Math.cos(yaw) * dz);
  return Math.acos(Math.max(-1, Math.min(1, ahead / Math.hypot(dx, dy, dz))));
}
