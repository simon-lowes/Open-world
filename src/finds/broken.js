// The kit of parts for a ruin: walls that have lost their tops, broken columns, and stones that lie where they fell.
// Each part is drawn at the origin of the current one.

import { box } from '../castles/parts.js';
import { courses, cut, holesIn, panels, rect, ring, round, sweep } from '../castles/walls.js';

const EDGE = 0.03; // the tops of broken walls reach this far over their faces, so that no light gets through between them

/**
 * A straight wall `length` metres long. It looks to the front, reaches `thick` metres back, and is seen from both sides.
 *   tops      how high it still stands, from left to right: [[0, 5], [2, 3.5], ...] is 5 m high for two metres, and then
 *             3.5 m. A third value names the paint up there where no moss has grown
 *   openings  windows and doors that go right through it, as in walls.js, but with `u` counted from its left end
 *   ends      whether its left and its right end can be seen
 *   from      where it starts, when it stands on something else
 *   behind    false if something hides the back of it
 */
export function brokenWall(shape, { length, thick, tops, openings = [], ends = [true, true], from, behind = true }) {
  const { stone, trim } = shape.paints;
  const base = from ?? -shape.deep;
  const side = { length, sharpA: ends[0], sharpB: ends[1] };
  const through = openings.map((o) => ({ ...o, u: o.u - length / 2, depth: thick, back: () => {} }));
  const holes = holesIn(side, through);

  // Its courses, and what is left of them. Every top of the broken wall lies on a joint between two courses.
  const highest = Math.max(...tops.map(([, y]) => y));
  const edges = [...tops.map(([, y]) => y), ...holes.flatMap((h) => [h.v0, h.spring, h.v1])].map((y) => y - base);
  const steps = courses(shape, highest, highest - base, 1, edges.filter((v) => v > 0));
  const heights = [base, ...steps.map(({ v }) => base + v)];
  const pieces = tops.map(([u0, y, paint = 'moss'], i) => ({ u0, u1: tops[i + 1]?.[0] ?? length, row: heights.findIndex((h) => Math.abs(h - y) < 1e-6), y, paint: shape.paints[paint] }));
  const gone = steps.map((_, row) => {
    const gaps = [];
    for (const { u0, u1, row: top } of pieces) {
      if (top > row) continue;
      if (gaps.at(-1)?.u1 === u0) gaps.at(-1).u1 = u1;
      else gaps.push({ u0, u1 });
    }
    return gaps;
  });

  /** One of its two faces. `at(u, y, depth)` gives its points, from left to right as seen from its own side. */
  const face = (at, holes, gone, light) => {
    const missing = gone.map((gaps) => gaps.map(({ u0, u1 }) => ({ u0, u: u0, u1, arch: null })));
    const rows = steps.map(({ size, small }, i) => ({
      paint: stone, light, size, small, corners: true,
      holes: [...missing[i], ...holes.filter((h) => h.v0 < heights[i + 1] - 0.01 && h.v1 > heights[i] + 0.01)].sort((a, b) => a.u0 - b.u0),
    }));
    const open = (u, i) => i === steps.length || missing[i].some((gap) => gap.u0 < u && u < gap.u1);
    panels(shape, side, heights.map((y, i) => (u, dent) => at(u, y, i && !open(u, i) ? dent : 0)), rows);
    for (const hole of holes) cut(shape, at, hole, stone, light);
  };
  face((u, y, depth = 0) => [u, y, -depth], holes, gone, 1);
  if (behind) {
    const mirrored = gone.map((gaps) => gaps.map(({ u0, u1 }) => ({ u0: length - u1, u1: length - u0 })).reverse());
    face((u, y, depth = 0) => [length - u, y, depth - thick], holesIn(side, through.map((o) => ({ ...o, u: -o.u, depth: 0 }))), mirrored, 0.95);
  }

  // The rough stone where it is broken: its tops, the steps between them, and its ends.
  const rough = (corners, bulge, paint, light) => { // four corners, and a point in the middle that stands out or lies further in
    const [s, t] = [0.35 + 0.3 * shape.random(), 0.35 + 0.3 * shape.random()];
    const between = (p, q, k) => p.map((v, c) => v + (q[c] - v) * k);
    const middle = between(between(corners[0], corners[1], s), between(corners[3], corners[2], s), t).map((v, c) => v + bulge[c]);
    corners.forEach((corner, i) => shape.tri(corner, corners[(i + 1) % 4], middle, shape.shade(paint, corner[1], light)));
  };
  const across = (u, low, high, right, flat) => {
    for (let row = low; row < high; row++) {
      const [y0, y1] = [heights[row], heights[row + 1]];
      const corners = [[u, y0, 0], [u, y0, -thick], [u, y1, -thick], [u, y1, 0]];
      const out = (right ? 1 : -1) * (0.17 * shape.random() - 0.05);
      const paint = flat && row % 2 ? trim : stone;
      rough(right ? corners : corners.map(([, y, z]) => [u, y, -thick - z]), [flat ? 0 : out, 0, 0], paint, 0.95);
    }
  };
  pieces.forEach(({ u0, u1, row, paint }, i) => {
    const y = heights[row];
    const n = Math.max(1, Math.round((u1 - u0) / 1.7));
    for (let k = 0; k < n; k++) {
      const [a, b] = [k, k + 1].map((j) => u0 + ((u1 - u0) * j) / n);
      rough([[a, y, EDGE], [b, y, EDGE], [b, y, -thick - EDGE], [a, y, -thick - EDGE]], [0, 0.03 + 0.07 * shape.random(), 0], paint, 1.05);
    }
    const next = pieces[i + 1];
    if (next && next.row !== row) across(u1, Math.min(row, next.row), Math.max(row, next.row), next.row < row, false);
  });
  if (ends[0]) across(0, 0, pieces[0].row, false, true);
  if (ends[1]) across(length, 0, pieces.at(-1).row, true, true);

  // What people bump into: one box for every stretch between two steps or the two sides of an opening.
  const inner = holes.map((h) => ({ ...h, left: h.inner[0][0], right: h.inner[1][0] }));
  const cuts = [...new Set([length, ...pieces.map((p) => p.u0), ...inner.flatMap((h) => [h.left, h.right])])].sort((a, b) => a - b);
  for (let i = 1; i < cuts.length; i++) {
    const middle = (cuts[i - 1] + cuts[i]) / 2;
    const { y } = pieces.findLast((p) => p.u0 < middle);
    const hole = inner.find((h) => h.left < middle && middle < h.right);
    const solid = (y1) => shape.solidBox(middle, -thick / 2, cuts[i] - cuts[i - 1], thick, y1);
    if (hole) shape.upon((hole.spring + hole.v1) / 2, 0, () => solid(y));
    if (hole && hole.v0 > 0 && from === undefined) solid(hole.v0);
    if (!hole && from !== undefined) shape.upon(from, 0, () => solid(y));
    if (!hole && from === undefined) solid(y);
  }
}

