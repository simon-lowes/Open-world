// Rooms inside a castle: inner walls that stop daylight leaking at the seams, floors, beamed ceilings, folded door leaves,
// and the cold hearths and oak furniture left behind when people fled. Everything is drawn on the current part's origin.

import { lightUp } from './glow.js';
import { box } from './parts.js';
import { paint } from './shape.js';
import { pole } from './things.js';
import { panels, rect, ring, round, sweep, wall } from './walls.js';

export const open = () => {}; // an opening that nothing closes

const ASH = paint(0x6d6964, 0x56524e, 0.08);
const SOUP = paint(0x7c7a52, 0x676544, 0.06); // cold broth left in the pot
const LINEN = paint(0xe8dfc8, 0xd8cdb3, 0.04);
const QUILT = paint(0x88242c, 0x701c24, 0.06);
const BREAD = paint(0xc48b47, 0xad7638, 0.07);
const POTTERY = paint(0x9a6445, 0x825136, 0.08);
const CHARRED = paint(0x2d2724, 0x201c1a, 0.08);
const STEM = paint(0xe4e6c9, 0xd4d9b5, 0.04);
const LEAF = paint(0x4d8248, 0x3e6e3e, 0.09);
const BEAM = paint(0x634730, 0x523926, 0.08, 0.8);
const PARCHMENT = paint(0xdfd3b4, 0xcfc09c, 0.04);
const SOOT = paint(0x3b3636, 0x2f2b2b, 0.06); // warm charcoal stone back so iron stands out inside hearths
const HEARTH_IRON = paint(0x5a5760, 0x48464e, 0.06);

/**
 * Draw the four inward-facing walls of a rectangular room, plus unseen sheets inside the middle of each wall so no real-time
 * sunlight slips through the corners or along the floor.
 *   w, d, thick     outer width, outer depth, and wall thickness
 *   floorY, ceilY   floor and ceiling heights of the room
 *   openings        pierced exterior openings, given in the same side numbers (0 front, 1 right, 2 back, 3 left) and `u`
 *                   offsets as the outer shell; each inner wall flips `u` because it runs the opposite way
 *   sideMap         optional map from outer side number to inner side number 0..3 (for multi-corner shells like the keep)
 */
export function roomWalls(shape, { w, d, thick, floorY, ceilY, openings = [], sideMap = [0, 1, 2, 3], tall = 3.6, fine = 1 }) {
  const [iw, id] = [w - 2 * thick, d - 2 * thick];
  const over = 0.4; // each inner wall reaches past its corners into the wall thickness
  const mid = thick - 0.08; // behind any 0.8 m recessed exterior closed window, still blocking corner and base shadow leaks
  const defs = [
    { side: 0, len: iw + 2 * over, at: (u, y, dent = 0) => [iw / 2 + over - u, y, d / 2 - thick + dent], mid: (u, y) => [iw / 2 + over - u, y, d / 2 - mid] },
    { side: 1, len: id + 2 * over, at: (u, y, dent = 0) => [w / 2 - thick + dent, y, u - id / 2 - over], mid: (u, y) => [w / 2 - mid, y, u - id / 2 - over] },
    { side: 2, len: iw + 2 * over, at: (u, y, dent = 0) => [u - iw / 2 - over, y, -d / 2 + thick - dent], mid: (u, y) => [u - iw / 2 - over, y, -d / 2 + mid] },
    { side: 3, len: id + 2 * over, at: (u, y, dent = 0) => [-w / 2 + thick - dent, y, id / 2 + over - u], mid: (u, y) => [-w / 2 + mid, y, id / 2 + over - u] },
  ];
  for (const def of defs) {
    const own = openings
      .filter((o) => sideMap[o.side] === def.side)
      .map((o) => ({
        ...o,
        u: -o.u,
        trim: o.trim ? Math.min(o.trim, 0.28) : 0,
        depth: o.innerBack ? (o.innerDepth ?? 0.35) : 0,
        sill: Boolean(o.innerBack && o.sill !== false),
        back: o.innerBack ?? open,
      }));
    wall(shape, { length: def.len }, def.at, floorY - 0.1, ceilY + 0.1, { tall, fine, light: 0.96, openings: own });
    const bare = own.filter((o) => o.back === open).map((o) => ({ ...o, trim: 0, depth: 0 }));
    wall(shape, { length: def.len }, def.mid, floorY - 1, ceilY + 0.2, { tall: 99, fine: 0.2, openings: bare });
  }
}

