// A tower to climb: hollow, with stairs that wind up along the inside of its wall around an open well, windows on the way,
// and a platform at the top to look out from.
//
// Places in here are given by a turn, in degrees from the front towards the right, and a distance r from the middle.
// The stairs climb clockwise as seen from above, towards smaller turns, and go around a little more than twice.

import { torch } from './fires.js';
import { lightUp } from './glow.js';
import { arched, facing, tower } from './parts.js';
import { seat } from './things.js';
import { reach, round, wall } from './walls.js';

const CORNER = 8.4; // from the middle to the corners of the tower
const THICK = 1.7; // its wall
const OUTSIDE = reach(round(8, CORNER)); // from the middle to the faces of its wall, outside and inside
const INSIDE = OUTSIDE - THICK;

const RISERS = 82;
const TURN = 9; // degrees that each step takes up, so that every corner of the tower falls on the edge of a step
const START = 67.5; // where the first step begins, just past the door on the right side
const FULL = 10; // the first steps stand on solid masonry; under the others people can walk
const RAIL = [2.4, 2.75]; // the stone rail between the stairs and the well
const SLAB = 0.55; // how thick the roof is, and the stairs at their thinnest
const HOLE = [START - 1 * TURN, 121.5]; // the stairs come up through the roof between these two turns
const KERB = 1.35; // height of the wall around that hole: nobody can jump onto it

const PEEPS = [-45, -180, -270, -360, -450]; // the stairs pass a window at each of these turns
const TORCHES = [0, -135, -225, -315, -405, -540, -630]; // and a torch at each of these
const open = () => {}; // an opening that nothing closes

const sin = (turn) => Math.sin((turn * Math.PI) / 180);
const cos = (turn) => Math.cos((turn * Math.PI) / 180);
const at = (turn, r, y) => [r * sin(turn), y, r * cos(turn)];
const width = (r) => 2 * r * Math.tan(Math.PI / 8); // of a side of the tower whose face lies r from the middle

/** How far from the middle the wall is in this direction, if its faces lie `r` from the middle. */
const wallAt = (turn, r) => r / cos(((((turn + 22.5) % 45) + 45) % 45) - 22.5);

/**
 * Draw it at the origin of the current part. People come in from its right, at height `foot`, and get out at height `top`.
 * What stands in the `middle` of the platform is drawn elsewhere: here it is only solid, `r` metres around and `height` high.
 * `log` is where there is one to sit on, looking at the middle: [turn, r].
 */
export function lookout(shape, { foot, top, battle, middle, log }) {
  const rise = (top - foot) / RISERS;
  const stair = (turn) => foot + (rise * (START - turn)) / TURN; // a slanting line through the inner corners of the steps
  const openings = [
    arched(2, 0, foot, 2.2, 3.4, { bends: 3, trim: 0.5, sill: false }),
    ...PEEPS.map((turn) => arched(facing(8, turn), 0, stair(turn) + 1.1, 1.9, 5, { trim: 0.5 })),
  ];
  tower(shape, round(8, CORNER), {
    height: top, foot: 1.6, slope: foot, taper: 0, hollow: THICK, battle, openings: openings.map((o) => ({ ...o, depth: THICK, back: open })),
  });

  const first = shape.positions.length / 9;
  for (let side = 0; side < 8; side++) {
    shape.place([0, 0, 0], side * 45, () => {
      const across = width(INSIDE) + 0.8; // far enough past its corners that no sunlight slips through there
      const own = openings.filter((o) => o.side === side).map((o) => ({ ...o, trim: 0.3, depth: 0, back: open }));
      wall(shape, { length: across }, (u, y, dent = 0) => [across / 2 - u, y, INSIDE + dent], foot, top, { tall: 1.7, openings: own });
      // Another sheet in the middle of the wall, which nobody sees, stops the sunlight that slips past the edges of this one.
      const bare = own.map((o) => ({ ...o, trim: 0 }));
      wall(shape, { length: across }, (u, y) => [across / 2 - u, y, INSIDE + THICK / 2], foot - 1, top - 0.5, { tall: 99, openings: bare });
    });
  }
  star(shape, foot);
  steps(shape, { foot, rise, stair, ceiling: top - SLAB });
  for (const turn of TORCHES) shape.place(at(turn, INSIDE, stair(turn) + 2.5), turn + 180, () => torch(shape));
  roof(shape, top - SLAB, -1);
  const lamp = (turn, r, y, facing, reach) => {
    const [here, there] = [at(turn, r, y), at(turn, r, y).map((v, i) => v + facing[i])].map((p) => shape.toWorld(p));
    return { at: here, facing: there.map((v, i) => v - here[i]), color: [1.7, 1.75, 1.8], reach };
  };
  lightUp(shape, first, [
    ...openings.map(({ side, y, h }) => lamp(side * 45, INSIDE + 0.3, y + h * 0.55, at(side * 45, -1, 0), 0.8 * h)),
    lamp((HOLE[0] + HOLE[1]) / 2, 4.6, top, [0, -1, 0], 5),
  ], 0.55);

  roof(shape, top, 1);
  kerbs(shape, top);
  if (log) shape.place(at(...log, top), log[0] + 180, () => shape.upon(0, 0, () => seat(shape)));
  solids(shape, { foot, top, rise, stair, battle, stands: middle });
}

