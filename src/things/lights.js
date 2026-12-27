// The light that warm things throw on what is around them. Only four can shine at once (uLamps in src/air.js): the four that
// matter the most where the player is. Nothing here needs a browser.

import { wayFires } from '../quest/places.js';
import { clamp, smooth } from '../world/noise.js';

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
const SEEN = [18, 26]; // times its reach: from there on less and less of it can be seen, and in the end nothing

const above = ({ x, y, z }, { up, reach, color }, strong = 1) => ({ x, y: y + up, z, reach, color: color.map((v) => v * strong) });

/** Everything that shines at the moment: { x, y, z, reach, color }. `things` as from the adventure, `size(id)` of a fire as below. */
export function warmLights(places, things, size = () => 1) {
  return [
    ...places.stones.filter((s) => !things.stones.includes(s.id)).map((s) => above(s, STONES[s.id])),
    ...places.pebbles.filter((p) => !things.pebbles.includes(p.id)).map((p) => above(p, PEBBLE)),
    ...wayFires(places, things.fires).map((f) => above(f, FIRE, size(f.id))),
    ...(LAMP[things.lamp] ? [above(places.lamp, LAMP[things.lamp], things.lamp === 'lit' ? size('lamp') : 1)] : []),
  ];
}

/** The `most` of them that matter for somebody at `eye`, the brightest there first. None of them comes or goes all at once. */
export function nearest(lights, eye, most = 4) {
  const seen = lights
    .map((light) => ({ light, far: Math.hypot(light.x - eye.x, light.y - eye.y, light.z - eye.z) / light.reach }))
    .filter(({ far }) => far < SEEN[1])
    .sort((a, b) => a.far - b.far);
  const rival = seen[most]?.far ?? Infinity; // the first one that finds no room: whoever is hardly nearer gives way little by little
  return seen.slice(0, most).map(({ light, far }) => {
    const share = (1 - smooth(...SEEN, far)) * (rival < Infinity ? clamp((rival - far) / (0.2 * rival), 0, 1) : 1);
    return { ...light, color: light.color.map((v) => v * share) };
  });
}

/** How big a fire is so many seconds after it has caught, as a share of what it will be: it flares up, and then burns evenly. */
const flare = (t) => smooth(0, 0.35, t) + 0.55 * smooth(0, 0.35, t) * (1 - smooth(0.35, 1.5, t));

/** Remembers when each fire caught. Those of a saved game burn from the start. */
export function createFires() {
  let since = new Map();
  let game = null;
  return {
    step(dt, adventure) {
      const { fires, lamp } = adventure.things;
      if (game !== adventure) since = new Map();
      for (const id of lamp === 'lit' ? [...fires, 'lamp'] : fires) since.set(id, (since.get(id) ?? (game === adventure ? 0 : 60)) + dt);
      game = adventure;
    },
    size: (id) => (since.has(id) ? flare(since.get(id)) : 0),
  };
}
