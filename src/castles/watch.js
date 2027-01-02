// The watch castle: a wind-braced granite fortress guarding the high tarn beyond the northern pass.
//
// Built compact and stout against mountain gales: battered walls, four corner towers, a roofed gatehouse facing east
// across the tarn, a wall-walk on the back curtain, a warm watch hall with a burning hearth, and a warden's chamber.

import { arched, banner, box, chimney, curtain, facing, flight, floor, hall, inRow, passage, slit, stairs, tower, wallWith } from './parts.js';
import { beams, bedstead, burningHearth, chest, daylightRoom, feastTable, gridPlane, highSeat, open, openLeaves, roomWalls, sideboard } from './rooms.js';
import { paint } from './shape.js';
import { barrel, bench, crate, kerb, logs, rack, sack } from './things.js';
import { round } from './walls.js';

export const style = {
  seed: 61,
  home: 'later', // people return to light its windows once the great lamp burns
  deep: 10,
  fine: 0.85,
  gate: { y: 0, z: 26 },
  paints: {
    stone: paint(0x9d9f9f, 0x82868b, 0.06), // cool alpine granite
    trim: paint(0xc4c1b7, 0xaea99f, 0.04),
    roof: paint(0x3f4c59, 0x333f4a, 0.08), // dark mountain slate
    floor: paint(0x88847c, 0x76726b, 0.05),
    wood: paint(0x8b5d3b, 0x724a2f, 0.12, 0.9), // warm mountain larch
    iron: paint(0x323338),
    dark: paint(0x1b1c22, 0x24262e),
    gold: paint(0xd4a24a, 0xc08c34),
    badge: paint(0xcf9b3a, 0xb8862e),
    cloth: paint(0x2f5e56, 0x264e47, 0.05), // deep pine green
  },
};

export function draw(shape) {
  walls(shape);
  gatehouse(shape);
  keep(shape);
  watchHall(shape);
  wardensChamber(shape);
  furnish(shape);
}

/** A stout four-sided curtain ring with corner towers, battlements, and steps up to the east-looking rear wall walk. */
function walls(shape) {
  const [SW, SE, NE, NW] = [[-28, 25], [28, 25], [29, -24], [-29, -24]];
  const side = (a, b, height, piers, slits, gap, battle) => curtain(shape, a, b, { height, thick: 3.2, foot: 1.1, slope: 5, piers, battle, ledges: [height - 3.6], openings: inRow(slits, gap, slit(0, 0, 5.1)) });

  side(SW, [-6, 25], 11.5, 0, 2, 7.5);
  side([6, 25], SE, 11.5, 0, 2, 7.5);
  side(SE, NE, 12, 2, 3, 10);
  // Walkable rear wall looking out across the high tarn towards the pass.
  side(NE, NW, 12, 2, 3, 11, { rise: 0.8, tooth: 0.7 });
  side(NW, SW, 12, 2, 3, 10);

  // Flight up to the walk on the back wall (landing overlaps the curtain top; bottom step sits in open yard clear of NE tower).
  shape.place([-1.5, 0, -19.8], 90, () => flight(shape, 2.2, 12, 29, { tread: 0.64 }));

  const drum = ([x, z], r, options, ...slits) => shape.place([x, 0, z], 0, () => {
    tower(shape, round(10, r), { foot: 1.1, slope: 5, taper: 0.45, ...options, openings: slits.map(([degrees, y]) => slit(facing(10, degrees), 0, y)) });
  });
  drum(SW, 5.4, { height: 22, ledges: [11.5], head: 'capped', roof: 12, tip: 2.2 }, [0, 15.5], [-72, 15.5], [-36, 5.5]);
  drum(SE, 5.4, { height: 20, ledges: [11.5], head: 'eaves', roof: 11, tip: 2.0 }, [0, 14.5], [72, 14.5], [36, 5.5]);
  drum(NE, 5.2, { height: 24, ledges: [12], flag: [8, 5, 2.2] }, [108, 17], [180, 17], [72, 6]);
  drum(NW, 5.6, { height: 26, ledges: [12, 19], head: 'eaves', roof: 13, tip: 2.4 }, [-108, 20], [180, 20], [-72, 6]);
}

