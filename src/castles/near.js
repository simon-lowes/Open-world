// The near castle: a sturdy old border fortress of warm honey-grey stone.

import { arched, banner, block, box, chimney, curtain, facing, flight, floor, halfDoor, hall, inRow, leaves, ledge, passage, slit, spire, stairs, tower, wallWith } from './parts.js';
import { leekcrate, wardrobe } from './refuge.js';
import { beams, bedstead, chamberHearth, chest, daylightRoom, feastTable, gridPlane, hallHearth, kitchenHearth, open, openLeaves, pantryShelves, partition, roomWalls, sideboard, workTable, writingTable } from './rooms.js';
import { paint } from './shape.js';
import { bales, barrel, bench, cart, crate, dummy, kerb, logs, rack, sack, stall, trough, well } from './things.js';
import { rect, ring, round, sweep } from './walls.js';

export const style = {
  seed: 11,
  home: 'later', // when there are people behind its windows
  deep: 8,
  fine: 0.9,
  gate: { y: 0, z: 31 },
  paints: {
    stone: paint(0xc4a97c, 0xa4977e, 0.05),
    trim: paint(0xdac9a4, 0xc8b68f, 0.04),
    roof: paint(0x5a6270, 0x6b6f77, 0.08),
    floor: paint(0x9c8a6c, 0x8a7c66, 0.05),
    wood: paint(0x7a5638, 0x65452e, 0.12, 0.9),
    iron: paint(0x35343a),
    dark: paint(0x1d1b1f, 0x25232a),
    gold: paint(0xd9a441, 0xc98f30),
    badge: paint(0xd9a441, 0xc98f30),
    cloth: paint(0x8a1f2a, 0x741a26, 0.05),
  },
};

export function draw(shape) {
  walls(shape);
  gatehouse(shape);
  shape.place([-12, 0, -11], 14, () => keep(shape));
  shape.place([21, 0, -5], -12, () => greatHall(shape));
  houses(shape);
  furnish(shape);
}

/** An uneven ring of walls with a round tower at every corner. */
function walls(shape) {
  const [A, B, C, D, E, F] = [[-32.5, 25.5], [32, 27], [41.3, -8], [17, -39], [-22, -37], [-42, -8]];
  const side = (a, b, height, piers, slits, gap, battle) => curtain(shape, a, b, { height, piers, battle, ledges: [height - 4], openings: inRow(slits, gap, slit(0, 0, 4)) });
  side(A, [-6, 27.5], 12.5, 0, 2, 7);
  side([6, 27.5], B, 12.5, 0, 2, 7);
  side(B, C, 12.5, 2, 3, 9);
  side(C, D, 13.5, 2, 3, 10);
  side(D, E, 13, 2, 3, 10, { rise: 0.75, tooth: 0.65 }); // people can walk on this one: low enough to look over, too high to jump over
  side(E, F, 13.5, 2, 3, 9);
  side(F, A, 12.5, 2, 3, 9);

  // Steps along the inside of the back wall, up to the walk on top of it.
  shape.place([-10.88, 0, -33.47], 92.94, () => flight(shape, 2.2, 13, 31));

  const drum = ([x, z], r, options, ...slits) => shape.place([x, 0, z], 0, () => {
    tower(shape, round(12, r), { ...options, openings: slits.map(([degrees, y]) => slit(facing(12, degrees), 0, y)) });
  });
  drum(A, 6.2, { height: 22, ledges: [12.5], head: 'capped', roof: 14, tip: 2.6 }, [-30, 6], [30, 6], [0, 15.5], [-60, 15.5]);
  drum(B, 5.6, { height: 18.5, ledges: [11.5], flag: [9, 5.5, 2.4] }, [0, 5], [-30, 13.5], [30, 13.5]);
  drum(C, 5.2, { height: 20, ledges: [12], head: 'timber', roof: 12, tip: 2.4 }, [0, 14.5], [90, 6], [60, 14.5]);
  drum(D, 5.4, { height: 33, ledges: [14, 24], head: 'eaves', roof: 16, tip: 3 }, [0, 27], [90, 27], [180, 27]);
  drum(E, 5, { height: 21, ledges: [12], flag: [9, 5.5, 2.4] }, [-120, 15]);
  drum(F, 5.2, { height: 24, ledges: [13], head: 'capped', roof: 12, tip: 2.4 }, [0, 16.5], [-90, 16.5], [-60, 6]);
}

