// The lake castle: slender ivory towers with deep blue roofs, rising straight from the edge of an island.
//
// Its gate looks east, but most people see it from the south, across the water. That is its left side here:
// from there z runs from left to right, and the towers climb from both ends to the tallest one.
// Its yard lies on the right side, where the towers keep the sun out. The people who fled there have lit it with fires.

import { brazier, torch } from './fires.js';
import { arched, banner, box, chimney, curtain, facing, hall, inRow, leaves, passage, tower } from './parts.js';
import { boat, cookfire, leekbed, leekcrate, tent, wardrobe, washing } from './refuge.js';
import { beams, bedroll, bedstead, burningHearth, chest, daylightRoom, feastTable, gridPlane, open, openLeaves, partition, roomWalls, sideboard, writingTable } from './rooms.js';
import { paint } from './shape.js';
import { barrel, bench, crate, kerb, logs, sack, well } from './things.js';
import { round } from './walls.js';

export const style = {
  seed: 29,
  home: 'now', // when there are people behind its windows
  deep: 8,
  fine: 0.85,
  gate: { y: 0, z: 38 },
  paints: {
    stone: paint(0xe9dfca, 0xd6cab4, 0.04),
    trim: paint(0xf4eee0, 0xe9e0cc, 0.03),
    roof: paint(0x395a8f, 0x4a6da3, 0.09),
    floor: paint(0xc4b79d, 0xb3a68d, 0.05),
    wood: paint(0x96683f, 0x7f5534, 0.12, 0.9),
    iron: paint(0x35343a),
    dark: paint(0x2e3f66, 0x3b4f7a),
    shade: paint(0x6d6f7c, 0x7a7a83, 0.04),
    gold: paint(0xe2ae48, 0xd39a35),
    badge: paint(0xe2ae48, 0xd39a35),
    cloth: paint(0x3a6fbe, 0x2f5da6, 0.05),
    glow: paint(0xf2b65c, 0xe59f45, 0.05), // a window with light behind it
  },
};

const RED = paint(0xb8463a, 0xa63d33, 0.05);
const OCHRE = paint(0xd79a3d, 0xc78b34, 0.05);
const GREEN = paint(0x5c8a5a, 0x4f7a4e, 0.05);
const PLUM = paint(0x8a4a72, 0x7a4066, 0.05);
const WHITE = paint(0xf1ead8, 0xe4dcc6, 0.03);

export function draw(shape) {
  walls(shape);
  gatehouse(shape);
  palace(shape);
  chapel(shape);
  highTower(shape);
  greatHall(shape);
  furnish(shape);
}

/** A round tower with n sides whose windows look towards the given directions: [degrees, height]. */
function turret(shape, x, z, r, n, options, ...windows) {
  const { w = 0.9, h = 2.8 } = options;
  shape.place([x, 0, z], 0, () => tower(shape, round(n, r), {
    head: 'eaves', flare: 0.16, tip: 2.8, foot: 0.6, slope: 3, taper: 0.3, ...options,
    openings: windows.map(([degrees, y]) => arched(facing(n, degrees), 0, y, w, h, { trim: 0.25 })),
  }));
}

