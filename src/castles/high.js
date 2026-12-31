// The high castle: a dark stronghold on a crag, seen from more than two kilometres away.
//
// Only its outline and its largest shapes can be made out from there, so it is built from a few massive tiers.
// They climb from the left like the ridge of a mountain, up to one great spire, and drop steeply on its right.
//
// Its gate leads onto a terrace high above the land. People can walk in the front court, into the great hall behind the giant
// arches, into the storehouse behind the smithy, down the lane past the guardhouse into the west court, and up the tower at its far side.

import { brazier, firebowl, forge, torch } from './fires.js';
import { lookout } from './lookout.js';
import { arched, banner, block, box, curtain, facing, flagpole, floor, hall, inRow, passage, paving, spire, stairs, tower, wallWith } from './parts.js';
import { beams, bedroll, burningHearth, chest, daylightRoom, feastTable, gridPlane, highSeat, open, openLeaves, pantryShelves, roomWalls, sideboard } from './rooms.js';
import { paint } from './shape.js';
import { anvil, bales, barrel, bench, crate, dummy, logs, rack, sack, target, trough } from './things.js';
import { rect, round, run, wall } from './walls.js';

const STEPS = 20;
const TERRACE = STEPS * 0.42; // height of the gate and the courts behind it, at the top of the steps
const LOOKOUT = [-44, -11]; // the tower people can climb
const LAMP = { r: 1.05, height: 3.2 }; // the great lamp on top of it, which src/things/lamp.js draws
const LOG = [-22, 6.2]; // and a seat in the corner that looks over the valley: PERCH in src/quest/places.js

export const style = {
  seed: 47,
  home: 'later', // when there are people behind its windows
  deep: 25,
  fine: 0.7,
  gate: { y: TERRACE, z: 27.6 },
  paints: {
    stone: paint(0xc9b8a2, 0xa39484, 0.06),
    trim: paint(0xddcfb8, 0xc8b9a4, 0.04),
    roof: paint(0xab5f30, 0x8c4e2c, 0.08),
    floor: paint(0x857a6e, 0x746a61, 0.05),
    paving: paint(0xb3a691, 0x988a78, 0.06),
    wood: paint(0x5f4430, 0x4c3626, 0.12, 0.9),
    iron: paint(0x2f2e33),
    dark: paint(0x17161b, 0x201e25),
    gold: paint(0xd9a441, 0xc98f30),
    badge: paint(0x5c2c1c),
    cloth: paint(0xd29a34, 0xbd8428, 0.05),
  },
};

const battle = { out: 1.2, rise: 1.6, thick: 1, tooth: 2, pitch: 4.4, corbels: 3.2 };

export function draw(shape) {
  outerWard(shape);
  gate(shape);
  approach(shape);
  shape.upon(TERRACE, 30, () => {
    innerWard(shape);
    keep(shape);
    spireTower(shape);
    strongholdHall(shape);
    courts(shape);
  });
}

/** An eight-sided tower with a few large windows: [degrees from the front, height]. */
function octagon(shape, [x, z], r, options, ...windows) {
  shape.place([x, 0, z], 0, () => tower(shape, round(8, r), {
    battle, foot: 1.6, slope: 12, taper: 0.8, ...options,
    openings: windows.map(([degrees, y]) => arched(facing(8, degrees), 0, y, 1.9, 6, { trim: 0.5, depth: 1.4 })),
  }));
}

/** The point that lies `far` metres from a on the way to b. */
const along = (a, b, far) => a.map((v, i) => v + ((b[i] - v) * far) / Math.hypot(b[0] - a[0], b[1] - a[1]));