/** The floor inside: a star of pale stones. It reaches under the wall, to meet the paving in front of the door. */
function star(shape, y) {
  const { trim, paving } = shape.paints;
  for (let turn = 0; turn < 360; turn += 45) {
    const [tip, before, after] = [at(turn, 3.6, y), at(turn - 22.5, 1.5, y), at(turn + 22.5, 1.5, y)];
    const [a, b] = [-22.5, 22.5].map((d) => at(turn + d, (OUTSIDE - 0.76) / cos(22.5), y));
    shape.tri([0, y, 0], before, tip, shape.shade(trim, 20 + y, 1.05));
    shape.tri([0, y, 0], tip, after, shape.shade(trim, 20 + y, 0.8));
    for (const corners of [[before, a, tip], [tip, a, b], [tip, b, after]]) shape.tri(...corners, shape.shade(paving, 20 + y));
  }
}

/** The stairs, and the rail along their inner edge. */
function steps(shape, { foot, rise, stair, ceiling }) {
  const { trim, stone } = shape.paints;
  const [well, rail] = RAIL;
  const edge = (turn) => wallAt(turn, INSIDE + 0.15); // they run into the wall
  const under = (turn) => stair(turn) - SLAB;
  const over = (turn) => Math.min(ceiling, stair(turn) + rise + 0.72);
  for (let i = 1; i < RISERS; i++) {
    const [a, b] = [START - (i - 1) * TURN, START - i * TURN]; // where it begins and ends
    const y = foot + i * rise;
    shape.quad(at(a, edge(a), y - rise), at(a, rail, y - rise), at(a, rail, y), at(a, edge(a), y), shape.shade(trim, 20 + y, 0.82));
    shape.quad(at(b, rail, y), at(b, edge(b), y), at(a, edge(a), y), at(a, rail, y), shape.shade(trim, 20 + y));
    if (i > FULL) shape.quad(at(a, well, under(a)), at(a, edge(a), under(a)), at(b, edge(b), under(b)), at(b, well, under(b)), shape.shade(stone, 20 + y, 1.3));

    // Its piece of the rail: towards the stairs, on top, and towards the well.
    const pale = Math.floor(i / 3) % 2 ? 0.93 : 1; // long stones, three steps each
    if (over(a) > y) shape.quad(at(b, rail, y), at(a, rail, y), at(a, rail, over(a)), at(b, rail, over(b)), shape.shade(stone, 20 + y, pale));
    if (over(a) < ceiling) shape.quad(at(b, well, over(b)), at(b, rail, over(b)), at(a, rail, over(a)), at(a, well, over(a)), shape.shade(trim, 20 + y, pale));
    const low = (turn) => Math.max(foot, under(turn));
    shape.quad(at(a, well, low(a)), at(b, well, low(b)), at(b, well, over(b)), at(a, well, over(a)), shape.shade(stone, 20 + y, pale * 0.95));
  }
  shape.quad(at(START, rail, foot), at(START, well, foot), at(START, well, over(START)), at(START, rail, over(START)), shape.shade(trim, 20));

  // The masonry under the first steps: its side towards the well, in courses, and its end.
  const tall = 0.62;
  for (let i = 1; i <= FULL; i++) {
    const [a, b] = [START - (i - 1) * TURN, START - i * TURN];
    const [topA, topB] = [a, b].map((turn) => Math.max(0, under(turn) - foot));
    for (let row = 0; row * tall < topB; row++) {
      const [low, high] = [row * tall, (row + 1) * tall];
      const stoneOf = Math.floor((i + row * 1.5) / 3); // stones as long as three steps, not one above the other
      const color = shape.shade(stone, 20, 0.86 + 0.05 * ((stoneOf * 7 + row * 5) % 4));
      shape.quad(...[[a, Math.min(low, topA)], [b, low], [b, Math.min(high, topB)], [a, Math.min(high, topA)]].map(([turn, h]) => at(turn, well, foot + h)), color);
    }
  }
  const end = START - FULL * TURN;
  const inward = at(end + 90, 1, 0); // into the masonry
  const face = (u, y, dent = 0) => at(end, well + u, y).map((v, k) => v + inward[k] * dent);
  wall(shape, { length: edge(end) - well }, face, foot, under(end), { tall: 0.9 });
}