/** Walls around the island. Towards the lake a covered gallery with open arches runs along the top. */
function walls(shape) {
  const [SE, NE, N, NW, W, SW, S] = [[-28, 32], [26, 34], [42, 4], [28, -32], [-4, -42.7], [-31, -28.8], [-41.7, 1]];
  const plain = (a, b, height) => curtain(shape, a, b, { height, foot: 0.5, ledges: [height - 3.4] });
  const gallery = (a, b, arches) => curtain(shape, a, b, {
    height: 11.4, foot: 0.5, ledges: [5], roof: 3.4,
    openings: inRow(arches, 3.7, arched(0, 0, 6.4, 2.7, 4.2, { trim: 0.3, depth: 1.8, back: shape.paints.shade })),
  });
  const pennant = [4.5, 6, 1.5];
  plain(SE, [-7, 37], 12);
  plain([7, 37], NE, 12);
  plain(NE, N, 11);
  plain(N, NW, 12);
  plain(NW, W, 12);
  plain(W, SW, 12);
  gallery(SW, S, 5);
  gallery(S, SE, 6);
  turret(shape, ...SE, 4.2, 10, { height: 22, roof: 17, flag: pennant }, [-90, 15], [-45, 15], [0, 15]);
  turret(shape, ...NE, 4, 10, { height: 19, roof: 15 }, [0, 12], [45, 12]);
  turret(shape, ...N, 4.4, 10, { height: 21, roof: 16 }, [90, 14]);
  turret(shape, ...NW, 4.2, 10, { height: 25, roof: 17, flag: pennant }, [140, 18]);
  turret(shape, ...W, 4, 10, { height: 18, roof: 15 }, [180, 11]);
  turret(shape, ...SW, 4.6, 12, { height: 21, roof: 18, flag: pennant }, [-90, 13], [-120, 13], [-60, 13]);
  turret(shape, ...S, 5.2, 12, { height: 16, roof: 15 }, [-90, 9], [-120, 9], [-60, 9]);
}

/** The leaves of its gate are not here: src/castles/lakegate.js draws them, because they move. */
function gatehouse(shape) {
  const way = { u: 0, y: 0, w: 5, h: 7.2, arch: 0.3, bends: 4, trim: 0.7 };
  shape.place([0, 0, 33], 0, () => {
    hall(shape, 12, 14, {
      eaves: 16, ridge: 28, from: -8,
      openings: [
        { ...way, side: 0, depth: 1, back: passage({ narrow: 2, end: 12.4, wide: 6.2, high: 9, spring: 7, folded: false }) },
        { ...way, side: 2, depth: 1.6, back: () => {} },
        ...inRow(3, 2.2, arched(0, 0, 10.4, 1.1, 3.4)), arched(0, 0, 18, 1.6, 3),
        ...inRow(2, 4.4, arched(1, 0, 10.4, 1.1, 3.4)), ...inRow(3, 2.2, arched(2, 0, 10.4, 1.1, 3.4)), arched(2, 0, 18, 1.6, 3),
      ],
    });
  });
  // The walls beside the way in, from the arch in front to the one behind: how far they stand from its middle, and where they end.
  for (const side of [-1, 1]) {
    for (const [from, front, back] of [[2.5, 40, 38], [2.85, 38, 27.6], [2.5, 27.6, 26]]) {
      shape.solidBox((side * (from + 6)) / 2, (front + back) / 2, 6 - from, front - back, 28);
    }
  }
  for (const side of [-1, 1]) shape.place([side * 3.1, 3, 31.4], side * -90, () => torch(shape));
  for (const x of [-4.4, 4.4]) shape.place([x, 15.4, 26], 180, () => banner(shape, 1.7, 7.4));
  turret(shape, -7.6, 38.5, 3.3, 10, { height: 25, roof: 15, flag: [4.5, 6, 1.5] }, [-90, 18], [0, 21]);
  turret(shape, 7.6, 38.5, 3.3, 10, { height: 22, roof: 14 }, [90, 15], [0, 18]);
  for (const [x, y] of [[-7.6, 19.5], [7.6, 16.5]]) shape.place([x, y, 41.8], 0, () => banner(shape, 1.9, 10.5));
}