/** Two battered gate drums flanking a deep vaulted entrance straight into the yard. */
function gatehouse(shape) {
  const way = { u: 0, y: 0, w: 5.4, h: 7.4, bends: 4, trim: 0.65 };
  const gateway = { ...way, side: 0, depth: 1.0, back: passage({ narrow: 5.4, end: 11.4, wide: 7.2, high: 8.8, spring: 6.6 }) };
  const archway = { side: 0, u: 0, y: 0, w: 7.2, h: 14.5, bends: 4, depth: 1.2, back: wallWith([gateway, ...inRow(2, 2.5, arched(0, 0, 9.6, 1.1, 2.8))]) };
  curtain(shape, [-6.4, 28], [6.4, 28], { height: 17.5, foot: 0, thick: 4.2, openings: [archway], inside: 16, solid: false });
  shape.place([0, 0, 20.5], 0, () => {
    tower(shape, [[-6.2, 5.4], [6.2, 5.4], [6.2, -5.4], [-6.2, -5.4]], {
      height: 16.5, foot: 0, taper: 0, fine: 0.8, head: 'eaves', roof: 9, solid: false,
      openings: [
        arched(1, 0, 10.6, 1.3, 3), arched(3, 0, 10.6, 1.3, 3),
        { ...way, side: 0, w: 5.8, h: 7.8, trim: 0, depth: 0, back: () => {} },
        { ...way, side: 2, depth: 1.4, back: () => {} },
        ...inRow(2, 3, arched(2, 0, 10.4, 1.2, 3)),
      ],
    });
  });
  for (const x of [-4.2, 4.2]) shape.place([x, 14.2, 15.1], 180, () => banner(shape, 1.6, 6.2));
  // Side walls of the open gate passage.
  for (const side of [-1, 1]) {
    for (const [from, front, back] of [[3.6, 28, 26.8], [2.7, 26.8, 21.8], [3.4, 21.8, 16.6], [2.7, 16.6, 15.1]]) {
      shape.solidBox((side * (from + 6.4)) / 2, (front + back) / 2, 6.4 - from, front - back, 25);
    }
  }
  for (const [x, height] of [[-9.6, 23], [9.6, 21.5]]) {
    shape.place([x, 0, 25.4], 0, () => {
      tower(shape, round(10, 5.2), {
        height, foot: 1.0, slope: 5, taper: 0.4, ledges: [11.5], flag: x < 0 ? [8, 5, 2.2] : undefined,
        openings: [[0, 5.3], [Math.sign(-x) * 36, 5.3], [0, 16.5], [Math.sign(x) * 72, 13.2]].map(([degrees, y]) => slit(facing(10, degrees), 0, y)),
      });
      shape.place([0, 15.5, 5.4], 0, () => banner(shape, 2.2, 8.4));
    });
  }
}

/** The tall alpine watch-tower rising to ~54 m behind the halls on the north side. */
function keep(shape) {
  shape.place([-16, 0, -9], 0, () => {
    tower(shape, [[-8.6, 7.6], [8.6, 7.6], [8.6, -7.6], [-8.6, -7.6]], {
      height: 34, foot: 1.3, slope: 6, taper: 0.7, fine: 0.75, ledges: [14, 24.5], head: 'capped', roof: 13.5, tip: 2.0, flag: [4.5, 4.8, 2.1],
      openings: [
        ...inRow(2, 4.6, arched(0, 0, 16.5, 1.4, 3.8)),
        ...inRow(2, 4.6, arched(2, 0, 16.5, 1.4, 3.8)),
        ...inRow(2, 4.2, arched(1, 0, 26.2, 1.5, 4.2)),
        ...inRow(2, 4.2, arched(3, 0, 26.2, 1.5, 4.2)),
        ...inRow(2, 4.4, arched(0, 0, 26.2, 1.5, 4.2)),
        ...inRow(2, 4.4, arched(2, 0, 26.2, 1.5, 4.2)),
        slit(1, 0, 9), slit(3, 0, 9),
      ],
    });
    shape.place([4.6, 34.4, 0], 0, () => chimney(shape, 1.8, 1.8, -10, 4.2));
  });
}

