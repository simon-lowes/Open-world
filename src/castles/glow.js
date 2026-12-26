// Light that does not come straight from the sun: the glow of fires on the stones around them, and daylight that falls
// through windows into a dark room. It never changes, so it is worked out once and painted into the colours of the stones.

const FIRE = [1.5, 0.72, 0.24]; // how much a fire adds to red, green and blue right beside it

/** The glow of a flame `size` metres high that burns at a point of the world. */
export const glowOf = ({ x, y, z, size }) => ({ at: [x, y + size * 0.4, z], color: FIRE, reach: 0.9 + 1.7 * size });

/**
 * Light up the triangles from number `first` on.
 *   lamps   { at, color, reach, facing }: where the light comes from, how strong it is right beside it, after how many metres
 *           only half of it is left, and which way it shines if it comes through a window
 *   base    how much light there is without them: 1 out of doors
 */
export function lightUp({ positions, normals, colors }, first, lamps, base = 1) {
  for (let i = first * 9; i < positions.length; i += 3) {
    const light = [base, base, base];
    for (const { at, color, reach, facing } of lamps) {
      const way = [at[0] - positions[i], at[1] - positions[i + 1], at[2] - positions[i + 2]];
      const far = Math.hypot(...way) || 1e-6;
      if (far > reach * 6) continue;
      let k = (way[0] * normals[i] + way[1] * normals[i + 1] + way[2] * normals[i + 2]) / far;
      if (facing) k *= Math.max(0, -(way[0] * facing[0] + way[1] * facing[1] + way[2] * facing[2]) / far);
      if (k <= 0) continue;
      k *= 1 / (1 + (far / reach) ** 2) - 1 / 37; // nothing is left of it at six times its reach
      color.forEach((c, j) => (light[j] += c * k));
    }
    light.forEach((k, j) => (colors[i + j] = Math.min(1, colors[i + j] * k)));
  }
}
