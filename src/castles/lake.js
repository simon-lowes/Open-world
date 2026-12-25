// The lake castle: slender ivory towers with deep blue roofs, rising straight from the edge of an island.
//
// Its gate looks east, but most people see it from the south, across the water. That is its left side here:
// from there z runs from left to right, and the towers climb from both ends to the tallest one.

import { arched, banner, chimney, curtain, doors, facing, hall, inRow, solidGate, tower } from './parts.js';
import { paint } from './shape.js';
import { round } from './walls.js';

export const style = {
  seed: 29,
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
  },
};

export function draw(shape) {
  walls(shape);
  gatehouse(shape);
  palace(shape);
  chapel(shape);
  highTower(shape);
  shape.place([22, 0, -4], 4, () => {
    hall(shape, 11, 28, { eaves: 14, ridge: 27, openings: [...inRow(4, 6, arched(1, 0, 6, 1.6, 5)), arched(0, 0, 6, 2, 5)] });
    shape.place([-2.5, 0, 5], 0, () => chimney(shape, 1.8, 2.2, 18, 29));
  });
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

function gatehouse(shape) {
  const gateway = { side: 0, u: 0, y: 0, w: 5, h: 7.2, arch: 0.3, bends: 4, trim: 0.7, depth: 2, back: doors };
  shape.place([0, 0, 33], 0, () => {
    hall(shape, 12, 14, { eaves: 16, ridge: 28, from: -8, openings: [gateway, ...inRow(3, 2.2, arched(0, 0, 10.4, 1.1, 3.4)), arched(0, 0, 18, 1.6, 3)] });
  });
  shape.place([0, 0, 40], 0, () => solidGate(shape, { width: 12, gap: 5, depth: 2, y1: 28 }));
  turret(shape, -7.6, 38.5, 3.3, 10, { height: 25, roof: 15, flag: [4.5, 6, 1.5] }, [-90, 18], [0, 21]);
  turret(shape, 7.6, 38.5, 3.3, 10, { height: 22, roof: 14 }, [90, 15], [0, 18]);
  for (const [x, y] of [[-7.6, 19.5], [7.6, 16.5]]) shape.place([x, y, 41.8], 0, () => banner(shape, 1.9, 10.5));
}

/** The palace along the lake: a row of very tall windows under a steep roof with dormers. */
function palace(shape) {
  shape.place([-9, 0, -12], 0, () => {
    hall(shape, 15, 34, {
      eaves: 27, ridge: 43,
      openings: [
        ...inRow(5, 4.6, arched(3, 0, 15, 2.1, 9.2)),
        ...inRow(4, 6.5, arched(1, 0, 17, 1.6, 5)), arched(2, 0, 16, 3, 7), arched(2, 0, 29, 1.6, 4),
      ],
    });
    for (const z of [-11, -3.5, 4, 11.5]) {
      shape.place([-4.4, 28.5, z], -90, () => hall(shape, 2.6, 4.4, { eaves: 3.3, ridge: 6.2, from: 0, over: 0.3, openings: [arched(0, 0, 0.6, 1.1, 1.9, { trim: 0 })] }));
    }
    for (const z of [-12.4, 12.4]) shape.place([-7.5, 25.8, z], -90, () => banner(shape, 2.7, 13));
    shape.place([2.6, 0, -8], 0, () => chimney(shape, 1.8, 3, 34, 46));
    shape.place([2.6, 0, 8], 0, () => chimney(shape, 1.8, 3, 34, 45));
  });
  turret(shape, -17, -30, 3.6, 10, { height: 35, roof: 17, flag: [4.5, 6, 1.5] }, [-90, 28], [-90, 18], [-135, 28]);
  turret(shape, -15, 8, 4.2, 12, { height: 42, roof: 20, flag: [5, 7, 1.8] }, [-90, 34], [-60, 34], [-120, 34], [-90, 22]);
}

/** A chapel with pointed windows between the palace and the gate. */
function chapel(shape) {
  shape.place([-8, 0, 21], 0, () => {
    hall(shape, 11, 17, { eaves: 23, ridge: 37, openings: [...inRow(4, 3.8, arched(3, 0, 12, 1.7, 9.2, { arch: 0.5 })), arched(0, 0, 11, 3, 8, { arch: 0.5 })] });
  });
  turret(shape, -2, 30.5, 3, 10, { height: 33, roof: 15 }, [-90, 27], [0, 27]);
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
  turret(shape, 13, 10, 3.2, 10, { height: 38, roof: 16 }, [0, 31], [-90, 31]);
}