/** Two great drums with the gate set deep between them, and a roofed block behind that the way in leads through. */
function gatehouse(shape) {
  const way = { u: 0, y: 0, w: 5.6, h: 7.6, bends: 4, trim: 0.7 };
  const gateway = { ...way, side: 0, depth: 1, back: passage({ narrow: 5.6, end: 12, wide: 7.4, high: 9.2, spring: 7 }) };
  const archway = { side: 0, u: 0, y: 0, w: 7.4, h: 16, bends: 4, depth: 1.4, back: wallWith([gateway, ...inRow(2, 2.6, arched(0, 0, 10, 1.1, 3))]) };
  curtain(shape, [-6.5, 34], [6.5, 34], { height: 20, foot: 0, thick: 4.4, openings: [archway], inside: 18, solid: false });
  shape.place([0, 0, 24.5], 0, () => {
    tower(shape, rect(13, 11), {
      height: 18.5, foot: 0, taper: 0, fine: 0.7, head: 'eaves', roof: 10.5, solid: false,
      openings: [
        arched(1, 0, 12, 1.4, 3.4), arched(3, 0, 12, 1.4, 3.4),
        { ...way, side: 0, w: 6, h: 8, trim: 0, depth: 0, back: () => {} }, // only lets the passage through
        { ...way, side: 2, depth: 1.6, back: () => {} },
        ...inRow(2, 3, arched(2, 0, 11, 1.3, 3.4)),
      ],
    });
  });
  for (const x of [-4.4, 4.4]) shape.place([x, 16.2, 19], 180, () => banner(shape, 1.8, 7));
  // The walls beside the way in, from the arch in front to the one behind: how far they stand from its middle, and where they end.
  for (const side of [-1, 1]) {
    for (const [from, front, back] of [[3.7, 34, 32.6], [2.8, 32.6, 27], [3.4, 27, 20.6], [2.8, 20.6, 19]]) {
      shape.solidBox((side * (from + 6.5)) / 2, (front + back) / 2, 6.5 - from, front - back, 29);
    }
  }
  for (const [x, height] of [[-10, 27], [10, 25]]) {
    shape.place([x, 0, 31], 0, () => {
      tower(shape, round(12, 5.9), {
        height, ledges: [11.5], flag: x < 0 ? [9, 5.5, 2.4] : undefined,
        openings: [[0, 4.5], [Math.sign(-x) * 30, 4.5], [0, 20.5], [Math.sign(x) * 60, 14]].map(([degrees, y]) => slit(facing(12, degrees), 0, y)),
      });
      shape.place([0, 19, 6.1], 0, () => banner(shape, 2.8, 10.5));
    });
  }
}