/** A two-sided dividing wall inside a room, running along x from x0 to x1 between z - thick/2 and z + thick/2. */
export function partition(shape, { x0, x1, z, thick, floorY, ceilY, openings = [], tall = 3.6 }) {
  const len = x1 - x0;
  const front = z + thick / 2;
  const back = z - thick / 2;
  // Front face (+z), back face (-z), and unseen blocker sheet at z.
  const frontOwn = openings.map((o) => ({ ...o, depth: thick, trim: o.trim ?? 0.3, sill: false, back: open }));
  const backOwn = openings.map((o) => ({ ...o, u: -o.u, depth: 0, trim: o.trim ?? 0.3, sill: false, back: open }));
  const bare = frontOwn.map((o) => ({ ...o, trim: 0, depth: 0 }));
  wall(shape, { length: len }, (u, y, dent = 0) => [x0 + u, y, front - dent], floorY - 0.1, ceilY + 0.1, { tall, light: 0.95, openings: frontOwn });
  wall(shape, { length: len }, (u, y, dent = 0) => [x1 - u, y, back + dent], floorY - 0.1, ceilY + 0.1, { tall, light: 0.9, openings: backOwn });
  wall(shape, { length: len }, (u, y) => [x0 + u, y, z], floorY - 1, ceilY + 0.1, { tall: 99, openings: bare });
}

/** A horizontal grid of stone slabs facing up (way = 1) or wood/stone ceiling panels facing down (way = -1). */
export function gridPlane(shape, [x0, x1], [z0, z1], y, { size = 3.2, paint = shape.paints.floor, way = 1, light = 1.32 } = {}) {
  const width = x1 - x0;
  const depth = z1 - z0;
  const nz = Math.max(1, Math.round(depth / size));
  const lines = [];
  const rows = [];
  for (let i = 0; i <= nz; i++) {
    const z = way > 0 ? z1 - (depth * i) / nz : z0 + (depth * i) / nz;
    lines.push((u) => [x0 + u, y, z]);
    if (i < nz) rows.push({ paint, size, light });
  }
  panels(shape, { length: width }, lines, rows);
}

/** Timber cross-beams tucked right against the ceiling at `ceilY`. Their top stays hidden above the ceiling. */
export function beams(shape, [x0, x1], zs, ceilY, { thick = 0.36, drop = 0.48 } = {}) {
  for (const z of zs) {
    box(shape, [x0, x1], [ceilY - drop, ceilY + 0.08], [z - thick / 2, z + thick / 2], BEAM, { light: 1.15, under: true });
  }
}

/** Light up the indoor triangles drawn from `first` onward with daylight falling through open doorways and windows. */
export function daylightRoom(shape, first, lamps, base = 0.68) {
  const worldLamps = lamps.map(({ at, facing, h }) => {
    const here = shape.toWorld(at);
    const there = shape.toWorld([at[0] + facing[0], at[1] + facing[1], at[2] + facing[2]]);
    const dir = [there[0] - here[0], there[1] - here[1], there[2] - here[2]];
    const len = Math.hypot(...dir) || 1;
    return {
      at: here,
      facing: [dir[0] / len, dir[1] / len, dir[2] / len],
      color: [1.8, 1.84, 1.88],
      reach: Math.max(4.5, h * 1.15),
    };
  });
  lightUp(shape, first, worldLamps, base);
}

/** Two wooden door leaves folded flat against the inner wall beside an open doorway. Drawn at the centre of the sill, facing into the room. */
export function openLeaves(shape, width, height, { solidTop = height * 0.8 } = {}) {
  const { wood, iron } = shape.paints;
  const leafW = width / 2 - 0.06;
  const leafH = height * 0.76;
  const gap = width / 2 + 0.08;
  for (const side of [-1, 1]) {
    const [x0, x1] = [side * gap, side * (gap + leafW)].sort((a, b) => a - b);
    box(shape, [x0, x1], [0, leafH], [0, 0.14], wood, { light: 0.95, under: true });
    for (const f of [0.16, 0.5, 0.84]) {
      box(shape, [x0 + 0.02, x1 - 0.02], [leafH * f - 0.04, leafH * f + 0.04], [0.14, 0.18], iron);
    }
    if (solidTop > 0) shape.solidBox((x0 + x1) / 2, 0.11, leafW + 0.04, 0.22, solidTop);
  }
}

