// Where everything of the adventure is in the world: who sits where, what lies where, and the ways that lead there.
// Spots in or near a castle or a find are given as [right, front], as for inCastle() in src/layout.js, and heights from the
// ground of its site. Everything saved in a game goes by its id: never change one, and never use one again.
// Runs in Node.

import { PEOPLE, SLEEPER } from '../castles/people.js';
import { MOVE } from '../config.js';
import { FLAME } from '../finds/camp.js';
import { PILE } from '../finds/wayside.js';
import { CASTLES, FINDS, inCastle, LATER, WAYSIDE } from '../layout.js';
import { rockShapes } from '../plants/rocks.js';
import { hash } from '../world/noise.js';

/** How high above the ground a warm stone lies on its pile. */
export const CAIRN = PILE;

const SITES = Object.fromEntries([...CASTLES, ...FINDS].map((s) => [s.id, s]));
const COURT = 8.4; // the terrace of the high castle above its site
const TOP = 43; // the platform of its tower
const TOWER = [-44, -11];
const TOUCH = 1.6; // metres within which a warm stone goes into the pocket
const TORCH = 0.6; // metres: smaller flames than this burn high up on walls

/** The warm stones that people pocket as soon as they come within `reach` of them. They lie on a big rock (whichever is nearest to x, z), on a pile, or `at` a spot of a site. */
export const PEBBLES = [
  { id: 1, on: 'rock', x: 6.6, z: 1427.4 },
  { id: 2, on: 'rock', x: 38.5, z: 1460.5 },
  { id: 3, site: 'near', at: [0.2, 9.75], up: 0.95 },
  { id: 4, site: 'near', at: [28.2, 15.3], up: 1.44 },
  { id: 5, site: 'near', at: [10.5, -37.8], up: 13 },
  { id: 6, on: 'rock', x: 48.9, z: 900.1 },
  { id: 7, site: 'bridge', at: [-3, -7], up: 6.24 },
  { id: 8, site: 'bridge', at: [-1.5, -15.4] },
  { id: 9, on: 'cairn', x: 17.4, z: 688.6 },
  { id: 10, on: 'cairn', x: -99, z: 351 },
  { id: 11, site: 'lake', at: [0, 40] },
  { id: 12, on: 'rock', x: 98.9, z: 527.8 },
  { id: 13, on: 'rock', x: 202.6, z: 237.9 },
  { id: 14, on: 'rock', x: 162.5, z: 10.9 },
  { id: 15, site: 'ruins', at: [5.6, -4.4], up: 2.02 },
  { id: 16, site: 'ruins', at: [4.4, -16.3], up: 0.9 },
  { id: 17, on: 'rock', x: 365.8, z: -441.3 },
  { id: 18, on: 'rock', x: 453, z: -456.2 },
  { id: 19, on: 'rock', x: 438.9, z: -457.8 },
  { id: 20, on: 'cairn', x: 269.8, z: -721.6 },
  { id: 21, site: 'high', at: [11.2, 6.2], up: 9.28 },
  { id: 22, site: 'high', at: [-44, -17.6], up: 21.1 },
  { id: 23, on: 'rock', x: -757.9, z: -329 },
  { id: 24, on: 'cairn', x: -640, z: -420 },
  { id: 25, site: 'near', at: [-11.79, -17.8], up: 3.76 },
  { id: 26, site: 'near', at: [25.2, -15.15], up: 1.12 },
  { id: 27, site: 'lake', at: [-14.81, -22.2], up: 0.9 },
  { id: 28, site: 'high', at: [6.55, -7.4], up: 9.99 },
  { id: 29, on: 'cairn', x: 578, z: -1555 },
  { id: 30, on: 'cairn', x: 524, z: -2085 },
  { id: 31, site: 'watch', at: [17.4, -2.6], up: 1.15 },
  { id: 32, site: 'ring', at: [8.1, -5.8], up: 0.9 },
];

/**
 * Where the stone folk are when nobody comes near. `kind` is what they are in the fight (fight.js), `face` the spot they
 * look at, and `act` what they do: `sleep` is a heap of stones, `sit` is sitting up. Those of one `group` hear each other,
 * and get up one after the other, `late` seconds after they were called. One that `stays` does not leave its floor.
 */