/** The old keep: one square block with a turret at each corner, and a hipped roof behind the battlements. Its front steps open into a bedroom chamber. */
function keep(shape) {
  const [x, z, turret] = [12.8, 11.3, 6.4]; // half its width and depth, and how wide the turrets are
  const [u, w] = [x - turret, z - turret];
  const [fx, fz] = [x - 1.3, z - 1.3]; // the walls between the turrets stand back a little
  const quarter = [[-x, z], [-u, z], [-u, fz], [u, fz], [u, z], [x, z], [x, w], [fx, w], [fx, -w], [x, -w]];
  const outline = [...quarter, ...quarter.map(([a, b]) => [-a, -b])];
  const [foot, sill] = [1.2, 7 * 0.42]; // how far its base spreads at the ground, and how high that is: up to its door
  const [top, thick, ceil] = [40, 1.4, 8.35];
  const pierced = [
    arched(2, 0, sill, 3, 4.6, { trim: 0.6, bends: 3, depth: thick, sill: false, back: open }),
    ...inRow(2, 5.2, arched(12, 0, sill + 1.35, 1.5, 3.3, { trim: 0.4, depth: thick, back: open })),
  ];
  sweep(shape, ring(outline), [[-shape.deep, (foot * (sill + shape.deep)) / sill], [sill, 0], ...ledge(17, 0, shape.paints.trim), ...ledge(29, 0, shape.paints.trim), [top - 0.6, 0]], {
    fine: 0.7,
    openings: [
      ...pierced,
      ...inRow(2, 7.6, arched(2, 0, 9, 1.2, 3.4)),
      ...inRow(3, 3.6, arched(2, 0, 20, 1.6, 4.4)), ...inRow(2, 4.4, arched(2, 0, 31.4, 2, 5)),
      arched(7, 0, 31.4, 2, 5), arched(17, 0, 31.4, 2, 5), slit(19, 0, 22),
    ],
  });
  for (const [a, b] of [[[-u, fz], [u, fz]], [[fx, w], [fx, -w]], [[u, -fz], [-u, -fz]], [[-fx, -w], [-fx, w]]]) curtain(shape, a, b, { height: top, from: top - 0.6, thick: 1.4 });
  for (const [sx, sz, height, head] of [[-1, 1, 46, 'open'], [1, 1, 49, 'eaves'], [1, -1, 44.5, 'open'], [-1, -1, 47.5, 'open']]) {
    shape.place([sx * (x - turret / 2), 0, sz * (z - turret / 2)], 0, () => tower(shape, rect(turret, turret), {
      from: top - 0.6, height, taper: 0, head, roof: 9.6, tip: 2.6, fine: 0.7, flag: sx < 0 && sz > 0 ? [9, 6.5, 2.8] : undefined, openings: [slit(0, 0, 41), slit(3, 0, 41)],
    }));
  }
  for (const sx of [-1, 1]) shape.place([sx * (x - turret / 2), 38.5, z + 0.35], 0, () => banner(shape, 3, 15));
  floor(shape, rect(fx * 2, fz * 2), top - 0.6);
  spire(shape, rect(16, 13), top, 12, { over: 0.4 });

  // Inside the keep: a broad entry vestibule leading between stone wing piers into the bedroom chamber.
  // An unseen downward sheet sits 0.5 m above the ceiling (below the y = 9 windows) so shadow bias cannot leak onto the east wall.
  shape.quad([-10.6, ceil + 0.5, -9.1], [10.6, ceil + 0.5, -9.1], [10.6, ceil + 0.5, 9.1], [-10.6, ceil + 0.5, 9.1], shape.shade(shape.paints.dark, ceil + 0.5));
  const first = shape.positions.length / 9;
  roomWalls(shape, { w: 13.6, d: 20, thick, floorY: sill, ceilY: ceil, openings: pierced, sideMap: { 2: 0, 12: 2 } });
  gridPlane(shape, [-5.7, 5.7], [-8.9, 8.6], sill, { size: 3.0 });
  gridPlane(shape, [-1.6, 1.6], [8.6, 9.86], sill, { size: 1.6 }); // meets the landing cap edge-to-edge
  gridPlane(shape, [-6.3, 6.3], [-9.5, 9.5], ceil, { size: 4.2, paint: shape.paints.wood, way: -1, light: 1.05 });
  beams(shape, [-5.5, 5.5], [-6.2, -3.1, 0, 3.1, 6.2], ceil);
  shape.upon(sill, 0, () => shape.place([0, sill, 0], 0, () => {
    const high = ceil - sill;
    shape.place([0, 0, 8.6], 180, () => openLeaves(shape, 3, 4.6));
    // Short stone wing piers framing the step from the vestibule into the bedroom.
    box(shape, [-5.45, -3.4], [0, high], [3.45, 4.15], shape.paints.stone, { light: 0.92 });
    box(shape, [3.4, 5.45], [0, high], [3.45, 4.15], shape.paints.stone, { light: 0.92 });
    box(shape, [-3.4, 3.4], [4.4, high], [3.45, 4.15], shape.paints.trim, { light: 0.95, under: true });
    shape.solidBox(-4.4, 3.8, 2.0, 0.7, high);
    shape.solidBox(4.4, 3.8, 2.0, 0.7, high);
    shape.upon(4.4, 0, () => shape.solidBox(0, 3.8, 6.8, 0.7, high));

    // Vestibule bench and chest, then bedstead, wardrobes, cold hearth, and writing desk by the garden windows.
    shape.place([5.16, 0, 6.2], -90, () => bench(shape));
    shape.place([-5.4, 0, 6.2], 90, () => chest(shape));
    shape.place([-5.4, 0, -2.2], 90, () => bedstead(shape));
    shape.place([-5.4, 4.45, -2.2], 90, () => banner(shape, 1.8, 2.2));
    shape.place([-5.4, 0, -5.4], 90, () => chest(shape));
    shape.place([5.08, 0, 1.1], -90, () => wardrobe(shape, shape.paints.wood));
    shape.place([5.08, 0, -0.2], -90, () => wardrobe(shape, shape.paints.wood));
    shape.solidBox(5.1, 0.45, 0.7, 2.6, 2.0);
    shape.place([5.4, 0, -4.2], -90, () => chamberHearth(shape));
    shape.place([2.4, 0, -6.9], 0, () => writingTable(shape));
  }));
  daylightRoom(shape, first, [
    { at: [0, sill + 2.3, 8.95], facing: [0, -0.25, -1], h: 4.6 },
    { at: [-2.6, sill + 3.0, -8.95], facing: [0, -0.2, 1], h: 3.3 },
    { at: [2.6, sill + 3.0, -8.95], facing: [0, -0.2, 1], h: 3.3 },
  ]);

  // Hollow keep shell solids: base floor, upper stories, flanking turrets, back wall, and front doorway piers.
  shape.solidBox(0, (fz - z - foot) / 2, (x + foot) * 2, fz + z + foot, sill);
  shape.upon(ceil, 0, () => shape.solidBox(0, (fz - z - foot) / 2, (x + foot) * 2, fz + z + foot, top));
  for (const side of [-1, 1]) shape.solidBox(side * 9.7, (fz - z - foot) / 2, 8.6, fz + z + foot, top);
  shape.solidBox(0, -10.55, 10.8, 3.9, top);
  for (const side of [-1, 1]) shape.solidBox(side * 3.45, 9.3, 3.9, thick, top);
  shape.upon(sill + 3.1, 0, () => shape.solidBox(0, 9.3, 3, thick, top));
  for (const side of [-1, 1]) shape.solidBox((side * (u + x + foot)) / 2, (fz + z + foot) / 2, turret + foot, z + foot - fz, top);

  // A broad landing between the front turrets, and the steps up to it.
  const front = z + foot + 0.1;
  shape.place([0, 0, (fz + front) / 2], 0, () => block(shape, u * 2, front - fz, sill, { top: shape.paints.floor }));
  shape.place([0, 0, front + 0.14], 0, () => stairs(shape, 4.6, sill, 7));
  for (const side of [-1, 1]) {
    shape.place([side * 2.85, 0, front + 1.6], 0, () => block(shape, 1.1, 3.1, sill + 0.3));
    shape.place([side * 2.85, 0, front + 4.6], 0, () => block(shape, 1.1, 2.9, 1.9));
  }
}