/** The palace along the lake: a row of very tall windows under a steep roof with dormers. Inside lie a council hall and a lake chamber. */
function palace(shape) {
  const [w, d, eaves, ridge, thick, floorY, ceil] = [15, 34, 27, 43, 1.35, 0.24, 9.4];
  const [iw, id, shift] = [w - 2 * thick, 28, 0.7]; // inner lz runs [-13.3, 14.7], clear of both corner turrets
  const frontDepth = d / 2 - (shift + id / 2); // 2.3 m portal depth
  const sideWindows = [
    arched(1, -7.7, 1.65, 1.7, 5.4, { depth: thick, back: open }),
    arched(1, 6.3, 1.65, 1.7, 5.4, { depth: thick, back: open }),
    arched(3, 7.7, 1.65, 1.7, 5.4, { depth: thick, back: open }),
    arched(3, -6.3, 1.65, 1.7, 5.4, { depth: thick, back: open }),
  ];
  const frontDoor = arched(0, 2.4, floorY, 2.5, 4.2, { bends: 3, trim: 0.45, depth: frontDepth, sill: false, back: open });
  turret(shape, -15, 8, 4.2, 12, { height: 42, roof: 20, flag: [5, 7, 1.8] }, [-90, 34], [-60, 34], [-120, 34], [-90, 22]);
  shape.place([-9, 0, -12], 0, () => {
    hall(shape, w, d, {
      eaves, ridge, solid: false,
      openings: [
        frontDoor, ...sideWindows,
        ...inRow(5, 4.6, arched(3, 0, 15, 2.1, 9.2)),
        ...inRow(4, 6.5, arched(1, 0, 17, 1.6, 5)), arched(2, 0, 16, 3, 7), arched(2, 0, 29, 1.6, 4),
        ...inRow(3, 4.6, arched(0, 0, 15, 1.8, 8)), ...inRow(2, 7, arched(2, 0, 4, 1.4, 4.4)),
      ],
    });
    for (const z of [-11, -3.5, 4, 11.5]) {
      shape.place([-4.4, 28.5, z], -90, () => hall(shape, 2.6, 4.4, { eaves: 3.3, ridge: 6.2, from: 0, over: 0.3, openings: [arched(0, 0, 0.6, 1.1, 1.9, { trim: 0 })] }));
    }
    for (const z of [-12.4, 12.4]) shape.place([-7.5, 25.8, z], -90, () => banner(shape, 2.7, 13));
    shape.place([2.6, 0, -8], 0, () => chimney(shape, 1.8, 3, 34, 46));
    shape.place([2.6, 0, 8], 0, () => chimney(shape, 1.8, 3, 34, 45));

    // Low stone threshold half-step outside the front door.
    box(shape, [0.95, 3.85], [-0.2, 0.12], [d / 2, d / 2 + 0.55], shape.paints.trim, { light: 1.02 });
    shape.solidBox(2.4, d / 2 + 0.275, 2.9, 0.55, 0.12);

    // Unseen downward shadow-umbrella below the y = 15 upper windows so shadow bias cannot leak onto the east wall.
    shape.quad([-7.4, ceil + 0.5, -16.9], [7.4, ceil + 0.5, -16.9], [7.4, ceil + 0.5, 16.9], [-7.4, ceil + 0.5, 16.9], shape.shade(shape.paints.dark, ceil + 0.5));

    const first = shape.positions.length / 9;
    shape.place([0, 0, shift], 0, () => {
      const roomOpenings = [
        frontDoor,
        arched(1, -7.0, 1.65, 1.7, 5.4, { depth: thick, back: open }),
        arched(1, 7.0, 1.65, 1.7, 5.4, { depth: thick, back: open }),
        arched(3, 7.0, 1.65, 1.7, 5.4, { depth: thick, back: open }),
        arched(3, -7.0, 1.65, 1.7, 5.4, { depth: thick, back: open }),
      ];
      roomWalls(shape, { w, d: id + 2 * thick, thick, floorY, ceilY: ceil, openings: roomOpenings, tall: 4.4 });
      partition(shape, {
        x0: -iw / 2 - 0.2, x1: iw / 2 + 0.2, z: 0, thick: 0.9, floorY, ceilY: ceil,
        openings: [arched(0, 0, floorY, 2.8, 4.2, { bends: 3, trim: 0.35 })],
        tall: 4.4,
      });
      gridPlane(shape, [-iw / 2 - 0.3, iw / 2 + 0.3], [-id / 2, id / 2], floorY, { size: 4.6 });
      gridPlane(shape, [1.05, 3.75], [id / 2, d / 2 - shift + 0.02], floorY, { size: 2.3 });
      gridPlane(shape, [-iw / 2 - 0.7, iw / 2 + 0.7], [-id / 2 - 0.7, id / 2 + 0.7], ceil, { size: 4.8, paint: shape.paints.wood, way: -1, light: 1.05 });
      beams(shape, [-iw / 2 - 0.1, iw / 2 + 0.1], [-10.0, -4.5, 4.5, 10.0], ceil, { thick: 0.42, drop: 0.5 });
      daylightRoom(shape, first, [
        { at: [2.4, floorY + 2.1, id / 2 + 0.35], facing: [0, -0.2, -1], h: 4.2 },
        { at: [iw / 2 + 0.35, 4.35, 7.0], facing: [-1, -0.35, 0], h: 5.4 },
        { at: [iw / 2 + 0.35, 4.35, -7.0], facing: [-1, -0.35, 0], h: 5.4 },
        { at: [-iw / 2 - 0.35, 4.35, 7.0], facing: [1, -0.35, 0], h: 5.4 },
        { at: [-iw / 2 - 0.35, 4.35, -7.0], facing: [1, -0.35, 0], h: 5.4 },
      ]);
    });

    shape.upon(floorY, 0, () => shape.place([0, floorY, 0], 0, () => {
      // Council hall (lz in [1.15, 14.7]).
      shape.place([2.4, 0, 14.7], 180, () => openLeaves(shape, 2.5, 4.2, { solidTop: 2.6 }));
      shape.place([3.3, 0, 1.15], 0, () => burningHearth(shape, { wide: 2.8, hoodTop: 6.2 }));
      shape.place([-2.6, 0, 8.2], 0, () => feastTable(shape, 6.0, { solidTop: 2.5 }));
      shape.place([6.15, 0, 11.6], -90, () => sideboard(shape, { solidTop: 2.5 }));
      for (const bz of [3.6, 11.6]) shape.place([6.15, 8.0, bz], -90, () => banner(shape, 2.0, 4.2));

      // Lake chamber behind the partition (lz in [-13.3, 0.25]).
      shape.place([3.3, 0, 0.25], 180, () => burningHearth(shape, { wide: 2.4, hoodTop: 5.8 }));
      shape.place([-2.8, 0, -13.3], 0, () => bedstead(shape, { quilt: shape.paints.cloth, solidTop: 2.5 }));
      shape.place([-2.8, 5.0, -13.3], 0, () => banner(shape, 1.8, 2.4));
      shape.place([-6.15, 0, -10.2], 90, () => chest(shape, { solidTop: 2.5 }));
      shape.place([2.4, 0, -12.98], 0, () => wardrobe(shape, shape.paints.wood));
      shape.place([3.8, 0, -12.98], 0, () => wardrobe(shape, shape.paints.wood));
      shape.solidBox(3.1, -12.95, 2.8, 0.72, 2.5);
      shape.place([4.2, 0, -7.2], -90, () => writingTable(shape, { solidTop: 2.5 }));
    }));

    // Shell colliders: floor, upper stories, side walls, rear turret-clearing masonry, front portal piers, and central partition.
    shape.solidBox(0, 0, w, d, floorY);
    shape.upon(ceil, 0, () => shape.solidBox(0, 0, w, d, ridge));
    for (const side of [-1, 1]) shape.solidBox(side * (w / 2 - thick / 2), 0, thick, d, ceil);
    shape.solidBox(0, -15.15, w, 3.7, ceil);
    shape.solidBox(-3.175, 15.85, 8.65, frontDepth, ceil);
    shape.solidBox(5.575, 15.85, 3.85, frontDepth, ceil);
    shape.upon(floorY + 2.95, 0, () => shape.solidBox(2.4, 15.85, 2.5, frontDepth, ceil));
    for (const side of [-1, 1]) shape.solidBox(side * 4.45, shift, 6.1, 0.9, ceil);
    shape.upon(floorY + 2.8, 0, () => shape.solidBox(0, shift, 2.8, 0.9, ceil));
  });
  turret(shape, -17, -30, 3.6, 10, { height: 35, roof: 17, flag: [4.5, 6, 1.5] }, [-90, 28], [-90, 18], [-135, 28]);
}