/** A four-sided pottery crock, jug, or bowl sitting at [x, y, z]. */
function vessel(shape, x, y, z, r, h, paint = POTTERY) {
  shape.place([x, y, z], shape.random() * 360, () => {
    sweep(shape, ring(round(4, r)), [[0, -r * 0.25], [h * 0.55, r * 0.12], [h, -r * 0.25], [h, -r * 0.58]], { paint, fine: 2 });
  });
}

/** A round golden loaf of bread sitting at [x, y, z]. */
function loaf(shape, x, y, z, r = 0.18) {
  shape.place([x, y, z], shape.random() * 360, () => {
    sweep(shape, ring(round(5, r)), [[0, -r * 0.05], [0.09, -r * 0.12], [0.15, -r * 0.65]], { paint: BREAD, fine: 2 });
  });
}

/** Cold ashes and charred split logs in a fireplace, drawn at [0, y, z]. */
function coldEmbers(shape, y, z, spread = 0.72) {
  sweep(shape, ring(round(6, spread * 0.65)), [[y, 0], [y + 0.15, -spread * 0.55]], { paint: ASH, fine: 2 });
  for (const [x, turn, lift] of [[-0.22, 18, 0.14], [0.18, -26, 0.16], [0.02, 74, 0.24]]) {
    shape.place([x, y + lift, z], turn, () => pole(shape, [-spread * 0.55, 0, 0], [spread * 0.55, 0.03, 0], 0.08, 4, CHARRED, ASH));
  }
}

/** A grand cold stone fireplace for the great hall, flush against the wall behind it (z = 0), facing +z. */
export function hallHearth(shape) {
  const { stone, trim } = shape.paints;
  // Raised kerb, firebox piers, soot back, mantel, and tapered chimney hood.
  box(shape, [-1.45, 1.45], [-0.05, 0.16], [0, 1.18], trim, { light: 0.96 });
  box(shape, [-1.4, -0.92], [0.16, 2.1], [0, 1.02], stone, { light: 0.9 });
  box(shape, [0.92, 1.4], [0.16, 2.1], [0, 1.02], stone, { light: 0.9 });
  box(shape, [-0.92, 0.92], [0.16, 2.1], [0, 0.28], SOOT, { light: 0.85 });
  box(shape, [-1.58, 1.58], [2.1, 2.52], [0, 1.18], trim, { light: 1.04, under: true });
  // Tapered hood from mantel up towards the ceiling chimney breast.
  const hood = [
    [[-1.36, 2.52, 0.98], [1.36, 2.52, 0.98], [0.9, 6.0, 0.62], [-0.9, 6.0, 0.62]],
    [[1.36, 2.52, 0.98], [1.36, 2.52, 0], [0.9, 6.0, 0], [0.9, 6.0, 0.62]],
    [[-1.36, 2.52, 0], [-1.36, 2.52, 0.98], [-0.9, 6.0, 0.62], [-0.9, 6.0, 0]],
  ];
  for (const [a, b, c, d] of hood) shape.quad(a, b, c, d, shape.shade(stone, 4, 0.92));
  // Cold iron andirons and dead wood.
  for (const x of [-0.52, 0.52]) {
    box(shape, [x - 0.04, x + 0.04], [0.16, 0.62], [0.76, 0.84], HEARTH_IRON, { light: 1.15 });
    box(shape, [x - 0.04, x + 0.04], [0.16, 0.24], [0.32, 0.84], HEARTH_IRON, { light: 1.15 });
  }
  coldEmbers(shape, 0.16, 0.56, 0.72);
  shape.solidBox(0, 0.6, 2.95, 1.24, 3.2);
}