/** The great hall: a feast hall opening off the yard, and through an inner arch the kitchen beneath its chimney. */
function greatHall(shape) {
  const [w, d, eaves, ridge, thick, floorY, ceil] = [14, 30, 15, 30, 1.2, 0.24, 13.6];
  const [iw, id] = [w - 2 * thick, d - 2 * thick];
  const pierced = [
    arched(0, 0, floorY, 2.6, 3.9, { bends: 3, trim: 0.4, depth: thick, sill: false, back: open }),
    arched(0, 0, 5.2, 3.8, 7.2, { bends: 3, trim: 0.4, depth: thick, back: open }),
    ...inRow(4, 6, arched(3, 0, 5.2, 1.6, 5.8, { depth: thick, back: open })),
    arched(2, 2.2, floorY, 2.1, 3.3, { bends: 3, trim: 0.35, depth: thick, sill: false, back: open }),
    arched(2, -2.0, 1.6, 1.4, 2.4, { trim: 0.3, depth: thick, back: open }),
  ];
  hall(shape, w, d, {
    eaves, ridge, steps: 5, solid: false,
    openings: [...pierced, arched(0, 0, 18, 1.4, 3)],
    fine: 0.8,
  });
  shape.place([3.2, 0, -6], 0, () => chimney(shape, 2.2, 2.8, 17, 32));

  // Low stone threshold half-steps outside both open doors.
  box(shape, [-1.5, 1.5], [-0.2, 0.12], [d / 2, d / 2 + 0.6], shape.paints.trim, { light: 1.02 });
  shape.solidBox(0, d / 2 + 0.3, 3.0, 0.6, 0.12);
  box(shape, [-3.45, -0.95], [-0.2, 0.12], [-d / 2 - 0.6, -d / 2], shape.paints.trim, { light: 1.02 });
  shape.solidBox(-2.2, -d / 2 - 0.3, 2.5, 0.6, 0.12);

  // Interior walls, partition with its arch, raised stone floor, and beamed ceiling.
  const first = shape.positions.length / 9;
  roomWalls(shape, { w, d, thick, floorY, ceilY: ceil, openings: pierced });
  partition(shape, {
    x0: -iw / 2 - 0.2, x1: iw / 2 + 0.2, z: -6.0, thick: 0.9, floorY, ceilY: ceil,
    openings: [arched(0, -2.3, floorY, 2.4, 3.5, { bends: 3, trim: 0.35 })],
  });
  gridPlane(shape, [-iw / 2 - 0.3, iw / 2 + 0.3], [-id / 2, id / 2], floorY, { size: 3.2 });
  gridPlane(shape, [-1.4, 1.4], [id / 2, d / 2 + 0.02], floorY, { size: 1.4 });
  gridPlane(shape, [-3.35, -1.05], [-d / 2 - 0.02, -id / 2], floorY, { size: 1.4 });
  gridPlane(shape, [-iw / 2 - 0.7, iw / 2 + 0.7], [-id / 2 - 0.7, id / 2 + 0.7], ceil, { size: 4.2, paint: shape.paints.wood, way: -1, light: 1.05 });
  beams(shape, [-iw / 2 - 0.1, iw / 2 + 0.1], [-10.5, -2.5, 1.5, 5.5, 9.5], ceil, { thick: 0.44, drop: 0.56 });
  // Lower plank ceiling and rafters over the kitchen bay (capped above so no stray sky shows through the west window).
  gridPlane(shape, [-iw / 2 - 0.4, iw / 2 + 0.4], [-id / 2 - 0.4, -6.2], 5.1, { size: 3.4, paint: shape.paints.wood, way: -1, light: 1.05 });
  shape.quad([-iw / 2 - 0.4, 5.2, -6.2], [iw / 2 + 0.4, 5.2, -6.2], [iw / 2 + 0.4, 5.2, -id / 2 - 0.4], [-iw / 2 - 0.4, 5.2, -id / 2 - 0.4], shape.shade(shape.paints.wood, 5.2, 0.7));
  beams(shape, [-iw / 2 - 0.1, iw / 2 + 0.1], [-12.0, -9.8, -7.8], 5.1, { thick: 0.28, drop: 0.34 });

  shape.upon(floorY, 0, () => shape.place([0, floorY, 0], 0, () => {
    shape.place([0, 0, id / 2], 180, () => openLeaves(shape, 2.6, 3.9));
    shape.place([-2.2, 0, -id / 2], 0, () => openLeaves(shape, 2.1, 3.3));

    // Feast hall: long table, cold great hearth under the chimney, weapons rack, sideboard, logs, and wall banners.
    shape.place([2.4, 0, -5.55], 0, () => hallHearth(shape));
    shape.place([-0.3, 0, 3.8], 0, () => feastTable(shape, 7.0));
    shape.place([5.8, 0, 7.6], -90, () => rack(shape));
    shape.place([5.8, 0, 2.8], -90, () => sideboard(shape));
    shape.place([5.2, 0, -2.5], -90, () => logs(shape));
    for (const bz of [0.2, 6.2]) shape.place([5.8, 9.6, bz], -90, () => banner(shape, 2.2, 5.6));
    shape.place([-5.0, 0, 12.6], 20, () => barrel(shape));
    shape.place([-4.7, 0, 11.4], 12, () => crate(shape, 0.92));
    shape.solidBox(-5.05, 12.3, 1.5, 3.0, 1.45);

    // Kitchen behind the partition: cooking hearth with cauldron and bread oven, work table, pantry shelves, and stores.
    shape.place([3.5, 0, -6.45], 180, () => kitchenHearth(shape, 0.2));
    shape.place([2.0, 0, -10.8], 0, () => workTable(shape));
    shape.place([5.8, 0, -11.4], -90, () => pantryShelves(shape, 4.6));
    shape.place([-5.25, 0, -7.2], 82, () => leekcrate(shape));
    shape.place([-5.2, 0, -8.5], 30, () => barrel(shape));
    shape.place([-5.2, 0, -9.6], 110, () => barrel(shape));
    shape.place([-5.25, 0, -10.6], 20, () => sack(shape));
    shape.place([-5.2, 0, -11.4], 140, () => sack(shape));
    shape.solidBox(-5.2, -9.2, 1.3, 5.5, 1.45);
  }));
  daylightRoom(shape, first, [
    { at: [0, floorY + 1.95, id / 2 + 0.35], facing: [0, -0.2, -1], h: 3.9 },
    { at: [0, 8.8, id / 2 + 0.35], facing: [0, -0.35, -1], h: 7.2 },
    ...[-9, -3, 3, 9].map((wz) => ({ at: [-iw / 2 - 0.35, 8.1, wz], facing: [1, -0.45, 0], h: 5.8 })),
    { at: [-2.2, floorY + 1.65, -id / 2 - 0.35], facing: [0, -0.2, 1], h: 3.3 },
    { at: [2.0, 2.8, -id / 2 - 0.35], facing: [0, -0.25, 1], h: 2.4 },
  ]);

  // Colliders: floor slab, upper attic/roof, outer walls with open doors, and the hall/kitchen partition.
  shape.solidBox(0, 0, w, d, floorY);
  shape.upon(ceil, 0, () => shape.solidBox(0, 0, w, d, ridge));
  for (const side of [-1, 1]) shape.solidBox(side * (w / 2 - thick / 2), 0, thick, d, ceil);
  for (const side of [-1, 1]) shape.solidBox(side * 4.15, d / 2 - thick / 2, 5.7, thick, ceil);
  shape.upon(floorY + 2.6, 0, () => shape.solidBox(0, d / 2 - thick / 2, 2.6, thick, ceil));
  shape.solidBox(-5.125, -d / 2 + thick / 2, 3.75, thick, ceil);
  shape.solidBox(2.925, -d / 2 + thick / 2, 8.15, thick, ceil);
  shape.upon(floorY + 2.25, 0, () => shape.solidBox(-2.2, -d / 2 + thick / 2, 2.1, thick, ceil));
  shape.solidBox(-4.65, -6.0, 2.3, 0.9, ceil);
  shape.solidBox(2.35, -6.0, 6.9, 0.9, ceil);
  shape.upon(floorY + 2.3, 0, () => shape.solidBox(-2.3, -6.0, 2.4, 0.9, ceil));
}