/** The roof with the hole for the stairs in it, as far as the wall: its top at height y, or its underside (`way` is -1). */
function roof(shape, y, way) {
  const { floor, stone } = shape.paints;
  const quad = (corners, light) => shape.quad(...(way > 0 ? corners : corners.reverse()), shape.shade(way > 0 ? floor : stone, 20 + y, way > 0 ? 1 : light));
  const edge = (turn) => wallAt(turn, way > 0 ? INSIDE : INSIDE + 0.15);
  const middle = (a, b, r) => quad([[0, y, 0], [0, y, 0], at(a, r, y), at(b, r, y)], 0.75);
  for (let turn = HOLE[0]; turn < HOLE[1]; turn += TURN) middle(turn, turn + TURN, way > 0 ? RAIL[0] : RAIL[1]);
  const turns = [HOLE[1] - 360];
  for (let turn = -225 + 22.5; turn < HOLE[0]; turn += 22.5) turns.push(turn);
  turns.push(HOLE[0]);
  for (let i = 0; i + 1 < turns.length; i++) {
    const [a, b] = [turns[i], turns[i + 1]];
    middle(a, b, RAIL[1]);
    const rings = way > 0 ? [() => RAIL[1], () => 4.4, edge] : [() => RAIL[1], edge];
    for (let k = 0; k + 1 < rings.length; k++) quad([at(a, rings[k](a), y), at(a, rings[k + 1](a), y), at(b, rings[k + 1](b), y), at(b, rings[k](b), y)], 0.7);
  }
}

/** Low walls around the hole in the roof, on every side but the one where the stairs arrive. */
function kerbs(shape, y) {
  const { stone, trim } = shape.paints;
  const [from, to] = HOLE;
  const thick = RAIL[1] - RAIL[0];
  const beside = (z) => at(to, z, y).map((v, k) => v + at(to + 90, thick, 0)[k]); // along the far side of the kerb at the last turn
  // The edge of the hole and the far side of the kerbs, point by point: along the well, out to the wall, and back along it.
  const [edge, far] = [[], []];
  for (let turn = from; turn <= to; turn += TURN) {
    edge.push(at(turn, RAIL[1], y));
    far.push(turn < to ? at(turn, RAIL[0], y) : beside(Math.sqrt(RAIL[0] ** 2 - thick ** 2)));
  }
  const last = Math.round((to - 90) / 45) * 45 + 90; // the side of the tower that the last turn meets
  edge.push(at(to, wallAt(to, INSIDE), y));
  far.push(beside((INSIDE + thick - thick * sin(last - to)) / cos(last - to)));
  for (const turn of [112.5, 67.5, from]) {
    edge.push(at(turn, wallAt(turn, INSIDE), y));
    far.push(at(turn, wallAt(turn, INSIDE + thick), y));
  }
  const up = ([x, , z], h) => [x, y + h, z];
  for (let i = 0; i + 1 < edge.length; i++) {
    const [p, q, r, s] = [edge[i], edge[i + 1], far[i + 1], far[i]];
    const low = i <= (to - from) / TURN ? -SLAB : 0; // where the wall does not already reach up to the roof
    shape.quad(up(p, low), up(q, low), up(q, KERB), up(p, KERB), shape.shade(stone, 20 + y, 0.9));
    shape.quad(up(p, KERB), up(q, KERB), up(r, KERB), up(s, KERB), shape.shade(trim, 20 + y));
    shape.quad(up(r, 0), up(s, 0), up(s, KERB), up(r, KERB), shape.shade(stone, 20 + y));
  }
  shape.quad(up(far[0], 0), up(edge[0], 0), up(edge[0], KERB), up(far[0], KERB), shape.shade(trim, 20 + y));
  shape.quad(up(edge.at(-1), 0), up(far.at(-1), 0), up(far.at(-1), KERB), up(edge.at(-1), KERB), shape.shade(trim, 20 + y));
  const [near, wide] = [RAIL[1], wallAt(from, INSIDE)]; // the last riser
  shape.quad(at(from, wide, y - SLAB), at(from, near, y - SLAB), at(from, near, y), at(from, wide, y), shape.shade(trim, 20 + y, 0.82));
}