export const HOMES = [
  { id: 'camp-1', group: 'camp', kind: 'first', act: 'sleep', x: 52, z: 1205.5 },
  // In a row on the parapet, staring down at what they have dropped into the river.
  ...[10.9, 12.2, 13.5, 14.8].map((front, i) => ({ id: `bridge-${i + 1}`, group: 'bridge', kind: 'small', act: 'sit', site: 'bridge', at: [2.2, front], up: 5.02 + 2.4 * (1 - (front / 27) ** 2), face: [5, 13.5], late: 0.8 * i })),
  { id: 'ruins-1', group: 'ruins', stays: true, kind: 'man', act: 'sleep', site: 'ruins', at: [0.2, -8.6], up: 0 },
  { id: 'ruins-2', group: 'ruins', stays: true, kind: 'small', act: 'sleep', site: 'ruins', at: [-1.8, -9.4], up: 0 },
  { id: 'ruins-3', group: 'ruins', stays: true, kind: 'small', act: 'sleep', site: 'ruins', at: [2, -9.1], up: 0 },
  { id: 'ruins-4', group: 'ruins', stays: true, kind: 'small', act: 'sleep', site: 'ruins', at: [-2.6, -5.6], up: 0 },
  { id: 'ruins-5', group: 'ruins', stays: true, kind: 'small', act: 'sleep', site: 'ruins', at: [1.4, -6.4], up: 0 },
  { id: 'waterfall-1', group: 'waterfall', kind: 'big', act: 'sleep', site: 'waterfall', at: [11, 21] },
  // Beside the long road up the valley: next to the cairn at the fork, and in the woods.
  { id: 'fork-1', group: 'fork', kind: 'small', act: 'sleep', x: -97.7, z: 354.9 },
  { id: 'wood-1', group: 'wood', kind: 'man', act: 'sleep', x: 52.1, z: 135.2 },
  { id: 'wood-2', group: 'wood', kind: 'small', act: 'sleep', x: 49.5, z: 138.6 },
  // Beside the road to the high castle.
  { id: 'road-1', group: 'meadow', kind: 'man', act: 'sleep', x: 350, z: -330 },
  { id: 'road-2', group: 'road', kind: 'man', act: 'sleep', x: 383, z: -525 },
  { id: 'road-3', group: 'road', kind: 'small', act: 'sleep', x: 390.5, z: -530 },
  { id: 'road-4', group: 'road', kind: 'small', act: 'sleep', x: 392, z: -545 },
  // Around the great fire in the court of the high castle.
  ...[[2.8, 12.6, 'man'], [3.4, 10.2, 'small'], [2.3, 7.8, 'small'], [-0.4, 7, 'man'], [-2.8, 8.2, 'small'], [-3.4, 10.5, 'small'], [-2.4, 12.9, 'man'], [0.4, 14.2, 'small']]
    .map(([right, front, kind], i) => ({ id: `high-${i + 1}`, group: 'high', kind, act: 'sit', site: 'high', at: [right, front], up: COURT, face: [0, 10.6], late: 0.4 * i })),
  // Out of sight of the tower lamp: in the lee of the near castle, down in the river hollow below the ruins, and among the standing stones beyond the pass.
  { id: 'hollow-1', group: 'hollow', deep: true, kind: 'ward', act: 'sleep', x: 126, z: 1026 },
  { id: 'hollow-2', group: 'hollow', deep: true, kind: 'man', act: 'sleep', x: 123, z: 1029, late: 0.4 },
  { id: 'hollow-3', group: 'hollow', deep: true, kind: 'small', act: 'sleep', x: 129, z: 1029, late: 0.8 },
  { id: 'gorge-1', group: 'gorge', deep: true, kind: 'ward', act: 'sleep', x: 228, z: -116 },
  { id: 'gorge-2', group: 'gorge', deep: true, kind: 'ward', act: 'sleep', x: 232, z: -113, late: 1.0 },
  { id: 'gorge-3', group: 'gorge', deep: true, kind: 'small', act: 'sleep', x: 225, z: -112, late: 0.5 },
  { id: 'crags-1', group: 'crags', deep: true, kind: 'elder', act: 'sleep', site: 'ring', at: [0, 0], up: 0 },
];

export const DEEP_GROUPS = ['hollow', 'gorge', 'crags'];
export const deepDone = (state, homes, group) => homes.filter((h) => h.group === group).every((h) => state.beaten.includes(h.id));

