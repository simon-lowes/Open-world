// The light that warm things throw on what is around them. Only four can shine at once (uLamps in src/air.js): the four that
// matter the most where the player is. Nothing here needs a browser.

import { wayFires } from '../quest/places.js';

// For each: how many metres above it the light seems to come from, how far it reaches, and how much red, green and blue it adds.
// The stone in the river lies under water, so its light needs to come from above it.
const STONES = {
  bridge: { up: 1.5, reach: 2.9, color: [6.2, 3, 1] },
  ruins: { up: 0.8, reach: 3.3, color: [7.5, 3.6, 1.2] },
  waterfall: { up: 0.3, reach: 3.6, color: [9, 4.3, 1.4] },
};
const PEBBLE = { up: 0.15, reach: 0.55, color: [2.6, 1.2, 0.4] };
const FIRE = { up: 0.45, reach: 2.1, color: [3.4, 1.6, 0.5] };
const LAMP = {
  set: { up: 1.3, reach: 1.8, color: [3.4, 1.7, 0.6] },
  kindled: { up: 1.4, reach: 2.8, color: [5, 2.5, 0.9] },
  lit: { up: 1.7, reach: 5.6, color: [6.8, 3.4, 1.2] },
};
const SEEN = 26; // times its reach: from further away nothing of it can be seen

const above = ({ x, y, z }, { up, reach, color }) => ({ x, y: y + up, z, reach, color });

/** Everything that shines at the moment: { x, y, z, reach, color }. `things` as from the adventure. */
export function warmLights(places, things) {
  return [
    ...places.stones.filter((s) => !things.stones.includes(s.id)).map((s) => above(s, STONES[s.id])),
    ...places.pebbles.filter((p) => !things.pebbles.includes(p.id)).map((p) => above(p, PEBBLE)),
    ...wayFires(places, things.fires).map((f) => above(f, FIRE)),
    ...(LAMP[things.lamp] ? [above(places.lamp, LAMP[things.lamp])] : []),
  ];
}

/** The `most` of them that matter for somebody at `eye`, the brightest there first. */
export function nearest(lights, eye, most = 4) {
  return lights
    .map((light) => ({ light, far: Math.hypot(light.x - eye.x, light.y - eye.y, light.z - eye.z) / light.reach }))
    .filter(({ far }) => far < SEEN)
    .sort((a, b) => a.far - b.far)
    .slice(0, most)
    .map(({ light }) => light);
}