function outerWard(shape) {
  const [A, B, C, D, E, F] = [[-36, 21], [36, 20], [43.5, -13], [22, -40], [-19, -41], LOOKOUT];
  const [left, right] = [[-13, 26], [13, 26]];
  const side = (a, b, height, options) => curtain(shape, a, b, { height, thick: 4, foot: 1.6, slope: 12, battle, inside: TERRACE - 0.6, ...options });
  side(A, left, 21);
  side(right, B, 21);
  side(B, C, 20);
  side(C, D, 21);
  side(D, E, 21);
  // These two end inside the wall of the tower that people can climb. Their backs are drawn from finer stones.
  for (const [a, b, height] of [[E, along(F, E, 6.7), 23], [along(F, A, 6.7), A, 22]]) {
    const back = run(b, a);
    side(a, b, height, { thick: 3, inside: height });
    shape.upon(TERRACE, 0, () => {
      const at = (u, y, dent = 0) => {
        const [x, z] = along(b, a, u);
        return [x + back.out[0] * (3 - dent), y, z + back.out[1] * (3 - dent)];
      };
      wall(shape, back, at, TERRACE - 0.6, height, { light: 0.85, fine: 1.3 }); // down below the paving, so that no sunlight slips under it
    });
  }

  const reachable = { skirt: TERRACE, exact: true };
  octagon(shape, A, 8.6, { height: 33, ...reachable }, [0, 21], [-90, 21]);
  octagon(shape, B, 8, { height: 28, ...reachable }, [0, 17]);
  octagon(shape, C, 7.8, { height: 35 }, [45, 24]);
  octagon(shape, D, 7.6, { height: 31 }, [180, 20]);
  octagon(shape, E, 7.6, { height: 33 }, [180, 22]);
  shape.place([F[0], 0, F[1]], 0, () => lookout(shape, { foot: TERRACE, top: 43, battle: { ...battle, rise: 0.7, tooth: 0.5, cover: 0.34 }, middle: LAMP, log: LOG }));
  // The parts of the terrace that nobody gets to.
  floor(shape, [[-14.1, -30], [-24.2, 2], [40.1, 2], C, D, E, [-28.2, -30]], TERRACE);
  floor(shape, [[26, 2], [26, 22.4], B, [40.1, 2]], TERRACE);
}

/** The second tier: high walls with giant blind arches between their piers. */
function innerWard(shape) {
  const [A, B, C, D] = [[-26.5, 3], [26.5, 3], [20, -22], [-18, -24]];
  const side = (a, b, height, arches, { openings = [], ...options } = {}) => curtain(shape, a, b, {
    height, thick: 4, from: TERRACE, inside: 22, foot: 0, battle, ...options,
    openings: [...openings, ...inRow(arches, 9.4, { side: 0, u: 0, y: 16, w: 6.6, h: height - 21, arch: 0.4, bends: 3, depth: 1.8, back: wallWith([]) })],
  });
  const portal = arched(0, 0, TERRACE + 0.84, 4.2, 5.4, { bends: 3, trim: 0.6, depth: 2.2, sill: false, back: open });
  side(A, B, 43, 4, { solid: false, openings: [portal] });
  shape.solidBox(-14.3, 1.8, 24.4, 2.4, 43);
  shape.solidBox(14.3, 1.8, 24.4, 2.4, 43);
  side(B, C, 41, 1);
  side(C, D, 42, 2);
  side(D, A, 45, 1, { solid: true });
  const reachable = { from: TERRACE, solid: true, exact: true };
  octagon(shape, A, 8, { height: 57, ...reachable }, [0, 45], [-90, 45]);
  octagon(shape, B, 7.6, { height: 48, ...reachable }, [0, 36]);
  octagon(shape, C, 7.4, { height: 53, from: TERRACE });
  octagon(shape, D, 7.4, { height: 50, ...reachable }, [-90, 38]);
  curtain(shape, [-25.6, -30.3], D, { height: 17, from: TERRACE, foot: 0, thick: 1.6, solid: true }); // shuts the gap behind the west court
}