/** Ways laid beforehand, for whoever follows the player there: from a spot at height `up` through a row of others. */
const stair = (turn, r = 4.4) => [TOWER[0] + r * Math.sin((turn * Math.PI) / 180), TOWER[1] + r * Math.cos((turn * Math.PI) / 180)];
const winding = [];
for (let turn = 74; turn >= -690; turn -= 8) winding.push(stair(turn));
const ROADS = [
  { id: 'round the keeper’s fire', site: 'camp', from: [2.4, 1.2], through: [[0.9, 2.5], [-1.2, 2.4], [-2.5, 1], [-2.6, -1.2], [-2, -3], [-0.2, -3.9], [1.7, -3.2], [2.6, -1.3], [2.4, 1.2]] },
  { id: 'the tower', site: 'high', from: [0, 20], up: COURT, through: [[0, 18], [-10, 12], [-30, 12], [-34.5, 9], [-36, 5], [-36.3, 0], [-31, -9], [-34, -11], [-39.6, -11], ...winding, ...[20, -30, -80, -130, -180, -225].map((turn) => stair(turn, 4.6))] },
  { id: 'round the great fire', site: 'high', from: [0, 18], up: COURT, through: [[5, 15], [6, 9], [3.6, 6.6], [-3.6, 6.6], [-6, 10], [-10, 12]] },
  { id: 'the hall', site: 'ruins', from: [0, 18], up: 0, through: [[0, 13.6], [0, 3], [0, -4], [0, -11]] },
  { id: 'the climb', site: 'ruins', from: [0, 3], up: 0, through: [[4.2, 1.8], [5.6, 1.2], [5.6, -4], [5.6, -8], [5.6, -12.5], [3, -12.6], [0.2, -13.2]] },
  { id: 'round the hall', site: 'ruins', from: [0, 18], up: 0, through: [[9, 18], [9, -17], [0, -18], [-9, -17], [-9, 18], [0, 18]] },
  { id: 'the bridge', site: 'bridge', from: [0, 34], through: [[0, -34]] },
  { id: 'the near bank', site: 'bridge', from: [0, 34], through: [[8, 32], [14, 26]] },
  { id: 'the far bank', site: 'bridge', from: [0, -34], through: [[8, -32], [14, -26]] },
];

/** What a saved game can name, by its ids. */
export const THINGS = {
  stones: ['bridge', 'ruins', 'waterfall'].map((id) => ({ id })),
  pebbles: PEBBLES,
  homes: HOMES,
  fires: [{ id: 'camp' }, ...WAYSIDE.fires],
};

/** The fires that burn because the player has come past them: { id, x, y, z, size }. `lit` are the ids of all that burn. */
export const wayFires = (places, lit) => places.fires.filter((f) => f.id !== 'camp' && lit.includes(f.id)).map(({ id, x, y, z }) => ({ id, x, y: y + FLAME.up, z, size: FLAME.size }));

const SEATS = [32, -4, -40, -76, -112, -148, -184, -220]; // turns around the lamp, clear of the hole that the stairs come up through
const SEAT = 2.8; // metres from its middle
const PERCH = [-22, 6.2]; // where the keeper sits in the end: in the corner of the platform that looks over the valley
const GATE = 37.6; // metres from the middle of the lake castle to its gate

/** Can somebody whose feet are at `feet` reach this thing? It may lie a little below them, or as high as they can lift an arm. */
export const inReach = (feet, thing, reach = 2) => Math.hypot(feet.x - thing.x, feet.z - thing.z) < reach && thing.y > feet.y - 0.5 && thing.y < feet.y + 2.2;

/** The way to look from one spot to another, as the player's yaw. */
export const towards = (from, to) => Math.atan2(from.x - to.x, from.z - to.z);

/** The world as the stone folk see it: they do not walk through the falling water either. */
export function dryFor(world) {
  const fall = SITES.waterfall;
  const [sin, cos] = fall.gate.map((v) => v / Math.hypot(...fall.gate));
  const behind = (x, z) => {
    const [dx, dz] = [x - fall.x, z - fall.z];
    const front = dx * sin + dz * cos;
    return front > 0 && front < 9 && Math.abs(dx * cos - dz * sin) < 3.8;
  };
  return { ...world, waterAt: (x, z) => (behind(x, z) ? 1e9 : world.waterAt(x, z)) };
}

