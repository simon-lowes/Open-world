// Angles seen from above, as the player has them: 0 looks north, along -z, and turning left counts up. In radians.

const ROUND = 2 * Math.PI;

/** How far to turn from one direction to another, the short way round: more than 0 is to the left. */
export function turnBetween(from, to) {
  const turn = (((to - from) % ROUND) + ROUND) % ROUND;
  return turn > Math.PI ? turn - ROUND : turn;
}

/** The direction in which one spot lies, seen from another. */
export const bearing = (fromX, fromZ, toX, toZ) => Math.atan2(fromX - toX, fromZ - toZ);