/** A wide cooking hearth with a bread oven and cold hanging iron pot, flush against z = 0, facing +z. */
export function kitchenHearth(shape, toCorner = 0) {
  const { stone, trim, wood } = shape.paints;
  // Hearth slab, cooking recess, and bread oven block to the left (local -x when facing +z, i.e. toward the east wall).
  box(shape, [-2.1, 2.1], [-0.05, 0.16], [0, 1.28], trim, { light: 0.95 });
  box(shape, [-2.05, -0.75], [0.16, 2.05], [0, 1.15], stone, { light: 0.92 }); // oven masonry
  box(shape, [-1.72, -1.08], [0.92, 1.5], [1.15, 1.2], SOOT, { light: 0.8 }); // oven mouth
  box(shape, [-1.8, -1.0], [0.84, 0.92], [1.15, 1.38], trim, { light: 1.04 }); // oven sill
  box(shape, [1.58, 2.05], [0.16, 2.05], [0, 1.15], stone, { light: 0.9 });
  box(shape, [-0.75, 1.58], [0.16, 2.05], [0, 0.28], SOOT, { light: 0.88 });
  box(shape, [-2.22, 2.22], [2.05, 2.42], [0, 1.34], trim, { light: 1.05, under: true });
  // Hood rising to meet the kitchen plank ceiling at 5.1 m.
  const hood = [
    [[-2.02, 2.42, 1.14], [2.02, 2.42, 1.14], [1.3, 5.1, 0.68], [-1.3, 5.1, 0.68]],
    [[2.02, 2.42, 1.14], [2.02, 2.42, 0], [1.3, 5.1, 0], [1.3, 5.1, 0.68]],
    [[-2.02, 2.42, 0], [-2.02, 2.42, 1.14], [-1.3, 5.1, 0.68], [-1.3, 5.1, 0]],
  ];
  for (const [a, b, c, d] of hood) shape.quad(a, b, c, d, shape.shade(stone, 3.5, 0.9));
  // Iron crane bar, chain, and cauldron full of cold soup above charred logs.
  pole(shape, [1.52, 1.72, 0.68], [0.22, 1.72, 0.68], 0.032, 4, HEARTH_IRON);
  pole(shape, [0.4, 1.24, 0.68], [0.4, 1.72, 0.68], 0.025, 4, HEARTH_IRON);
  shape.place([0.4, 0, 0.68], 0, () => {
    sweep(shape, ring(round(7, 0.44)), [[0.62, -0.28], [0.76, 0.02], [1.06, 0.04], [1.22, -0.04], [1.22, -0.1, SOOT], [1.14, -0.1, SOUP], [1.14, -0.4, SOUP]], { paint: HEARTH_IRON });
  });
  coldEmbers(shape, 0.16, 0.68, 0.65);
  // Wooden baker's peel leaning beside the oven mouth.
  pole(shape, [-1.9, 0.16, 1.38], [-1.62, 1.92, 1.16], 0.03, 4, wood);
  box(shape, [-1.98, -1.78], [0.16, 0.44], [1.34, 1.4], wood, { light: 1.15 });
  // Extend the solid box to `toCorner` along -x so no narrow gap opens beside the adjacent wall.
  const left = -2.2 - toCorner;
  const right = 2.2;
  shape.solidBox((left + right) / 2, 0.72, right - left, 1.44, 3.0);
}

/** A smaller cold stone hearth for the keep bedroom, flush against z = 0, facing +z. */
export function chamberHearth(shape) {
  const { stone, trim } = shape.paints;
  box(shape, [-1.05, 1.05], [-0.05, 0.14], [0, 0.92], trim, { light: 0.96 });
  box(shape, [-1.0, -0.64], [0.14, 1.8], [0, 0.8], stone, { light: 0.9 });
  box(shape, [0.64, 1.0], [0.14, 1.8], [0, 0.8], stone, { light: 0.9 });
  box(shape, [-0.64, 0.64], [0.14, 1.8], [0, 0.24], SOOT, { light: 0.85 });
  box(shape, [-1.18, 1.18], [1.8, 2.1], [0, 0.96], trim, { light: 1.05, under: true });
  const hood = [
    [[-0.95, 2.1, 0.76], [0.95, 2.1, 0.76], [0.62, 4.9, 0.46], [-0.62, 4.9, 0.46]],
    [[0.95, 2.1, 0.76], [0.95, 2.1, 0], [0.62, 4.9, 0], [0.62, 4.9, 0.46]],
    [[-0.95, 2.1, 0], [-0.95, 2.1, 0.76], [-0.62, 4.9, 0.46], [-0.62, 4.9, 0]],
  ];
  for (const [a, b, c, d] of hood) shape.quad(a, b, c, d, shape.shade(stone, 3, 0.92));
  for (const x of [-0.34, 0.34]) box(shape, [x - 0.035, x + 0.035], [0.14, 0.48], [0.56, 0.63], HEARTH_IRON, { light: 1.15 });
  coldEmbers(shape, 0.14, 0.42, 0.5);
  shape.solidBox(0, 0.49, 2.36, 0.98, 2.6);
}