/** Walkable watch hall on the right (south-facing inside the yard) with eye-level windows and a warm burning hearth. */
function watchHall(shape) {
  const [w, d, eaves, ridge, thick, floorY, ceil] = [12, 16, 9.6, 16.8, 0.9, 0.24, 7.2];
  const [iw, id] = [w - 2 * thick, d - 2 * thick];
  shape.place([15.5, 0, 1.5], -90, () => {
    const door = arched(0, 0, floorY, 2.2, 3.5, { depth: thick, sill: false, back: open });
    const winA = arched(1, -3.4, 1.7, 1.3, 2.8, { depth: thick, back: open });
    const winB = arched(1, 3.4, 1.7, 1.3, 2.8, { depth: thick, back: open });
    const gableWin = arched(0, 0, 5.4, 1.4, 2.8, { depth: 0.45 });
    const backWin = arched(2, 0, 5.4, 1.4, 2.8, { depth: 0.45 });
    const highWin = [...inRow(2, 5.2, arched(3, 0, 5.2, 1.2, 2.6))];
    hall(shape, w, d, { eaves, ridge, solid: false, openings: [door, winA, winB, gableWin, backWin, ...highWin] });
    shape.place([-3.6, 0, -3.4], 0, () => chimney(shape, 1.6, 1.6, ridge - 2, ridge + 2.8));

    // Entry threshold slab flush across the doorway gap.
    box(shape, [-1.3, 1.3], [-0.1, floorY], [d / 2 - 0.1, d / 2 + 0.55], shape.paints.trim, { light: 1.04 });
    shape.solidBox(0, d / 2 + 0.22, 2.6, 0.65, floorY);

    const first = shape.positions.length / 9;
    roomWalls(shape, { w, d, thick, floorY, ceilY: ceil, openings: [door, winA, winB], tall: 3.8, fine: 0.65 });
    gridPlane(shape, [-iw / 2 - 0.25, iw / 2 + 0.25], [-id / 2 - 0.25, id / 2 + 0.25], floorY, { size: 3.6 });
    gridPlane(shape, [-1.2, 1.2], [id / 2, d / 2 + 0.04], floorY, { size: 1.4 });
    gridPlane(shape, [-iw / 2 - 0.4, iw / 2 + 0.4], [-id / 2 - 0.4, id / 2 + 0.4], ceil, { size: 3.8, paint: shape.paints.wood, way: -1, light: 1.08 });
    beams(shape, [-iw / 2 - 0.1, iw / 2 + 0.1], [-4.2, -1.4, 1.4, 4.2], ceil, { thick: 0.34, drop: 0.42 });
    daylightRoom(shape, first, [
      { at: [0, floorY + 1.6, id / 2 + 0.35], facing: [0, -0.22, -1], h: 3.8 },
      { at: [iw / 2 + 0.35, 3.0, -3.4], facing: [-1, -0.28, 0], h: 3.2 },
      { at: [iw / 2 + 0.35, 3.0, 3.4], facing: [-1, -0.28, 0], h: 3.2 },
    ], 0.72);

    shape.upon(floorY, 0, () => shape.place([0, floorY, 0], 0, () => {
      shape.place([0, 0, id / 2], 180, () => openLeaves(shape, 2.2, 3.5, { solidTop: 0 }));
      shape.place([0, 0, -id / 2], 0, () => burningHearth(shape, { wide: 2.8, hoodTop: ceil - floorY + 0.06, fireSize: 0.8 }));
      shape.place([0, 0, -1.2], 0, () => feastTable(shape, 5.4, { solidTop: 2.5 }));
      shape.place([-iw / 2, 0, 2.0], 90, () => sideboard(shape, { solidTop: 2.5 }));
      shape.place([iw / 2, 0, 0], -90, () => highSeat(shape, { solidTop: 2.5 }));
      const b0 = shape.colliders.length;
      shape.place([-iw / 2, 0, -3.4], 90, () => bench(shape));
      shape.colliders.length = b0;
      shape.solidBox(-iw / 2 + 0.24, -3.4, 0.48, 2.1, 2.5);
    }));

    // Colliders: floor, walls (split around open front door), leaving interior unobstructed.
    shape.solidBox(0, 0, w, d, floorY);
    for (const sx of [-1, 1]) shape.solidBox(sx * (w / 2 - thick / 2), 0, thick, d, ceil);
    shape.solidBox(0, -d / 2 + thick / 2, w, thick, ceil);
    shape.solidBox(-3.55, d / 2 - thick / 2, 4.9, thick, ceil);
    shape.solidBox(3.55, d / 2 - thick / 2, 4.9, thick, ceil);
  });
}