/** What people stand on and bump into. */
function solids(shape, { foot, top, rise, stair, battle, stands }) {
  const [well, rail] = RAIL;
  const facingTo = (turn, draw) => shape.place([0, 0, 0], turn, draw);
  const middle = (OUTSIDE + INSIDE) / 2;
  shape.solidRound(0, 0, CORNER + 1.6, foot);

  // Its wall, with the doorway in it. The windows are too high above the steps to climb into, and count as wall.
  for (let side = 0; side < 8; side++) {
    facingTo(side * 45, () => {
      const whole = width(OUTSIDE);
      if (side !== 2) return shape.solidBox(0, middle, whole, THICK, top);
      for (const way of [-1, 1]) shape.solidBox((way * (whole / 2 + 1.1)) / 2, middle, whole / 2 - 1.1, THICK, top);
      return shape.upon(foot + 3.4, 0, () => shape.solidBox(0, middle, 2.2, THICK, top));
    });
  }
  for (let i = 1; i < RISERS; i++) {
    facingTo(START - (i - 0.5) * TURN, () => {
      const y = foot + i * rise;
      shape.upon(i > FULL ? y - rise - SLAB : foot, i > FULL ? 0 : 1, () => shape.solidBox(0, (well + INSIDE + 0.4) / 2, 0.74, INSIDE + 0.4 - well, y));
    });
  }
  for (let i = 0; i < RISERS - 1; i += 3) {
    const [a, b] = [START - i * TURN, START - (i + 3) * TURN];
    facingTo((a + b) / 2, () => {
      const low = stair(a) - SLAB;
      shape.upon(Math.max(foot, low), low > foot ? 0 : 1, () => shape.solidBox(0, (well + rail) / 2, 2 * rail * Math.tan(((1.5 * TURN) * Math.PI) / 180), rail - well, Math.min(top, stair(b) + rise + 0.72)));
    });
  }

  // The roof: everything on the far side of the two edges of the hole, and the middle.
  shape.upon(top - SLAB, 0, () => {
    const half = INSIDE + 0.2;
    facingTo(HOLE[1], () => shape.solidBox(half / 2, 0, half, 2 * half, top));
    facingTo(HOLE[0], () => shape.solidBox(-half / 2, 0, half, 2 * half, top));
    shape.solidRound(0, 0, (well + rail) / 2, top);
    const thick = rail - well;
    for (const turn of [69, 90, 111]) facingTo(turn, () => shape.solidBox(0, (well + rail) / 2, 2 * rail * Math.tan((10.5 * Math.PI) / 180), thick, top + KERB));
    facingTo(HOLE[1], () => shape.solidBox(thick / 2, (well + INSIDE + 0.5) / 2, thick, INSIDE + 0.5 - well, top + KERB));
    facingTo(90, () => shape.solidBox(0, INSIDE + thick / 2, width(INSIDE + thick), thick, top + KERB));
    for (const way of [-1, 1]) {
      const [near, end] = [(INSIDE + thick) * Math.tan((13.5 * Math.PI) / 180), width(INSIDE + thick) / 2];
      facingTo(90 + way * 45, () => shape.solidBox((-way * (near + end)) / 2, INSIDE + thick / 2, end - near, thick, top + KERB));
    }
    // The battlements are low, for the view. Yet nobody gets over them, not even by jumping.
    for (let side = 0; side < 8; side++) {
      facingTo(side * 45, () => shape.solidBox(0, OUTSIDE + battle.out - battle.thick / 2, width(OUTSIDE + battle.out), battle.thick, top + KERB));
    }
  });
  if (stands) shape.upon(top, 0, () => shape.solidRound(0, 0, stands.r, top + stands.height));
}
