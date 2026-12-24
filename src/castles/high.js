// The high castle: a dark stronghold on a crag, seen from more than two kilometres away.
//
// Only its outline and its largest shapes can be made out from there, so it is built from a few massive tiers
// that climb towards one great spire standing off centre.

import { arched, banner, box, curtain, doors, facing, floor, inRow, spire, tower, wallWith } from './parts.js';
import { paint } from './shape.js';
import { rect, ring, round, sweep } from './walls.js';

export const style = {
  seed: 47,
  deep: 25,
  gate: 36,
  paints: {
    stone: paint(0x8f8376, 0x736a64, 0.06),
    trim: paint(0xaa9c88, 0x978a78, 0.04),
    roof: paint(0x4a625e, 0x5b756c, 0.08),
    floor: paint(0x7c7268, 0x6c645d, 0.05),
    wood: paint(0x5f4430, 0x4c3626, 0.12, 0.9),
    iron: paint(0x2f2e33),
    dark: paint(0x17161b, 0x201e25),
    gold: paint(0xd9a441, 0xc98f30),
    cloth: paint(0xb06a1e, 0x995817, 0.05),
  },
};

const big = { out: 1.2, rise: 1.6, thick: 1, tooth: 2, pitch: 4.4, corbels: 3.2 };

export function draw(shape) {
  outerWard(shape);
  innerWard(shape);
  keep(shape);
  approach(shape);
}

const drum = (shape, [x, z], r, options, ...windows) => shape.place([x, 0, z], 0, () => {
  tower(shape, round(12, r), {
    battle: big, foot: 1.2, slope: 8, taper: 0.8, ...options,
    openings: windows.map(([degrees, y, w = 1.6, h = 5]) => arched(facing(12, degrees), 0, y, w, h, { trim: 0.45, depth: 1.4 })),
  });
});

function outerWard(shape) {
  const [A, B, C, D, E, F] = [[-37, 24], [38, 22], [45, -12], [26, -39], [-20, -42], [-46, -10]];
  const side = (a, b, height) => curtain(shape, a, b, { height, thick: 4, foot: 1.4, slope: 9, battle: big });
  side(A, [-13, 31], 20);
  side([13, 31], B, 20);
  side(B, C, 19);
  side(C, D, 21);
  side(D, E, 21);
  side(E, F, 22);
  side(F, A, 21);
  drum(shape, A, 8.2, { height: 32 }, [0, 20], [-60, 20]);
  drum(shape, B, 7.6, { height: 27 }, [0, 16]);
  drum(shape, C, 7.4, { height: 33 }, [30, 22]);
  drum(shape, D, 7.4, { height: 30 });
  drum(shape, E, 7.4, { height: 34 });
  drum(shape, F, 7.6, { height: 38 }, [0, 26], [-90, 26]);
}

function innerWard(shape) {
  const [A, B, C, D] = [[-24, 6], [27, 5], [24, -26], [-20, -27]];
  const side = (a, b, height) => curtain(shape, a, b, { height, thick: 4, foot: 1, battle: big });
  side(A, B, 38);
  side(B, C, 36);
  side(C, D, 38);
  side(D, A, 40);
  drum(shape, A, 7.8, { height: 56 }, [0, 43], [-60, 43]);
  drum(shape, B, 7.2, { height: 47 }, [0, 36]);
  drum(shape, C, 7.2, { height: 50 });
  drum(shape, D, 7.4, { height: 52 });
}

function keep(shape) {
  shape.place([-1, 0, -11], 18, () => {
    tower(shape, rect(30, 24), { height: 64, foot: 0, taper: 1, battle: big, openings: inRow(3, 7, arched(0, 0, 40, 3.2, 17, { trim: 0.8, depth: 2 })) });
    spire(shape, rect(20, 14), 64.4, 12, { over: 0.4 });
  });
  shape.place([12, 0, -13], 0, () => {
    tower(shape, round(12, 8.4), { height: 80, foot: 0, taper: 1.4, battle: { ...big, out: 1.6 }, openings: [0, -60, -120].map((d) => arched(facing(12, d), 0, 62, 2.2, 11, { trim: 0.6, depth: 1.6 })) });
    spire(shape, round(12, 7.4), 80.2, 21, { flare: 0.12, tip: 5, over: 0.4 });
  });
}

function approach(shape) {
  const gateway = { side: 0, u: 0, y: 0, w: 7, h: 11, bends: 4, trim: 1, depth: 2.4, back: doors };
  curtain(shape, [-9, 39], [9, 39], { height: 26, foot: 0, battle: big, thick: 6, openings: [{ side: 0, u: 0, y: 0, w: 10.5, h: 20, bends: 5, depth: 2, back: wallWith([gateway]) }] });
  for (const [x, height] of [[-13, 36], [13, 33]]) drum(shape, [x, 35], 7, { height }, [0, 24]);
}