/** The third tier: a great hall with three tall windows, and a tower at its shoulder. */
function keep(shape) {
  shape.place([-4, 0, -14], 12, () => {
    const windows = inRow(3, 6.6, arched(0, 0, 38, 3.4, 17, { arch: 0.3, bends: 3, trim: 0.8, depth: 2 }));
    tower(shape, rect(29, 23), { height: 60, from: 22, taper: 1, battle, openings: [...windows, ...inRow(2, 7, { ...windows[1], side: 3 })] });
    spire(shape, rect(22, 16), 60.4, 13, { over: 0.4 });
  });
  octagon(shape, [-14, -12], 7.2, { height: 69, from: 22, flag: [14, 9, 4] }, [0, 57], [-90, 57]);
}

/** The tower everyone looks at, with four pinnacles around the foot of its spire. */
function spireTower(shape) {
  octagon(shape, [11, -9.5], 9.2, { height: 71, from: 22, taper: 1 }, [0, 57], [-90, 57], [90, 57]);
  shape.place([11, 0, -9.5], 0, () => {
    spire(shape, round(8, 8.4), 71.2, 29.5, { flare: 0.06, tip: 5, over: 0.4 });
    for (const angle of [45, 135, 225, 315]) {
      const [x, z] = [9 * Math.sin((angle * Math.PI) / 180), 9 * Math.cos((angle * Math.PI) / 180)];
      shape.place([x, 0, z], 0, () => tower(shape, round(6, 1.8), { from: 64, bracket: 4, height: 79, taper: 0, head: 'eaves', roof: 11, tip: 2 }));
    }
  });
}

/** The great stronghold hall behind the front-court dais, lit by its doorway, a burning hearth, and pier torches. */
function strongholdHall(shape) {
  const [w, d, thick, floorY, ceil] = [16.4, 18.2, 1.1, TERRACE + 0.84, TERRACE + 9.2];
  const [iw, id] = [w - 2 * thick, d - 2 * thick];

  // Unseen downward shadow-umbrella above the ceiling so shadow bias cannot leak down from the blind arches above.
  shape.quad([-8.4, ceil + 0.5, -16.5], [8.4, ceil + 0.5, -16.5], [8.4, ceil + 0.5, 2.6], [-8.4, ceil + 0.5, 2.6], shape.shade(shape.paints.dark, ceil + 0.5));

  const first = shape.positions.length / 9;
  shape.place([0, 0, -7.2], 0, () => {
    roomWalls(shape, { w, d, thick, floorY, ceilY: ceil, openings: [arched(0, 0, floorY, 4.2, 5.4, { bends: 3, trim: 0.35 })], tall: 5.2, fine: 0.55 });
    gridPlane(shape, [-iw / 2 - 0.3, iw / 2 + 0.3], [-id / 2, id / 2], floorY, { size: 6.0 });
    gridPlane(shape, [-2.2, 2.2], [id / 2, 10.11], floorY, { size: 2.2 }); // meets the front-court dais at z = +2.91
    gridPlane(shape, [-iw / 2 - 0.7, iw / 2 + 0.7], [-id / 2 - 0.7, id / 2 + 0.7], ceil, { size: 6.0, paint: shape.paints.wood, way: -1, light: 1.05 });
    beams(shape, [-iw / 2 - 0.1, iw / 2 + 0.1], [-5.8, -3.2, 0, 2.8, 5.6], ceil, { thick: 0.44, drop: 0.52 });
    for (const px of [-4.6, 4.6]) {
      for (const pz of [-3.2, 2.8]) {
        box(shape, [px - 0.58, px + 0.58], [floorY - 0.05, floorY + 0.36], [pz - 0.58, pz + 0.58], shape.paints.trim, { light: 0.96 });
        box(shape, [px - 0.48, px + 0.48], [floorY + 0.36, ceil - 0.85], [pz - 0.48, pz + 0.48], shape.paints.stone, { light: 0.94 });
        box(shape, [px - 0.6, px + 0.6], [ceil - 0.85, ceil - 0.48], [pz - 0.6, pz + 0.6], shape.paints.trim, { light: 1.02, under: true });
        shape.solidBox(px, pz, 1.2, 1.2, ceil);
      }
    }
    daylightRoom(shape, first, [{ at: [0, floorY + 2.7, id / 2 + 0.4], facing: [0, -0.18, -1], h: 6.8 }], 0.62);
  });

  shape.upon(floorY, 0, () => shape.place([0, floorY, -7.2], 0, () => {
    shape.place([0, 0, id / 2], 180, () => openLeaves(shape, 4.2, 5.4, { solidTop: 0 }));
    shape.place([0, 0, -id / 2], 0, () => burningHearth(shape, { wide: 3.2, hoodTop: 6.8, fireSize: 0.85 }));
    for (const px of [-4.6, 4.6]) shape.place([px, 2.6, 3.28], 0, () => torch(shape));
    for (const side of [-1, 1]) shape.place([side * (iw / 2), 7.2, -0.2], side * -90, () => banner(shape, 1.9, 4.4));
    shape.place([iw / 2, 0, -0.2], -90, () => highSeat(shape, { solidTop: 2.6 }));
    shape.place([-1.6, 0, -0.2], 0, () => feastTable(shape, 5.0, { solidTop: 2.5, bare: true }));
    shape.place([-4.6, 0, -id / 2], 0, () => chest(shape, { solidTop: 2.5 }));
  }));

  // Shell colliders: floor, side walls, and rear wall.
  shape.solidBox(0, -7.2, w, d, floorY);
  for (const side of [-1, 1]) shape.solidBox(side * (w / 2 - thick / 2), -7.2, thick, d, ceil);
  shape.solidBox(0, -7.2 - d / 2 + thick / 2, w, thick, ceil);
}