/** A warm burning stone fireplace flush against z = 0, facing +z. Its flame is large enough to rest beside. */
export function burningHearth(shape, { wide = 2.6, hoodTop = 5.6, fireSize = 0.78 } = {}) {
  const { stone, trim, wood } = shape.paints;
  const half = wide / 2;
  box(shape, [-half, half], [-0.05, 0.16], [0, 1.16], trim, { light: 0.96 });
  box(shape, [-half + 0.04, -half + 0.48], [0.16, 2.05], [0, 1.0], stone, { light: 0.92 });
  box(shape, [half - 0.48, half - 0.04], [0.16, 2.05], [0, 1.0], stone, { light: 0.92 });
  box(shape, [-half + 0.48, half - 0.48], [0.16, 2.05], [0, 0.28], SOOT, { light: 0.85 });
  box(shape, [-half - 0.12, half + 0.12], [2.05, 2.45], [0, 1.18], trim, { light: 1.04, under: true });
  const hood = [
    [[-half + 0.08, 2.45, 0.98], [half - 0.08, 2.45, 0.98], [half * 0.65, hoodTop, 0.58], [-half * 0.65, hoodTop, 0.58]],
    [[half - 0.08, 2.45, 0.98], [half - 0.08, 2.45, 0], [half * 0.65, hoodTop, 0], [half * 0.65, hoodTop, 0.58]],
    [[-half + 0.08, 2.45, 0], [-half + 0.08, 2.45, 0.98], [-half * 0.65, hoodTop, 0.58], [-half * 0.65, hoodTop, 0]],
  ];
  for (const [a, b, c, d] of hood) shape.quad(a, b, c, d, shape.shade(stone, 3.8, 0.92));
  for (const x of [-0.46, 0.46]) {
    box(shape, [x - 0.035, x + 0.035], [0.16, 0.56], [0.74, 0.82], HEARTH_IRON, { light: 1.15 });
    box(shape, [x - 0.035, x + 0.035], [0.16, 0.23], [0.34, 0.82], HEARTH_IRON, { light: 1.15 });
  }
  for (const [x, turn, lift] of [[-0.2, 16, 0.24], [0.22, -22, 0.24], [0.02, 72, 0.34]]) {
    shape.place([x, lift, 0.56], turn, () => pole(shape, [-0.42, 0, 0], [0.42, 0.02, 0], 0.08, 4, CHARRED, wood));
  }
  shape.fire([0, 0.24, 0.56], fireSize, 0.35);
  shape.solidBox(0, 0.58, wide + 0.16, 1.16, 3.0);
}

/** A sleeping pallet on the floor, head against z = 0, stretching out to z = 1.9. Wrap rows in a wall-flush solidBox. */
export function bedroll(shape, blanket = QUILT) {
  box(shape, [-0.46, 0.46], [0, 0.15], [0.06, 1.9], LINEN, { light: 1.0 });
  box(shape, [-0.36, 0.36], [0.15, 0.26], [0.18, 0.56], LINEN, { light: 1.1 });
  box(shape, [-0.47, 0.47], [0.15, 0.22], [0.62, 1.88], blanket, { light: 1.02 });
}