/** A chapel with pointed windows between the palace and the gate. Its turret stands on the gatehouse, over the way in. */
function chapel(shape) {
  const window = (side, u, y, w, h) => arched(side, u, y, w, h, { arch: 0.5 });
  shape.place([-9, 0, 21], 0, () => {
    hall(shape, 11, 17, {
      eaves: 23, ridge: 37, solid: true,
      openings: [
        ...inRow(4, 3.8, window(3, 0, 12, 1.7, 9.2)), window(0, 0, 11, 3, 8), window(2, 0, 9, 3, 9),
        ...inRow(4, 3.8, window(1, 0, 10, 1.7, 9.2)), arched(1, 3, 0, 2.2, 4.4, { arch: 0.5, back: leaves }),
      ],
    });
    for (const z of [-5.2, -0.8]) shape.place([5.5, 2.9, z], 90, () => torch(shape));
  });
  turret(shape, -2, 30.5, 3, 10, { from: 12, height: 33, roof: 15 }, [-90, 27], [0, 27]);
}

/** The tower that crowns it all: a gallery with four little turrets, and a slimmer top. */
function highTower(shape) {
  turret(shape, 6, -7, 5.4, 12, { height: 52, head: 'open', battle: { out: 1.3, corbels: 1.4 }, w: 1.2, h: 3.6 }, [-90, 44], [-90, 33], [0, 44], [180, 44]);
  shape.place([6, 0, -7], 0, () => {
    tower(shape, round(12, 3.9), {
      from: 52, height: 61, taper: 0, head: 'eaves', roof: 19.5, flare: 0.16, tip: 3,
      openings: [-90, -30, 30, 90, 150, 210].map((degrees) => arched(facing(12, degrees), 0, 54.5, 1, 3.6, { trim: 0.2 })),
    });
    for (const angle of [45, 135, 225, 315]) {
      const [x, z] = [6 * Math.sin((angle * Math.PI) / 180), 6 * Math.cos((angle * Math.PI) / 180)];
      shape.place([x, 0, z], 0, () => tower(shape, round(8, 1.5), { from: 46, bracket: 4, height: 55.5, taper: 0, head: 'eaves', roof: 7.5, tip: 1.6 }));
    }
  });
  turret(shape, 14.4, 9.6, 3.2, 10, { height: 38, roof: 16 }, [0, 31], [-90, 31], [0, 13], [-72, 9]); // against the corner of the hall
}

