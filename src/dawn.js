// The light at the end of the adventure. The lamp draws in its breath, and the daylight with it. Then the light breaks out
// and rolls over the valley as a ring, and where it has been, it is day again. src/air.js draws it on everything there is.

import { smooth } from './world/noise.js';

/** In seconds after the lamp was lit: when the light breaks out, and when it is gone behind the last mountain. */
export const DAWN = { breath: 1.6, end: 14.4 };

/**
 * What it looks like after `t` seconds: how dark it is outside the ring (0 to 1), how far the ring has come in metres, and
 * how bright it is (0 to 1).
 */
export function dawn(t) {
  if (t <= 0 || t >= DAWN.end) return { gloom: 0, radius: 0, strength: 0 };
  if (t <= DAWN.breath) return { gloom: smooth(0, DAWN.breath, t), radius: 0, strength: 0 };
  const s = t - DAWN.breath;
  return {
    gloom: 1,
    radius: 45 * s + 30 * s ** 2 + 3.6 * s ** 3,
    strength: Math.min(1, s / 0.08) * (1 - smooth(6, DAWN.end - DAWN.breath, s)),
  };
}