/** Everything in world coordinates. */
export function placesIn(world) {
  const spot = (id, [right, front], up = null) => {
    const site = SITES[id];
    const [x, z] = inCastle(site, right, front);
    return { x, y: up === null ? world.heightAt(x, z) : site.y + up, z };
  };
  const onGround = ({ x, z }) => ({ x, y: world.heightAt(x, z), z });
  const inYard = ({ at, to, up = null }) => {
    const place = spot('lake', at, up);
    return { ...place, yaw: towards(place, spot('lake', to, up)) };
  };

  const camp = spot('camp', [0, 0]);
  const keeper = spot('camp', [-0.15, -1.38]);
  keeper.yaw = towards(keeper, camp);
  const beside = (id, fire, [dx, dz]) => {
    const far = Math.hypot(dx, dz) / 2;
    const wake = onGround({ x: fire.x - dx / far, z: fire.z - dz / far });
    return { id, ...fire, wake: { ...wake, yaw: Math.atan2(-dx, -dz) } };
  };
  const [cx, cz] = inCastle(SITES.camp, -0.9, 2);
  const fires = [beside('camp', camp, [camp.x - cx, camp.z - cz]), ...WAYSIDE.fires.map(({ id, look, ...at }) => beside(id, onGround(at), look))];
  const lamp = spot('high', TOWER, TOP);
  const perch = spot('high', stair(...PERCH), TOP);
  return {
    camp: LATER.find((p) => p.id === 'camp'),
    keeper,
    fires,
    // Every fire that one can sit down beside, as { x, y, z, size }. Those with an `id` burn only once the player has come past.
    hearths: [...[...world.castles, ...world.finds].flatMap((b) => b.fires).filter((f) => f.size > TORCH), ...wayFires({ fires }, WAYSIDE.fires.map((f) => f.id))],
    stones: [
      { id: 'bridge', ...spot('bridge', [5, 13.5]) }, // on the bed of the river, below the bridge
      { id: 'ruins', ...spot('ruins', [1.9, -13.5], 4.4) }, // on the sill of the great window
      { id: 'waterfall', ...spot('waterfall', [0.1, 0.8], 1.75) }, // on a shelf in the rock behind the water
    ],
    lamp,
    perch: { ...perch, yaw: towards(perch, lamp) },
    gate: spot('lake', [0, GATE], 1.2),
    people: PEOPLE.map(({ id, eyes, dark, lit }) => ({ id, eyes, dark: inYard(dark), lit: inYard(lit) })), // in the lake castle
    sleeper: inYard(SLEEPER), // one of the stone folk who comes in there, once the light burns
    court: spot('high', [0, 10.6], COURT), // the great fire
    seats: SEATS.map((turn) => {
      const seat = spot('high', stair(turn, SEAT), TOP);
      return { ...seat, yaw: towards(seat, lamp) };
    }),
    pebbles: PEBBLES.map((p) => ({ id: p.id, reach: TOUCH, ...(p.on === 'rock' ? topOfRock(world, p) : p.on === 'cairn' ? { x: p.x, y: world.heightAt(p.x, p.z) + CAIRN, z: p.z } : spot(p.site, p.at, p.up)) })),
    homes: HOMES.map(({ site, at, up, face, x, z, ...h }) => {
      const place = site ? spot(site, at, up ?? null) : onGround({ x, z });
      return { ...h, ...place, yaw: face ? towards(place, spot(site, face, 0)) : hash(Math.round(place.x), Math.round(place.z)) * 6.28 };
    }),
    roads: ROADS.map(({ id, site, from, up = null, through }) => ({ id, start: spot(site, from, up), points: through.map((p) => spot(site, p, up)) })),
  };
}

let shapes = null;

/** The drawn top of the big rock that lies nearest to a spot, straight above its middle. */
function topOfRock({ rocks, normalAt }, { x, z }) {
  let i = 0;
  for (let k = 1; k < rocks.count; k++) if (rocks.size[k] >= 0.6 && Math.hypot(rocks.x[k] - x, rocks.z[k] - z) < Math.hypot(rocks.x[i] - x, rocks.z[i] - z)) i = k;
  shapes ??= rockShapes().map(([finest]) => finest);
  const size = rocks.size[i];
  const p = shapes[Math.floor(hash(i, 5) * shapes.length)]; // as in src/plants.js
  let top = 0;
  for (let t = 0; t < p.length; t += 20) { // three corners of x, y, z, sway; then the normal and the colour
    const [a, b, c] = [0, 4, 8].map((k) => [p[t + k], p[t + k + 1], p[t + k + 2]]);
    const area = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
    if (Math.abs(area) < 1e-9) continue;
    const u = ((c[0] - a[0]) * a[2] - a[0] * (c[2] - a[2])) / area;
    const v = (a[0] * (b[2] - a[2]) - (b[0] - a[0]) * a[2]) / area;
    if (u < 0 || v < 0 || u + v > 1) continue;
    top = Math.max(top, a[1] + u * (b[1] - a[1]) + v * (c[1] - a[1]));
  }
  return { x: rocks.x[i], y: rocks.y[i] + top * size, z: rocks.z[i], reach: Math.max(TOUCH, 0.8 * size + MOVE.radius + 0.45) }; // whoever stands against the rock
}