/** A long oak feast table with benches along both sides, cloth runner, trenchers, and earthenware jugs. */
export function feastTable(shape, length = 7.0, { solidTop = 1.45, bare = false } = {}) {
  const { wood, cloth, gold } = shape.paints;
  const half = length / 2;
  // Trestles and heavy plank top.
  for (const z of [-half + 0.65, 0, half - 0.65]) {
    box(shape, [-0.58, 0.58], [-0.04, 0.1], [z - 0.1, z + 0.1], BEAM, { light: 0.9 });
    box(shape, [-0.46, -0.32], [0.1, 0.76], [z - 0.08, z + 0.08], wood);
    box(shape, [0.32, 0.46], [0.1, 0.76], [z - 0.08, z + 0.08], wood);
  }
  box(shape, [-0.07, 0.07], [0.24, 0.36], [-half + 0.7, half - 0.7], BEAM, { light: 0.88, under: true });
  box(shape, [-0.74, 0.74], [0.76, 0.85], [-half, half], wood, { light: 1.18, under: true });
  // Cloth runner slightly proud of the tabletop.
  box(shape, [-0.26, 0.26], [0.85, 0.885], [-half + 0.18, half - 0.18], cloth, { light: 1.05 });
  box(shape, [-0.26, 0.26], [0.62, 0.885], [half - 0.18, half - 0.14], cloth, { light: 0.95 });
  box(shape, [-0.26, 0.26], [0.62, 0.885], [-half + 0.14, -half + 0.18], cloth, { light: 0.95 });
  if (!bare) {
    // Wooden trenchers, jugs, and goblets left on the table.
    for (const z of [-2.4, -1.0, 0.4, 1.8, 2.8].filter((v) => Math.abs(v) < half - 0.4)) {
      for (const side of [-1, 1]) {
        box(shape, [side * 0.48 - 0.14, side * 0.48 + 0.14], [0.85, 0.89], [z - 0.14, z + 0.14], LINEN, { light: 0.95 });
      }
    }
    vessel(shape, -0.06, 0.885, -Math.min(1.6, half - 0.8), 0.11, 0.28, POTTERY);
    vessel(shape, 0.1, 0.885, Math.min(1.1, half - 0.9), 0.12, 0.31, POTTERY);
    vessel(shape, 0.36, 0.885, -0.35, 0.055, 0.15, gold);
    vessel(shape, -0.38, 0.885, Math.min(2.1, half - 0.6), 0.055, 0.15, gold);
    loaf(shape, 0.02, 0.885, 0.1, 0.16);
  }
  // Long benches on both sides (one slightly pushed back as if people rose in haste).
  for (const [side, turn] of [[-1, 0], [1, 6]]) {
    shape.place([side * 1.06, 0, side > 0 ? 0.12 : 0], turn, () => {
      for (const z of [-half + 0.9, half - 0.9]) box(shape, [-0.16, 0.16], [-0.04, 0.44], [z - 0.08, z + 0.08], wood);
      box(shape, [-0.22, 0.22], [0.44, 0.53], [-half + 0.35, half - 0.35], wood, { light: 1.15, under: true });
    });
  }
  // One solid keeps players from climbing onto the dishes or wedging between benches and table.
  shape.solidBox(0, 0, 2.75, length + 0.35, solidTop);
}

/** An oak sideboard with stacked bowls and a flagon, flush against z = 0, facing +z. */
export function sideboard(shape, { solidTop = 1.45 } = {}) {
  const { wood, gold } = shape.paints;
  for (const x of [-1.14, 1.14]) {
    for (const z of [0.1, 0.62]) box(shape, [x - 0.06, x + 0.06], [-0.04, 0.84], [z - 0.06, z + 0.06], wood);
  }
  box(shape, [-1.16, 1.16], [0.22, 0.29], [0.06, 0.66], wood, { light: 0.92, under: true });
  box(shape, [-1.25, 1.25], [0.84, 0.93], [0, 0.72], wood, { light: 1.18, under: true });
  vessel(shape, -0.68, 0.93, 0.36, 0.15, 0.12, POTTERY);
  vessel(shape, -0.68, 1.05, 0.36, 0.13, 0.1, LINEN);
  vessel(shape, 0.62, 0.93, 0.34, 0.1, 0.34, gold);
  shape.solidBox(0, 0.36, 2.54, 0.74, solidTop);
}