const FOOT = 1.15; // metres across the square foot of a column, and across its capital
const SHAFT = 0.42; // and from the middle of a column to its corners

/** A column on a square foot. If it is `whole` it ends in a capital, which something can stand on; if not, in a rough slope. */
export function column(shape, height, whole) {
  const { stone, trim } = shape.paints;
  sweep(shape, ring(rect(FOOT, FOOT)), [[-0.5, 0], [0.26, 0], [0.38, -0.13], [0.38, -FOOT / 2]], { paint: trim, fine: 0.5 });
  shape.solidBox(0, 0, FOOT, FOOT, 0.38);
  shape.solidRound(0, 0, SHAFT + 0.04, height);
  const drums = (top) => { // the shaft in drums of about a metre, from its foot up to `top`
    const n = Math.max(1, Math.round((top - 0.62) / 1.2));
    return [[0.3, 0.05], [Math.min(0.62, top - 0.05), 0], ...Array.from({ length: n }, (_, i) => [0.62 + ((top - 0.62) * (i + 1)) / n, 0]).filter(([y]) => y > 0.62)];
  };
  if (whole) {
    const neck = height - 0.75;
    sweep(shape, ring(round(8, SHAFT)), [...drums(neck), [neck, 0.09, trim], [neck + 0.13, 0.09, trim], [neck + 0.16, 0, trim], [height - 0.28, 0.17, trim]]);
    sweep(shape, ring(rect(FOOT, FOOT)), [[height - 0.33, -FOOT / 2], [height - 0.33, -0.1], [height - 0.2, 0], [height, 0], [height, -FOOT / 2]], { paint: trim, fine: 0.5 });
    return;
  }
  const corners = round(8, SHAFT);
  const low = height - 0.45;
  sweep(shape, ring(corners), drums(low));
  const lean = shape.random() * Math.PI * 2;
  const rim = corners.map(([x, z], i) => [x, height - 0.2 + 0.18 * Math.cos((i / 8) * Math.PI * 2 - lean) + 0.12 * (shape.random() - 0.5), z]);
  const middle = [0, height - 0.12, 0];
  rim.forEach((a, i) => {
    const b = rim[(i + 1) % 8];
    shape.quad([a[0], low, a[2]], [b[0], low, b[2]], b, a, shape.shade(stone, low));
    shape.tri(a, b, middle, shape.shade(shape.paints.moss, height, 1.05));
  });
}

/**
 * A block of stone, `size` metres wide, high and deep, lying where it fell: turned, tilted to its right by `tilt` degrees, and
 * sunk into the ground a little.
 */
export function fallen(shape, [x, z], [width, height, depth], turn, tilt) {
  const [sin, cos] = [Math.sin((tilt * Math.PI) / 180), Math.cos((tilt * Math.PI) / 180)];
  const chipped = (v) => v + 0.09 * (shape.random() - 0.5);
  const at = (px, py, pz) => [chipped(px) * cos + py * sin, py * cos - px * sin - 0.12, chipped(pz)];
  shape.place([x, 0, z], turn, () => {
    box(shape, [-width / 2, width / 2], [-0.4, height], [-depth / 2, depth / 2], shape.paints.stone, { at });
    shape.solidBox((height / 2) * sin, 0, width * cos + Math.abs(sin) * height * 0.5, depth, height * cos - 0.12);
  });
}