/** One sloping block with a giant arch, and a vaulted way through from the gate at the back of it. */
function gate(shape) {
  const way = { u: 0, y: TERRACE, w: 7, h: 10.5, bends: 4, trim: 1, sill: false };
  const gateway = { ...way, side: 0, depth: 1, back: passage({ narrow: 3.4, end: 10.4, wide: 9, high: 12.2, spring: 9 }) };
  const arch = { side: 0, u: 0, y: TERRACE, w: 10.6, h: 19, bends: 5, depth: 2, back: wallWith([gateway, ...inRow(3, 2.3, arched(0, 0, TERRACE + 12.4, 1.1, 4, { arch: 0.5, trim: 0 }))]) };
  shape.place([0, 0, 25], 0, () => {
    tower(shape, rect(27, 14), {
      height: 32, slope: TERRACE, foot: 1, taper: 0, battle, solid: false,
      openings: [arch, { ...way, side: 2, depth: 1.6, back: () => {} }, ...inRow(3, 6, arched(2, 0, TERRACE + 13.5, 1.6, 4.6))],
    });
  });
  // The walls beside the way in, from the front to the back: how far they stand from its middle, and where they end.
  for (const side of [-1, 1]) {
    for (const [from, front, back] of [[5.3, 32, 30], [3.5, 30, 26.6], [4.2, 26.6, 19.6], [3.5, 19.6, 18]]) {
      shape.solidBox((side * (from + 13.5)) / 2, (front + back) / 2, 13.5 - from, front - back, 32);
    }
    shape.solidBox(side * 14, 25, 1, 16, TERRACE); // its sloping foot
    shape.place([side * 9.4, 28, 32], 0, () => banner(shape, 3.6, 15));
  }
}

/** The way up: a long flight of steps between stepped blocks of stone, lined with flags. */
function approach(shape) {
  shape.place([0, 0, 36], 0, () => stairs(shape, 14, TERRACE, STEPS));
  floor(shape, [[-7, 36], [7, 36], [7, 32], [-7, 32]], TERRACE, shape.paints.trim);
  shape.solidBox(0, 32, 14, 8, TERRACE);
  for (const x of [-1, 1]) {
    for (const [wide, front, back, height] of [[5, 54, 47, 5.6], [8, 47, 39.5, 10.4], [11.5, 39.5, 31, 15.6]]) {
      shape.place([x * (7 + wide / 2), 0, (front + back) / 2], 0, () => {
        tower(shape, rect(wide, front - back), { height, foot: 0, taper: 0, head: 'flat' });
        flagpole(shape, height, 9, 5, 2.4);
      });
    }
  }
}