/** Smaller houses between the walls and the keep: a chapel on the left, and stables against the wall on the right. */
function houses(shape) {
  shape.place([-30, 0, 5], 12, () => {
    hall(shape, 8.5, 16, { eaves: 9.5, ridge: 19, solid: true, openings: [arched(0, 0, 0, 1.9, 3.3, { back: leaves }), arched(0, 0, 4.4, 1.6, 3.8), ...inRow(3, 4.4, arched(1, 0, 3, 1.1, 4))] });
    shape.place([0, 0, 5.4], 0, () => tower(shape, rect(2.6, 2.6), { from: 16, height: 21.5, taper: 0, head: 'eaves', roof: 5, tip: 1.6 }));
  });
  shape.place([20, 0, 20.6], 88, () => {
    const door = { side: 1, u: 0, y: 0, w: 2.2, h: 3.1, arch: null, trim: 0.3, depth: 1, back: halfDoor };
    hall(shape, 8, 12, { eaves: 8, ridge: 16, solid: true, openings: [...inRow(3, 3.7, door), ...inRow(3, 3.7, arched(1, 0, 4.6, 1, 1.9))] });
    shape.place([2, 0, -3], 0, () => chimney(shape, 1.4, 1.8, 11, 18));
  });
}

/** Everything in the yard and in the garden behind the keep. */
function furnish(shape) {
  shape.place([0.6, 0, 8.6], 20, () => well(shape));
  shape.place([6.5, 0, 4], 0, () => kerb(shape));

  // The market, to the left of the gate.
  shape.place([-16.5, 0, 17.6], 160, () => stall(shape, shape.paints.cloth, 0));
  shape.place([-10.8, 0, 19.6], 184, () => stall(shape, paint(0x2f5d73, 0x284f63, 0.05), 2));
  for (const [x, z] of [[-13.7, 20.1], [-14.1, 19.1], [-7.8, 18.3]]) shape.place([x, 0, z], x * 40, () => barrel(shape));
  shape.place([-7.9, 0, 19.5], 12, () => crate(shape, 0.95));
  shape.place([-7.9, 0.95, 19.4], 40, () => crate(shape, 0.6));
  for (const [x, z] of [[-13.1, 18.7], [-19.1, 17.3], [-19.4, 16.4]]) shape.place([x, 0, z], x * 30, () => sack(shape));

  // The stables, to the right of it.
  shape.place([10.6, 0, 14.6], 58, () => cart(shape));
  shape.place([18.2, 0, 15.8], 178, () => trough(shape));
  shape.place([28.2, 0, 15.4], 74, () => bales(shape));
  shape.place([13, 0, 17.4], 30, () => barrel(shape));

  shape.place([12, 0, 0.4], -102, () => logs(shape));
  shape.place([13.7, 0, 9.5], -12, () => bench(shape));
  shape.place([-20.4, 0, 8.8], 25, () => dummy(shape));
  shape.place([-12.6, 0, -28.4], 160, () => bench(shape));
}