/** The great hall, where most of the people sleep beside a burning hearth. There is a light in its front window. */
function greatHall(shape) {
  const [w, d, eaves, ridge, thick, floorY, ceil] = [11, 28, 14, 27, 1.15, 0.24, 12.6];
  const [iw, id] = [w - 2 * thick, d - 2 * thick];
  const glowWindows = [
    arched(0, 0, 6, 2, 5, { back: shape.paints.glow, innerBack: shape.paints.glow, innerDepth: 0.15 }),
    arched(2, 0, 6, 2, 5, { back: shape.paints.glow, innerBack: shape.paints.glow, innerDepth: 0.15 }),
  ];
  const pierced = [
    arched(0, 0, floorY, 2.6, 4.0, { bends: 3, trim: 0.4, depth: thick, sill: false, back: open }),
    arched(2, 0, floorY, 2.2, 3.4, { bends: 3, trim: 0.35, depth: thick, sill: false, back: open }),
    ...inRow(2, 6, arched(1, 0, 6, 1.6, 5, { depth: thick, back: open })),
    ...inRow(2, 6, arched(3, 0, 6, 1.6, 5, { depth: thick, back: open })),
  ];
  const closedFlanks = [-9, 9].flatMap((u) => [arched(1, u, 6, 1.6, 5), arched(3, u, 6, 1.6, 5)]);
  shape.place([22, 0, -4], 4, () => {
    hall(shape, w, d, {
      eaves, ridge, solid: false,
      openings: [...pierced, ...glowWindows, ...closedFlanks],
    });
    shape.place([-2.5, 0, 5], 0, () => chimney(shape, 1.8, 2.2, 18, 29));
    for (const x of [-2.6, 2.6]) shape.place([x, 2.9, 14], 0, () => torch(shape));
    shape.place([3.6, 0, 14.6], 0, () => logs(shape));

    // Low stone threshold half-steps outside both open doors.
    box(shape, [-1.5, 1.5], [-0.2, 0.12], [d / 2, d / 2 + 0.55], shape.paints.trim, { light: 1.02 });
    shape.solidBox(0, d / 2 + 0.275, 3.0, 0.55, 0.12);
    box(shape, [-1.3, 1.3], [-0.2, 0.12], [-d / 2 - 0.55, -d / 2], shape.paints.trim, { light: 1.02 });
    shape.solidBox(0, -d / 2 - 0.275, 2.6, 0.55, 0.12);

    const first = shape.positions.length / 9;
    roomWalls(shape, { w, d, thick, floorY, ceilY: ceil, openings: [...pierced, ...glowWindows], tall: 4.4 });
    gridPlane(shape, [-iw / 2 - 0.3, iw / 2 + 0.3], [-id / 2, id / 2], floorY, { size: 4.4 });
    gridPlane(shape, [-1.4, 1.4], [id / 2, d / 2 + 0.02], floorY, { size: 1.4 });
    gridPlane(shape, [-1.2, 1.2], [-d / 2 - 0.02, -id / 2], floorY, { size: 1.4 });
    gridPlane(shape, [-iw / 2 - 0.65, iw / 2 + 0.65], [-id / 2 - 0.65, id / 2 + 0.65], ceil, { size: 4.8, paint: shape.paints.wood, way: -1, light: 1.05 });
    beams(shape, [-iw / 2 - 0.1, iw / 2 + 0.1], [-9.0, -3.0, 3.0, 9.0], ceil, { thick: 0.4, drop: 0.48 });

    shape.upon(floorY, 0, () => shape.place([0, floorY, 0], 0, () => {
      shape.place([0, 0, id / 2], 180, () => openLeaves(shape, 2.6, 4.0, { solidTop: 2.6 }));
      shape.place([0, 0, -id / 2], 0, () => openLeaves(shape, 2.2, 3.4, { solidTop: 2.6 }));
      shape.place([-iw / 2, 0, 5.0], 90, () => burningHearth(shape, { wide: 2.6, hoodTop: 6.0 }));
      shape.place([iw / 2, 2.8, -4.5], -90, () => torch(shape));
      shape.place([1.85, 0, 6.4], 0, () => feastTable(shape, 5.2, { solidTop: 2.5 }));
      shape.place([-iw / 2, 9.2, 1.0], 90, () => banner(shape, 1.8, 4.6));
      shape.place([iw / 2, 9.2, 1.0], -90, () => banner(shape, 1.8, 4.6));

      // Refugee sleeping pallets and baggage along both back walls, sealed flush so nobody gets caught behind them.
      [[OCHRE, -1.4], [shape.paints.cloth, -3.5], [RED, -5.6], [PLUM, -7.7]].forEach(([cloth, z]) => {
        shape.place([-iw / 2, 0, z], 90, () => bedroll(shape, cloth));
      });
      shape.place([-3.9, 0, -9.0], 20, () => sack(shape));
      shape.place([-3.2, 0, -8.9], 130, () => sack(shape));
      shape.solidBox(-3.32, -5.0, 2.06, 8.8, 2.5);

      [[GREEN, -2.2], [RED, -4.4], [OCHRE, -6.6]].forEach(([cloth, z]) => {
        shape.place([iw / 2, 0, z], -90, () => bedroll(shape, cloth));
      });
      shape.place([3.8, 0, -8.1], 30, () => barrel(shape));
      shape.place([3.7, 0, -9.0], 14, () => crate(shape, 0.85));
      shape.solidBox(3.32, -5.4, 2.06, 8.0, 2.5);
    }));
    daylightRoom(shape, first, [
      { at: [0, floorY + 2.0, id / 2 + 0.35], facing: [0, -0.2, -1], h: 4.0 },
      { at: [0, floorY + 1.7, -id / 2 - 0.35], facing: [0, -0.2, 1], h: 3.4 },
      ...[-3, 3].flatMap((wz) => [
        { at: [iw / 2 + 0.35, 8.5, wz], facing: [-1, -0.45, 0], h: 5.0 },
        { at: [-iw / 2 - 0.35, 8.5, wz], facing: [1, -0.45, 0], h: 5.0 },
      ]),
    ]);

    // Shell colliders: floor, upper attic, side walls, front and back doorway piers and lintels.
    shape.solidBox(0, 0, w, d, floorY);
    shape.upon(ceil, 0, () => shape.solidBox(0, 0, w, d, ridge));
    for (const side of [-1, 1]) shape.solidBox(side * (w / 2 - thick / 2), 0, thick, d, ceil);
    for (const side of [-1, 1]) shape.solidBox(side * 3.4, d / 2 - thick / 2, 4.2, thick, ceil);
    shape.upon(floorY + 2.7, 0, () => shape.solidBox(0, d / 2 - thick / 2, 2.6, thick, ceil));
    for (const side of [-1, 1]) shape.solidBox(side * 3.3, -d / 2 + thick / 2, 4.4, thick, ceil);
    shape.upon(floorY + 2.3, 0, () => shape.solidBox(0, -d / 2 + thick / 2, 2.2, thick, ceil));
  });
}