/** What people find on the terrace: the front court with a great fire in it, a lane, and the west court with the way up. */
function courts(shape) {
  // The paving is one piece from the gate to the tower. Where people cannot see it, it runs on under the walls.
  paving(shape,
    [[-4.6, 30], [-4.6, 22.6], [-14, 22.4], [-35, 17.6], [-38.4, 3], [-40.2, -3.6], [-41.1, -4], [-37, -8.1], [-37, -13.9], [-37.6, -15.6], [-25.6, -30]],
    [[4.6, 30], [4.6, 22.6], [14, 22.4], [26, 19.4], [26, 2.2], [-25, 2], [-17, -23.5], [-16.9, -30]],
    TERRACE);
  shape.solidBox(0, 23, 9.5, 12, TERRACE);
  shape.solidBox(-2, 12.25, 70, 20.5, TERRACE);
  shape.solidBox(-27.5, -6.75, 23, 18.5, TERRACE);
  shape.place([-27.8, 0, -18.3], 140.2, () => shape.solidBox(0, 0, 12.5, 22, TERRACE));

  shape.place([0, TERRACE, 0], 0, () => {
    // The great hall behind the giant arches, with its doors shut, and banners on the piers beside them.
    shape.place([0, 0, 4.25], 0, () => block(shape, 6.6, 2.4, 0.84));
    shape.place([0, 0, 5.6], 0, () => stairs(shape, 6.6, 0.84, 2));
    for (const x of [-9.4, 0, 9.4]) shape.place([x, 27, 3], 0, () => banner(shape, 2.2, 15));
    shape.place([0, 0, 10.6], 0, () => firebowl(shape));

    const guardhouse = () => {
      const [w, d, eaves, ridge, thick, floorY, ceil] = [5.6, 10.4, 11.6, 20, 0.75, 0.42, 9.6];
      const [iw, id, shift] = [w - 2 * thick, 8.05, 0.425]; // inner lz in [-3.6, 4.45], clear of gatehouse corner
      const door = arched(3, 2.6, floorY, 1.9, 3.2, { depth: thick, sill: false, back: open });
      const winA = arched(3, 0, 5.2, 1.1, 3.4, { depth: thick, back: open });
      const winB = arched(3, 3, 5.2, 1.1, 3.4, { depth: 0.5 });
      const winGable = arched(0, 0, 5.2, 1.1, 3.4, { depth: thick, back: open });
      const closedWin = arched(3, -3, 5.2, 1.1, 3.4, { depth: 0.5 });
      hall(shape, w, d, { eaves, ridge, solid: false, openings: [door, winA, winB, winGable, closedWin] });
      box(shape, [-w / 2 - 0.55, -w / 2], [-0.1, 0.21], [1.55, 3.65], shape.paints.trim, { light: 1.02 });
      shape.solidBox(-w / 2 - 0.275, 2.6, 0.55, 2.1, 0.21);
      const first = shape.positions.length / 9;
      shape.place([0, 0, shift], 0, () => {
        const roomOpenings = [
          { ...door, u: 2.6 - shift },
          { ...winA, u: 0 - shift },
          winGable,
        ];
        roomWalls(shape, { w, d: id + 2 * thick, thick, floorY, ceilY: ceil, openings: roomOpenings, tall: 5.2, fine: 0.55 });
        gridPlane(shape, [-iw / 2 - 0.3, iw / 2 + 0.3], [-id / 2, id / 2], floorY, { size: 5.4 });
        gridPlane(shape, [-w / 2 - 0.02, -iw / 2], [1.65 - shift, 3.55 - shift], floorY, { size: 1.6 });
        gridPlane(shape, [-iw / 2 - 0.55, iw / 2 + 0.55], [-id / 2 - 0.55, id / 2 + 0.55], ceil, { size: 5.4, paint: shape.paints.wood, way: -1, light: 1.05 });
        beams(shape, [-iw / 2 - 0.1, iw / 2 + 0.1], [-2.0, 2.0], ceil, { thick: 0.36, drop: 0.44 });
        daylightRoom(shape, first, [
          { at: [-iw / 2 - 0.35, floorY + 1.6, 2.6 - shift], facing: [1, -0.25, 0], h: 3.6 },
          { at: [-iw / 2 - 0.35, 6.9, -shift], facing: [1, -0.4, 0], h: 3.8 },
          { at: [0, 6.9, id / 2 + 0.35], facing: [0, -0.4, -1], h: 3.8 },
        ], 0.72);
      });
      shape.upon(floorY, 0, () => shape.place([0, floorY, 0], 0, () => {
        const c0 = shape.colliders.length;
        shape.place([iw / 2, 0, 1.2], -90, () => rack(shape));
        shape.place([iw / 2 - 0.3, 0, -1.8], -90, () => bench(shape));
        shape.colliders.length = c0;
        shape.solidBox(iw / 2 - 0.38, -0.1, 0.76, 5.6, 2.5);
        for (const bx of [-1.52, -0.48]) shape.place([bx, 0, -3.6], 0, () => bedroll(shape, shape.paints.cloth));
        shape.solidBox(-1.025, -2.62, 2.05, 1.96, 2.5);
        shape.place([-1.43, 0, 4.45], 180, () => chest(shape, { solidTop: 2.5 }));
      }));
      shape.solidBox(0, 0, w, d, floorY);
      shape.solidBox(w / 2 - thick / 2, 0, thick, d, ceil);
      shape.solidBox(0, 4.825, w, thick, ceil);
      shape.solidBox(0, -4.4, w, 1.6, ceil);
      shape.solidBox(-w / 2 + thick / 2, -0.975, thick, 5.25, ceil);
      shape.solidBox(-w / 2 + thick / 2, 4.375, thick, 1.65, ceil);
    };

    const storehouse = () => {
      const [w, d, eaves, ridge, thick, floorY, ceil] = [7, 14, 12.1, 21.6, 0.95, 0.42, 10.2];
      const [iw, id, shift] = [w - 2 * thick, 7.7, -2.2]; // inner lz in [-6.05, 1.65], clear of octagon B
      const door = arched(2, 0, floorY, 1.9, 3.2, { depth: thick, sill: false, back: open });
      const clerestory = inRow(2, 3, arched(2, 0, 5.4, 1.2, 3.8));
      const flankOpen = [arched(1, 3.6, 1.8, 1.3, 2.6, { depth: thick, back: open })];
      const closedFlank = inRow(3, 3.6, arched(1, 0, 5.4, 1.2, 3.8));
      hall(shape, w, d, { eaves, ridge, solid: false, openings: [door, ...clerestory, ...flankOpen, ...closedFlank] });
      box(shape, [-1.15, 1.15], [-0.1, 0.21], [-d / 2 - 0.55, -d / 2], shape.paints.trim, { light: 1.02 });
      shape.solidBox(0, -d / 2 - 0.275, 2.3, 0.55, 0.21);
      const first = shape.positions.length / 9;
      shape.place([0, 0, shift], 0, () => {
        const roomOpenings = [door, ...flankOpen.map((o) => ({ ...o, u: o.u + shift }))];
        roomWalls(shape, { w, d: id + 2 * thick, thick, floorY, ceilY: ceil, openings: roomOpenings, tall: 5.2, fine: 0.55 });
        gridPlane(shape, [-iw / 2 - 0.3, iw / 2 + 0.3], [-id / 2, id / 2], floorY, { size: 5.4 });
        gridPlane(shape, [-1.0, 1.0], [-d / 2 - 0.02 - shift, -id / 2], floorY, { size: 1.6 });
        gridPlane(shape, [-iw / 2 - 0.6, iw / 2 + 0.6], [-id / 2 - 0.6, id / 2 + 0.6], ceil, { size: 5.4, paint: shape.paints.wood, way: -1, light: 1.05 });
        beams(shape, [-iw / 2 - 0.1, iw / 2 + 0.1], [-2.0, 2.0], ceil, { thick: 0.38, drop: 0.46 });
        daylightRoom(shape, first, [
          { at: [0, floorY + 1.6, -id / 2 - 0.35], facing: [0, -0.22, 1], h: 3.6 },
          { at: [iw / 2 + 0.35, 3.1, -3.6 - shift], facing: [-1, -0.28, 0], h: 3.2 },
        ], 0.72);
      });
      shape.upon(floorY, 0, () => shape.place([0, floorY, 0], 0, () => {
        shape.place([0, 0, -6.05], 0, () => openLeaves(shape, 1.9, 3.2, { solidTop: 0 }));
        shape.place([-iw / 2, 0, -2.2], 90, () => pantryShelves(shape, 3.8, { solidTop: 2.5, bare: true }));
        shape.place([iw / 2, 0, -2.4], -90, () => sideboard(shape, { solidTop: 2.5 }));
        const c0 = shape.colliders.length;
        shape.place([-1.75, 0, 1.08], 0, () => barrel(shape));
        shape.place([-0.55, 0, 1.05], 6, () => crate(shape, 1.0));
        shape.place([-0.55, 1.0, 1.05], -18, () => crate(shape, 0.68));
        shape.place([0.65, 0, 1.12], 32, () => sack(shape));
        shape.place([1.45, 0, 1.1], -15, () => sack(shape));
        shape.colliders.length = c0;
        shape.solidBox(0, 1.075, iw, 1.15, 2.5);
      }));
      shape.solidBox(0, 0, w, d, floorY);
      for (const side of [-1, 1]) shape.solidBox(side * (w / 2 - thick / 2), 0, thick, d, ceil);
      shape.solidBox(0, 4.325, w, 5.35, ceil);
      shape.solidBox(-2.225, -d / 2 + (thick + 0.16) / 2, 2.55, thick + 0.16, ceil);
      shape.solidBox(2.225, -d / 2 + (thick + 0.16) / 2, 2.55, thick + 0.16, ceil);
    };

    shape.place([-18, 0, 17.45], -102, guardhouse);
    shape.place([25, 0, 14.6], 104, storehouse);

    for (const [x, z] of [[-34.6, -8.4], [-34.6, -13.6], [-17.2, 13.6]]) shape.place([x, 0, z], 0, () => brazier(shape));
    // A torch where the lane turns, and a banner over the door, show the way to the tower.
    shape.place([-35.5, 2.6, 10.6], 104, () => torch(shape));
    shape.place([LOOKOUT[0] + 7.76, 15.4, LOOKOUT[1]], 90, () => banner(shape, 2.4, 9));
    furnish(shape);
  });
}

/** The smithy and the stores in the front court, and the training ground in the west court. */
function furnish(shape) {
  const put = (x, z, turn, thing, ...how) => shape.place([x, 0, z], turn, () => thing(shape, ...how));
  put(13.4, 3, 0, forge);
  put(11.2, 6.2, 25, anvil);
  put(16.6, 5, 78, trough);
  put(10.7, 3.7, 0, barrel);
  for (const [x, z] of [[17.3, 20.7], [16.2, 21], [17.6, 19.6]]) put(x, z, x * 40, barrel);
  put(14.6, 20.8, 8, crate, 1);
  shape.place([14.5, 1, 20.8], 35, () => crate(shape, 0.65));
  put(14.7, 19.5, 50, sack);
  put(-12.6, 3.65, 0, logs);
  put(-7.6, 3.5, 0, bench);

  const right = -107.5; // the way the wall on the right side of the west court faces
  put(-22.75, -10.2, right, rack);
  put(-20.5, -16.9, right, bench);
  put(-24, -24.6, -12, target);
  put(-27.1, -21.9, -20, target);
  put(-25.6, -12.6, -70, dummy);
  put(-26.6, -16, -95, dummy);
  put(-36.4, -18.4, 120, bales);
}