/** Heavy cook's preparation table with chopping block, loaves, cut leeks, and earthenware crock. */
export function workTable(shape) {
  const { wood } = shape.paints;
  for (const x of [-1.12, 1.12]) {
    for (const z of [-0.42, 0.42]) box(shape, [x - 0.07, x + 0.07], [-0.04, 0.78], [z - 0.07, z + 0.07], BEAM);
  }
  box(shape, [-1.14, 1.14], [0.22, 0.29], [-0.36, 0.36], wood, { light: 0.86, under: true });
  box(shape, [-1.26, 1.26], [0.78, 0.88], [-0.52, 0.52], wood, { light: 1.2, under: true });
  // Chopping block, loaves, and cut leeks left out on the board.
  box(shape, [-0.95, -0.25], [0.88, 0.96], [-0.28, 0.26], LINEN, { light: 0.95 });
  shape.place([-0.6, 0.96, 0.02], 14, () => {
    pole(shape, [-0.28, 0.03, 0], [0.02, 0.03, 0], 0.042, 5, STEM);
    pole(shape, [0.02, 0.03, 0], [0.28, 0.03, 0], 0.05, 5, LEAF);
  });
  loaf(shape, 0.24, 0.88, -0.18, 0.19);
  loaf(shape, 0.58, 0.88, 0.14, 0.17);
  vessel(shape, 0.94, 0.88, -0.18, 0.12, 0.28, POTTERY);
  shape.solidBox(0, 0, 2.58, 1.1, 1.45);
}

/** Wooden pantry shelving along x, flush against the wall behind it (z = 0), facing +z. */
export function pantryShelves(shape, length = 4.4, { solidTop = 2.25, bare = false } = {}) {
  const { wood } = shape.paints;
  const half = length / 2;
  for (const x of [-half + 0.08, 0, half - 0.08]) {
    box(shape, [x - 0.06, x + 0.06], [-0.04, 2.2], [0.02, 0.12], BEAM);
    box(shape, [x - 0.06, x + 0.06], [-0.04, 2.2], [0.52, 0.62], BEAM);
  }
  for (const y of [0.42, 1.08, 1.72, 2.16]) {
    box(shape, [-half, half], [y, y + 0.07], [0, 0.64], wood, { light: 1.12, under: true });
  }
  if (!bare) {
    for (const [x, y, r, h] of [[-1.65, 0.49, 0.17, 0.36], [-1.2, 0.49, 0.14, 0.3], [-0.45, 1.15, 0.13, 0.32], [0.55, 1.15, 0.15, 0.36], [1.45, 1.79, 0.14, 0.28]]) {
      vessel(shape, x, y, 0.34, r, h, POTTERY);
    }
    loaf(shape, 0.55, 0.49, 0.36, 0.18);
    loaf(shape, 1.05, 0.49, 0.34, 0.16);
  }
  box(shape, [-1.75, -1.15], [1.15, 1.56], [0.12, 0.56], wood, { light: 1.25 });
  box(shape, [1.15, 1.8], [1.15, 1.52], [0.12, 0.54], wood, { light: 1.18 });
  shape.solidBox(0, 0.34, length + 0.08, 0.68, solidTop);
}

/** A heavy oak bedstead with headboard flush against z = 0, stretching out to z = 2.95. */
export function bedstead(shape, { quilt = QUILT, solidTop = 1.5 } = {}) {
  const { wood, gold } = shape.paints;
  // Corner posts (taller at the head), panelled headboard, footboard, and rails.
  for (const x of [-1.04, 1.04]) {
    box(shape, [x - 0.09, x + 0.09], [-0.04, 2.08], [0.02, 0.2], BEAM);
    box(shape, [x - 0.09, x + 0.09], [-0.04, 1.15], [2.76, 2.94], BEAM);
    box(shape, [x - 0.06, x + 0.06], [2.08, 2.18], [0.05, 0.17], gold);
    box(shape, [x - 0.06, x + 0.06], [1.15, 1.24], [2.79, 2.91], gold);
  }
  box(shape, [-1.0, 1.0], [0.34, 1.88], [0.02, 0.18], wood, { light: 0.96 });
  box(shape, [-0.82, 0.82], [0.85, 1.66], [0.18, 0.23], wood, { light: 1.1 });
  box(shape, [-1.0, 1.0], [0.34, 0.96], [2.78, 2.92], wood, { light: 0.96 });
  box(shape, [-1.02, -0.92], [0.34, 0.62], [0.18, 2.78], wood, { light: 0.9 });
  box(shape, [0.92, 1.02], [0.34, 0.62], [0.18, 2.78], wood, { light: 0.9 });
  // Mattress, two pillows, and wool coverlet with gold border.
  box(shape, [-0.92, 0.92], [0.46, 0.78], [0.2, 2.76], LINEN, { light: 1.04 });
  for (const x of [-0.46, 0.46]) box(shape, [x - 0.34, x + 0.34], [0.78, 0.94], [0.26, 0.74], LINEN, { light: 1.1 });
  box(shape, [-0.94, 0.94], [0.78, 0.87], [0.96, 2.76], quilt, { light: 1.02 });
  box(shape, [-0.94, 0.94], [0.87, 0.905], [0.96, 1.14], gold, { light: 1.05 });
  box(shape, [0.94, 1.03], [0.56, 0.87], [0.98, 2.74], quilt, { light: 0.88 });
  box(shape, [-1.03, -0.94], [0.56, 0.87], [0.98, 2.74], quilt, { light: 0.88 });
  shape.solidBox(0, 1.48, 2.26, 2.98, solidTop);
}

