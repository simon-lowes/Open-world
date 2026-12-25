// The high castle: a dark stronghold on a crag, seen from more than two kilometres away.
//
// Only its outline and its largest shapes can be made out from there, so it is built from a few massive tiers.
// They climb from the left like the ridge of a mountain, up to one great spire, and drop steeply on its right.

import { arched, banner, curtain, doors, facing, flagpole, floor, hall, inRow, solidGate, spire, stairs, tower, wallWith } from './parts.js';
import { paint } from './shape.js';
import { rect, round } from './walls.js';

const STEPS = 20;
const TERRACE = STEPS * 0.42; // height of the gate and the outer yard, at the top of the steps

export const style = {
  seed: 47,
  deep: 25,
  fine: 0.7,
  gate: { y: TERRACE, z: 27.6 },
  paints: {
    stone: paint(0xc9b8a2, 0xa39484, 0.06),
    trim: paint(0xddcfb8, 0xc8b9a4, 0.04),
    roof: paint(0xab5f30, 0x8c4e2c, 0.08),
    floor: paint(0x857a6e, 0x746a61, 0.05),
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
  innerWard(shape);
  keep(shape);
  spireTower(shape);
  gate(shape);
  approach(shape);
}

/** An eight-sided tower with a few large windows: [degrees from the front, height]. */
function octagon(shape, [x, z], r, options, ...windows) {
  shape.place([x, 0, z], 0, () => tower(shape, round(8, r), {
    battle, foot: 1.6, slope: 12, taper: 0.8, ...options,
    openings: windows.map(([degrees, y]) => arched(facing(8, degrees), 0, y, 1.9, 6, { trim: 0.5, depth: 1.4 })),
  }));
}

function outerWard(shape) {
  const [A, B, C, D, E, F] = [[-36, 21], [36, 20], [43.5, -13], [22, -40], [-19, -41], [-44, -11]];
  const [left, right] = [[-13, 26], [13, 26]];
  const side = (a, b, height) => curtain(shape, a, b, { height, thick: 4, foot: 1.6, slope: 12, battle });
  side(A, left, 21);
  side(right, B, 21);
  side(B, C, 20);
  side(C, D, 21);
  side(D, E, 21);
  side(E, F, 23);
  side(F, A, 22);
  octagon(shape, A, 8.6, { height: 33 }, [0, 21], [-90, 21]);
  octagon(shape, B, 8, { height: 28 }, [0, 17]);
  octagon(shape, C, 7.8, { height: 35 }, [45, 24]);
  octagon(shape, D, 7.6, { height: 31 }, [180, 20]);
  octagon(shape, E, 7.6, { height: 33 }, [180, 22]);
  octagon(shape, F, 8.4, { height: 43, flag: [14, 9, 4] }, [0, 31], [-90, 31], [-45, 18]);
  floor(shape, [left, right, B, C, D, E, F, A], TERRACE);
  shape.place([-22, 0, 15.4], -102, () => hall(shape, 7, 13, { from: TERRACE, eaves: 22, ridge: 32 }));
  shape.place([25, 0, 14.6], 104, () => hall(shape, 7, 14, { from: TERRACE, eaves: 20.5, ridge: 30 }));
}

/** The second tier: high walls with giant blind arches between their piers. */
function innerWard(shape) {
  const [A, B, C, D] = [[-26.5, 3], [26.5, 3], [20, -22], [-18, -24]];
  const side = (a, b, height, arches) => curtain(shape, a, b, {
    height, thick: 4, from: TERRACE, battle,
    openings: inRow(arches, 9.4, { side: 0, u: 0, y: 14, w: 6.6, h: height - 19, arch: 0.4, bends: 3, depth: 1.8, back: wallWith([]) }),
  });
  side(A, B, 43, 4);
  side(B, C, 41, 1);
  side(C, D, 42, 2);
  side(D, A, 45, 1);
  octagon(shape, A, 8, { height: 57, from: TERRACE }, [0, 45], [-90, 45]);
  octagon(shape, B, 7.6, { height: 48, from: TERRACE }, [0, 36]);
  octagon(shape, C, 7.4, { height: 53, from: TERRACE });
  octagon(shape, D, 7.4, { height: 50, from: TERRACE }, [-90, 38]);
}

/** The third tier: a great hall with three tall windows, and a tower at its shoulder. */
function keep(shape) {
  shape.place([-4, 0, -14], 12, () => {
    const windows = inRow(3, 6.6, arched(0, 0, 38, 3.4, 17, { arch: 0.3, bends: 3, trim: 0.8, depth: 2 }));
    tower(shape, rect(29, 23), { height: 60, from: TERRACE, taper: 1, battle, openings: [...windows, ...inRow(2, 7, { ...windows[1], side: 3 })] });
    spire(shape, rect(22, 16), 60.4, 13, { over: 0.4 });
  });
  octagon(shape, [-14, -12], 7.2, { height: 69, from: TERRACE, flag: [14, 9, 4] }, [0, 57], [-90, 57]);
}

/** The tower everyone looks at, with four pinnacles around the foot of its spire. */
function spireTower(shape) {
  octagon(shape, [11, -9.5], 9.2, { height: 71, from: TERRACE, taper: 1 }, [0, 57], [-90, 57], [90, 57]);
  shape.place([11, 0, -9.5], 0, () => {
    spire(shape, round(8, 8.4), 71.2, 29.5, { flare: 0.06, tip: 5, over: 0.4 });
    for (const angle of [45, 135, 225, 315]) {
      const [x, z] = [9 * Math.sin((angle * Math.PI) / 180), 9 * Math.cos((angle * Math.PI) / 180)];
      shape.place([x, 0, z], 0, () => tower(shape, round(6, 1.8), { from: 64, bracket: 4, height: 79, taper: 0, head: 'eaves', roof: 11, tip: 2 }));
    }
  });
}

/** One sloping block with a giant arch, and the gate at the back of it. */
function gate(shape) {
  const gateway = { side: 0, u: 0, y: TERRACE, w: 7, h: 10.5, bends: 4, trim: 1, depth: 2.4, back: doors };
  const arch = { side: 0, u: 0, y: TERRACE, w: 10.6, h: 19, bends: 5, depth: 2, back: wallWith([gateway, ...inRow(3, 2.3, arched(0, 0, TERRACE + 12.4, 1.1, 4, { arch: 0.5, trim: 0 }))]) };
  shape.place([0, 0, 25], 0, () => {
    tower(shape, rect(27, 14), { height: 32, slope: TERRACE, foot: 1, taper: 0, battle, openings: [arch], solid: false });
  });
  shape.place([0, 0, 32], 0, () => {
    solidGate(shape, { width: 27, gap: 10.6, depth: 4.4, y1: 32 });
    for (const x of [-9.4, 9.4]) shape.place([x, 28, 0], 0, () => banner(shape, 3.6, 15));
  });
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
