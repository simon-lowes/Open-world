// The lake castle: slender ivory towers with deep blue roofs, rising straight from the edge of an island.
//
// Its gate looks east, but most people see it from the south, across the water. That is its left side here:
// from there z runs from left to right, and the towers climb from both ends to the tallest one.

import { arched, banner, chimney, curtain, doors, facing, hall, inRow, tower } from './parts.js';
import { paint } from './shape.js';
import { rect, round } from './walls.js';

export const style = {
  seed: 29,
  deep: 8,
  gate: 38,
  paints: {
    stone: paint(0xe9dfca, 0xd6cab4, 0.04),
    trim: paint(0xf4eee0, 0xe9e0cc, 0.03),
    roof: paint(0x2f4f86, 0x3c6097, 0.09),
    floor: paint(0xc4b79d, 0xb3a68d, 0.05),
    wood: paint(0x7a5638, 0x65452e, 0.12, 0.9),
    iron: paint(0x35343a),
    dark: paint(0x20263a, 0x2b3249),
    gold: paint(0xe2ae48, 0xd39a35),
    cloth: paint(0x27488f, 0x1f3b7a, 0.05),
  },
};

export function draw(shape) {
  walls(shape);
  gatehouse(shape);
  palace(shape);
  chapel(shape);
  highTower(shape);
  shape.place([22, 0, -4], 4, () => {
    hall(shape, 11, 28, { eaves: 14, ridge: 27, flare: 0.1, openings: [...inRow(4, 6, arched(1, 0, 6, 1.6, 5)), arched(0, 0, 6, 2, 5)] });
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

/** Walls around the island. On the lake side a covered gallery with open arches runs along them. */
function walls(shape) {
  const [SE, NE, N, NW, W, SW, S] = [[-28, 32], [26, 34], [42, 4], [28, -32], [-4, -43], [-31, -29], [-42, 1]];
  const plain = (a, b, height) => curtain(shape, a, b, { height, foot: 0.5, ledges: [height - 3.4] });
  plain(SE, [-7, 37], 12);
  plain([7, 37], NE, 12);
  plain(NE, N, 11);
  plain(N, NW, 12);
  plain(NW, W, 12);
  plain(W, SW, 12);
  plain(SW, S, 15);
  plain(S, SE, 15);
  turret(shape, ...SE, 4.2, 10, { height: 22, roof: 17 }, [-90, 15], [-45, 15], [0, 15]);
  turret(shape, ...NE, 4, 10, { height: 19, roof: 15 }, [0, 12], [45, 12]);
  turret(shape, ...N, 4.4, 10, { height: 21, roof: 16 }, [90, 14]);
  turret(shape, ...NW, 4.2, 10, { height: 25, roof: 17 }, [140, 18]);
  turret(shape, ...W, 4, 10, { height: 18, roof: 15 }, [180, 11]);
  turret(shape, ...SW, 4.6, 12, { height: 20, roof: 18 }, [-90, 12], [-120, 12], [-60, 12]);
  turret(shape, ...S, 5.2, 12, { height: 16, roof: 15 }, [-90, 10], [-120, 10], [-60, 10]);
}

function gatehouse(shape) {
  const gateway = { side: 0, u: 0, y: 0, w: 5, h: 7.2, arch: 0.3, bends: 4, trim: 0.7, depth: 2, back: doors };
  shape.place([0, 0, 33], 0, () => {
    hall(shape, 12, 14, { eaves: 16, ridge: 28, from: -8, openings: [gateway, ...inRow(3, 2.2, arched(0, 0, 10.4, 1.1, 3.4)), arched(0, 0, 18, 1.6, 3)] });
    shape.solidBox(0, 0, 12, 14, 28);
  });
  turret(shape, -7.6, 38.5, 3.3, 10, { height: 25, roof: 15 }, [0, 18], [-90, 18], [0, 10]);
  turret(shape, 7.6, 38.5, 3.3, 10, { height: 22, roof: 14 }, [0, 15], [90, 15]);
}

/** The palace along the lake: two rows of tall windows under a steep roof with dormers. */
function palace(shape) {
  shape.place([-9, 0, -12], 0, () => {
    hall(shape, 15, 34, {
      eaves: 27, ridge: 43,
      openings: [
        ...inRow(6, 5, arched(3, 0, 18, 1.9, 6)), ...inRow(6, 5, arched(3, 0, 9, 1.6, 5)),
        ...inRow(4, 6.5, arched(1, 0, 17, 1.6, 5)), arched(2, 0, 16, 3, 7), arched(2, 0, 29, 1.6, 4),
      ],
    });
    for (const z of [-11, -3.5, 4, 11.5]) {
      shape.place([-4.4, 28.5, z], -90, () => hall(shape, 2.6, 4.4, { eaves: 3.3, ridge: 6.2, from: 0, over: 0.3, openings: [arched(0, 0, 0.6, 1.1, 1.9, { trim: 0 })] }));
    }
    for (const z of [-7.5, 7.5]) shape.place([-7.5, 25.5, z], -90, () => banner(shape, 2.2, 14));
    shape.place([2.6, 0, -8], 0, () => chimney(shape, 1.8, 3, 34, 46));
    shape.place([2.6, 0, 8], 0, () => chimney(shape, 1.8, 3, 34, 45));
  });
  turret(shape, -17, -30, 3.6, 10, { height: 35, roof: 17 }, [-90, 28], [-90, 18], [-135, 28]);
  turret(shape, -15, 8, 4.2, 12, { height: 42, roof: 20 }, [-90, 34], [-60, 34], [-120, 34], [-90, 22], [-90, 11]);
}

/** A tall-windowed chapel between the palace and the gate. */
function chapel(shape) {
  shape.place([-8, 0, 21], 0, () => {
    hall(shape, 11, 17, { eaves: 19, ridge: 33, openings: [...inRow(4, 3.8, arched(3, 0, 7, 1.7, 9.5, { arch: 0.5 })), arched(0, 0, 9, 3, 7, { arch: 0.5 })] });
  });
  turret(shape, -2, 30.5, 3, 10, { height: 32, roof: 15 }, [-90, 26], [0, 26]);
}

/** The tower that crowns it all, with a gallery and a slimmer top. */
function highTower(shape) {
  turret(shape, 6, -7, 5.4, 12, { height: 52, head: 'open', battle: { out: 1.3, corbels: 1.4 }, w: 1.2, h: 3.6 }, [-90, 45], [-90, 34], [0, 45], [180, 45]);
  shape.place([6, 0, -7], 0, () => {
    tower(shape, round(12, 3.9), { from: 52, height: 61, taper: 0, head: 'eaves', roof: 19.5, flare: 0.16, tip: 3, openings: [-90, -30, 30, 90, 150, 210].map((d) => arched(facing(12, d), 0, 54.5, 1, 3.6, { trim: 0.2 })) });
  });
  turret(shape, 13, 10, 3.2, 10, { height: 38, roof: 16 }, [0, 31], [-90, 31]);
}