/** An iron-strapped oak storage chest, flush against z = 0, facing +z. */
export function chest(shape, { solidTop = 1.4 } = {}) {
  const { wood, iron, gold } = shape.paints;
  box(shape, [-0.58, 0.58], [-0.04, 0.54], [0, 0.64], wood, { light: 1.02 });
  box(shape, [-0.6, 0.6], [0.54, 0.66], [-0.01, 0.66], wood, { light: 1.16, under: true });
  for (const x of [-0.38, 0.38]) {
    box(shape, [x - 0.04, x + 0.04], [0.02, 0.68], [0.64, 0.68], iron);
    box(shape, [x - 0.04, x + 0.04], [0.66, 0.7], [-0.01, 0.67], iron);
  }
  box(shape, [-0.07, 0.07], [0.46, 0.58], [0.64, 0.69], gold);
  shape.solidBox(0, 0.34, 1.24, 0.7, solidTop);
}

/** An oak writing table with a tucked stool, open folio, and brass candlestick. */
export function writingTable(shape, { solidTop = 1.45 } = {}) {
  const { wood, gold } = shape.paints;
  for (const x of [-0.68, 0.68]) {
    for (const z of [-0.3, 0.3]) box(shape, [x - 0.055, x + 0.055], [-0.04, 0.74], [z - 0.055, z + 0.055], BEAM);
  }
  box(shape, [-0.78, 0.78], [0.74, 0.82], [-0.41, 0.41], wood, { light: 1.18, under: true });
  // Open parchment pages and brass candlestick.
  box(shape, [-0.36, 0.02], [0.82, 0.855], [-0.22, 0.2], PARCHMENT, { light: 1.06 });
  box(shape, [0.04, 0.4], [0.82, 0.855], [-0.22, 0.2], PARCHMENT, { light: 1.02 });
  vessel(shape, 0.56, 0.82, -0.2, 0.07, 0.24, gold);
  // Tucked stool at the front edge.
  for (const x of [-0.2, 0.2]) for (const z of [0.32, 0.64]) box(shape, [x - 0.04, x + 0.04], [-0.04, 0.44], [z - 0.04, z + 0.04], wood);
  box(shape, [-0.26, 0.26], [0.44, 0.51], [0.26, 0.7], wood, { light: 1.15, under: true });
  shape.solidBox(0, 0.16, 1.62, 1.16, solidTop);
}

/** A tall oak high seat on a low stone footpace, flush against z = 0, facing +z. */
export function highSeat(shape, { solidTop = 2.6 } = {}) {
  const { trim, wood, cloth, badge, gold } = shape.paints;
  box(shape, [-1.05, 1.05], [-0.04, 0.22], [0, 1.32], trim, { light: 0.98 });
  box(shape, [-0.72, 0.72], [0.22, 0.68], [0.14, 0.92], wood, { light: 1.05 });
  box(shape, [-0.64, 0.64], [0.68, 0.75], [0.2, 0.88], cloth, { light: 1.04 });
  for (const s of [-1, 1]) {
    box(shape, [s * 0.72 - 0.09, s * 0.72 + 0.09], [0.22, 1.04], [0.12, 0.96], BEAM, { light: 1.05, under: true });
  }
  box(shape, [-0.78, 0.78], [0.22, 2.38], [0.02, 0.16], wood, { light: 0.98 });
  box(shape, [-0.56, 0.56], [1.05, 2.12], [0.16, 0.21], badge ?? cloth, { light: 1.02 });
  box(shape, [-0.86, 0.86], [2.38, 2.52], [0, 0.22], gold, { light: 1.08, under: true });
  shape.solidBox(0, 0.68, 2.14, 1.36, solidTop);
}