/** Everything in the yard, and in the garden behind the towers. */
function furnish(shape) {
  const put = (thing, x, z, turn, ...more) => shape.place([x, 0, z], turn, () => thing(shape, ...more));

  // Supper, in the middle of it all.
  put(cookfire, 12.5, 20.5, 0);
  for (const turn of [20, 110, 200]) put(bench, 12.5 + 3.1 * Math.sin((turn * Math.PI) / 180), 20.5 + 3.1 * Math.cos((turn * Math.PI) / 180), turn);
  put(leekcrate, 17.7, 14.9, 24);
  put(crate, 16.6, 15.7, -10, 0.9);
  for (const [x, z] of [[17.9, 13.6], [16.6, 14.5]]) put(sack, x, z, x * 50);
  for (const [x, z] of [[19.1, 12.6], [19.2, 13.7]]) put(barrel, x, z, x * 40);

  // Tents along the wall, and the boat.
  [shape.paints.cloth, OCHRE, RED].forEach((cloth, i) => put(tent, 23 + 1.69 * i, 24.9 - 3.18 * i, -118, cloth));
  put(boat, 32.7, 10.4, 242, GREEN);
  put(barrel, 30.2, 5.8, 20);
  for (const [x, z, turn, size] of [[31.4, 5, 15, 0.8], [20.9, 28.9, 30, 0.9]]) put(crate, x, z, turn, size);

  // Washing, high above everybody's head.
  washing(shape, [14.6, 5.6, 12.2], [16.6, 5.8, 33], 0.7, [['sheet', 0.13, WHITE], ['shirt', 0.24, RED], ['legs', 0.33, WHITE], ['blanket', 0.45, OCHRE], ['shirt', 0.56, shape.paints.cloth], ['sock', 0.63, RED], ['sheet', 0.74, PLUM], ['legs', 0.86, GREEN]]);
  washing(shape, [22.8, 5.7, 9.6], [28.2, 5.6, 25.6], 0.6, [['shirt', 0.15, OCHRE], ['sheet', 0.28, WHITE], ['shirt', 0.41, GREEN], ['blanket', 0.55, RED], ['sock', 0.64, OCHRE], ['sock', 0.68, WHITE], ['legs', 0.79, shape.paints.cloth]]);

  // The garden, with a tree.
  put(kerb, 9.4, -26, 0);
  put(bench, 9.2, -22.6, 50);
  put(well, 18, -25.4, -20);
  put(leekbed, 0.6, -34.2, -18.5, 5);
  put(leekbed, 1.4, -31.9, -18.5, 8);
  put(sack, 4.6, -33.2, 70);

  for (const [x, z] of [[5.3, 25], [20.4, 26.6], [2.2, 9.6], [12.6, -21.4]]) put(brazier, x, z, 0);
}