/** Walkable warden's chamber and armoury on the left of the yard, with warm timber floor (`wood` surface for M9 footsteps). */
function wardensChamber(shape) {
  const [w, d, eaves, ridge, thick, floorY, ceil] = [9, 12, 8.6, 14.4, 0.85, 0.24, 6.4];
  const [iw, id] = [w - 2 * thick, d - 2 * thick];
  shape.place([-13.5, 0, 7.5], 90, () => {
    const door = arched(0, 0, floorY, 2.0, 3.3, { depth: thick, sill: false, back: open });
    const winL = arched(3, 0, 1.7, 1.2, 2.7, { depth: thick, back: open });
    const winR = arched(1, 0, 1.7, 1.2, 2.7, { depth: thick, back: open });
    const gableWin = arched(0, 0, 5.0, 1.2, 2.6, { depth: 0.45 });
    hall(shape, w, d, { eaves, ridge, solid: false, openings: [door, winL, winR, gableWin] });

    box(shape, [-1.2, 1.2], [-0.1, floorY], [d / 2 - 0.1, d / 2 + 0.5], shape.paints.trim, { light: 1.04 });
    shape.solidBox(0, d / 2 + 0.2, 2.4, 0.6, floorY);

    const first = shape.positions.length / 9;
    roomWalls(shape, { w, d, thick, floorY, ceilY: ceil, openings: [door, winL, winR], tall: 3.6, fine: 0.65 });
    gridPlane(shape, [-iw / 2 - 0.25, iw / 2 + 0.25], [-id / 2 - 0.25, id / 2 + 0.25], floorY, { size: 2.8, paint: shape.paints.wood, light: 1.2 });
    gridPlane(shape, [-1.1, 1.1], [id / 2, d / 2 + 0.04], floorY, { size: 1.4, paint: shape.paints.wood, light: 1.18 });
    gridPlane(shape, [-iw / 2 - 0.4, iw / 2 + 0.4], [-id / 2 - 0.4, id / 2 + 0.4], ceil, { size: 3.4, paint: shape.paints.wood, way: -1, light: 1.05 });
    beams(shape, [-iw / 2 - 0.1, iw / 2 + 0.1], [-2.8, 0, 2.8], ceil, { thick: 0.32, drop: 0.4 });
    daylightRoom(shape, first, [
      { at: [0, floorY + 1.5, id / 2 + 0.3], facing: [0, -0.22, -1], h: 3.5 },
      { at: [-iw / 2 - 0.3, 2.9, 0], facing: [1, -0.28, 0], h: 3.0 },
      { at: [iw / 2 + 0.3, 2.9, 0], facing: [-1, -0.28, 0], h: 3.0 },
    ], 0.72);

    shape.upon(floorY, 0, () => shape.place([0, floorY, 0], 0, () => {
      shape.place([0, 0, id / 2], 180, () => openLeaves(shape, 2.0, 3.3, { solidTop: 0 }));
      shape.place([-1.1, 0, -id / 2], 0, () => bedstead(shape, { quilt: shape.paints.cloth, solidTop: 2.5 }));
      shape.place([2.2, 0, -id / 2], 0, () => chest(shape, { solidTop: 2.5 }));
      const c0 = shape.colliders.length;
      shape.place([iw / 2, 0, 1.4], -90, () => rack(shape));
      shape.colliders.length = c0;
      shape.solidBox(iw / 2 - 0.36, 1.4, 0.72, 2.6, 2.5);
    }));

    shape.solidBox(0, 0, w, d, floorY, 'wood');
    for (const sx of [-1, 1]) shape.solidBox(sx * (w / 2 - thick / 2), 0, thick, d, ceil);
    shape.solidBox(0, -d / 2 + thick / 2, w, thick, ceil);
    shape.solidBox(-2.75, d / 2 - thick / 2, 3.5, thick, ceil);
    shape.solidBox(2.75, d / 2 - thick / 2, 3.5, thick, ceil);
  });
}

/** Alpine yard supplies: stacked pine logs, crates, barrels, and a tree kerb. */
function furnish(shape) {
  const put = (x, z, turn, thing, ...how) => shape.place([x, 0, z], turn, () => thing(shape, ...how));
  put(19.5, 16.5, 180, logs);
  put(22.4, 15.6, 12, barrel);
  put(23.2, 14.5, -20, barrel);
  put(21.5, 13.8, 10, crate, 0.9);
  put(22.5, 12.6, 35, sack);
  put(6.4, -14.2, 0, kerb);
}
