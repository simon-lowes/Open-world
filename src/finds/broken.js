// The kit of parts for a ruin: walls that have lost their tops, broken columns, and stones that lie where they fell.
// Each part is drawn at the origin of the current one.

import { box } from '../castles/parts.js';
import { courses, cut, holesIn, panels, rect, ring, round, sweep } from '../castles/walls.js';

const EDGE = 0.012; // the tops of broken walls reach this far over their faces, so that no light gets through between them

/**
 * A straight wall `length` metres long. It looks to the front, reaches `thick` metres back, and is seen from both sides.
 *   tops      how high it still stands, from left to right: [[0, 5], [2, 3.5], ...] is 5 m high for two metres, and then
 *             3.5 m. A third value names the paint up there where no moss has grown
 *   rake      [[u, y], [u, y]] if the right end of a gable is still whole: it slopes down from the first point to the second
 *   openings  windows and doors that go right through it, as in walls.js, but with `u` counted from its left end
 *   ends      whether its left and its right end can be seen
 *   from      where it starts, when it stands on something else
 *   behind    false if something hides the back of it
 */
export function brokenWall(shape, { length, thick, tops, rake, openings = [], ends = [true, true], from, behind = true }) {
  const { stone, trim } = shape.paints;
  const base = from ?? -shape.deep;
  const side = { length, sharpA: ends[0], sharpB: ends[1] };
  const through = openings.map((o) => ({ ...o, u: o.u - length / 2, depth: thick, back: () => {} }));
  const holes = holesIn(side, through);

  // Heights that are almost the same are made the same. A course that thin would look like a crack.
  const marks = holes.flatMap((h) => [h.v0, h.spring, h.v1]);
  const level = (y) => {
    const near = marks.find((mark) => Math.abs(mark - y) < 0.2);
    if (near === undefined) marks.push(y);
    return near ?? y;
  };

  // Its pieces from left to right, each with a level top. Under a slope they are steps, and `rise` metres higher at their left end.
  const slope = [];
  if (rake) {
    const [[u0, y0], [u1, y1]] = rake;
    const n = Math.round((y0 - y1) / 1.1);
    for (let i = 0; i < n; i++) {
      const y = level(y0 + ((y1 - y0) * (i + 1)) / n);
      slope.push({ u0: u0 + ((u1 - u0) * i) / n, y, paint: trim, rise: y0 + ((y1 - y0) * i) / n - y });
    }
  }
  const pieces = [...tops.map(([u0, y, paint = 'moss']) => ({ u0, y: level(y), paint: shape.paints[paint], rise: 0 })), ...slope];

  // Its courses. Every piece ends at a joint between two of them: `row` counts the courses it still has.
  const highest = Math.max(...pieces.map((p) => p.y));
  const steps = courses(shape, highest, highest - base, 1, marks.map((y) => y - base).filter((v) => v > 0));
  const heights = [base, ...steps.map(({ v }) => base + v)];
  for (const p of pieces) p.row = heights.findIndex((h) => Math.abs(h - p.y) < 1e-6);

  // Where one piece stands higher than the next, some stones stick out and others have come away.
  const breaks = pieces.slice(1).map((next, i) => steps.map(() => next.u0 + (next.rise ? 0 : 0.3 * (shape.random() - 0.5))));
  const leftOf = (i, row) => (i ? breaks[i - 1][row] : 0);
  const rightOf = (i, row) => (i + 1 < pieces.length ? breaks[i][row] : length);
  pieces.forEach((p, i) => {
    const beside = (other) => (other?.row > p.row ? p.row : p.row - 1); // the course that ends its top
    p.left = leftOf(i, beside(pieces[i - 1]));
    p.right = rightOf(i, beside(pieces[i + 1]));
    // The top is uneven: [its height above the joint in front, and at the back] in a few places from left to right.
    const n = Math.max(1, Math.round((p.right - p.left) / 1.5));
    const most = p.rise ? 0 : p.paint === shape.paints.floor ? 0.035 : 0.13;
    p.lifts = Array.from({ length: n + 1 }, () => [most * shape.random(), most * shape.random()]);
  });
  const lift = (u, line, back) => {
    const p = pieces.find((q) => q.row === line && q.left - 1e-6 < u && u < q.right + 1e-6);
    if (!p) return 0;
    const at = ((u - p.left) / (p.right - p.left)) * (p.lifts.length - 1);
    const k = Math.min(Math.max(0, Math.floor(at)), p.lifts.length - 2);
    return p.lifts[k][back] + (p.lifts[k + 1][back] - p.lifts[k][back]) * (at - k);
  };
  const gone = steps.map((_, row) => {
    const gaps = [];
    pieces.forEach((p, i) => {
      if (p.row > row) return;
      if (gaps.length && gaps.at(-1).i === i - 1) Object.assign(gaps.at(-1), { i, u1: rightOf(i, row) });
      else gaps.push({ i, u0: leftOf(i, row), u1: rightOf(i, row) });
    });
    return gaps;
  });

  /** One of its two faces. `at(u, y, depth)` gives its points, from left to right as seen from its own side. */
  const face = (at, holes, gone, back, light) => {
    const missing = gone.map((gaps) => gaps.map(({ u0, u1 }) => ({ u0, u: u0, u1, arch: null })));
    const rows = steps.map(({ size, small }, i) => ({
      paint: stone, light, size, small, corners: true,
      holes: [...missing[i], ...holes.filter((h) => h.v0 < heights[i + 1] - 0.01 && h.v1 > heights[i] + 0.01)].sort((a, b) => a.u0 - b.u0),
    }));
    const beside = (u, row) => row?.holes.some((h) => h.u0 < u && u < h.u1); // is there a gap right above or below a joint?
    const dented = (u, i) => i > 0 && i < steps.length && !beside(u, rows[i]) && !beside(u, rows[i - 1]);
    panels(shape, side, heights.map((y, i) => (u, dent) => at(u, y + lift(back ? length - u : u, i, back), dented(u, i) ? dent : 0)), rows);
    for (const hole of holes) cut(shape, at, hole, stone, light);
    for (const { u0, rise, right, y } of pieces.filter((p) => p.rise)) { // what lies between the steps and the slope
      const corners = [[u0, y], [right, y], [u0, y + rise]].map(([u, y]) => at(back ? length - u : u, y, 0));
      shape.tri(...(back ? corners.reverse() : corners), shape.shade(stone, y, light));
    }
  };
  face((u, y, depth = 0) => [u, y, -depth], holes, gone, 0, 1);
  if (behind) {
    const mirrored = gone.map((gaps) => gaps.map(({ u0, u1 }) => ({ u0: length - u1, u1: length - u0 })).reverse());
    face((u, y, depth = 0) => [length - u, y, depth - thick], holesIn(side, through.map((o) => ({ ...o, u: -o.u, depth: 0 }))), mirrored, 1, 0.95);
  }

  // Its tops, and the stones that show where it is broken off.
  const flat = (a, b, y, up, paint, light) => { // a level bit from a to b that looks up or down
    const corners = [[a, y, EDGE], [b, y, EDGE], [b, y, -thick - EDGE], [a, y, -thick - EDGE]];
    shape.quad(...(up ? corners : corners.reverse()), shape.shade(paint, y, light));
  };
  const upright = (u, row, right, paint, [front, back] = [0, 0]) => { // the end of one course
    const [y0, y1] = [heights[row], heights[row + 1]];
    const corners = [[u, y0, 0], [u, y0, -thick], [u, y1 + back, -thick], [u, y1 + front, 0]];
    shape.quad(...(right ? corners : [corners[1], corners[0], corners[3], corners[2]]), shape.shade(paint, y0, 0.95));
  };
  pieces.forEach((p, i) => {
    if (!p.rise) {
      p.lifts.slice(1).forEach(([b0, b1], k) => {
        const [a, b] = [k, k + 1].map((j) => p.left + ((p.right - p.left) * j) / (p.lifts.length - 1));
        const [a0, a1] = p.lifts[k];
        const c = [[a, p.y + a0, EDGE], [b, p.y + b0, EDGE], [b, p.y + b1, -thick - EDGE], [a, p.y + a1, -thick - EDGE]];
        const [first, second] = shape.random() < 0.5 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]];
        for (const corners of [first, second]) shape.tri(...corners.map((j) => c[j]), shape.shade(p.paint, p.y, 1.05));
      });
    }
    const next = pieces[i + 1];
    if (!next || next.rise) return; // a slope covers its own steps
    const [tall, right] = next.row < p.row ? [p, true] : [next, false];
    for (let row = Math.min(p.row, next.row); row < tall.row; row++) {
      const u = breaks[i][row];
      upright(u, row, right, stone, row === tall.row - 1 ? tall.lifts.at(right ? -1 : 0) : undefined);
      if (row === Math.min(p.row, next.row)) continue;
      const under = breaks[i][row - 1];
      const sees = right ? under > u : under < u; // the top of the course below, or else the underside of this one
      flat(Math.min(u, under), Math.max(u, under), heights[row], sees, stone, sees ? 1 : 0.75);
    }
  });
  const [first, last] = [pieces[0], pieces.at(-1)];
  if (ends[0]) for (let row = 0; row < first.row; row++) upright(0, row, false, row % 2 ? trim : stone, row === first.row - 1 ? first.lifts[0] : undefined);
  if (ends[1]) for (let row = 0; row < last.row; row++) upright(length, row, true, row % 2 ? trim : stone, row === last.row - 1 ? last.lifts.at(-1) : undefined);
  if (rake) coping(shape, rake, thick);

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

/** The cut stones that cover the slope of a gable, with larger ones at its top and its foot. They stand out a little on both sides. */
function coping(shape, [[u0, y0], [u1, y1]], thick) {
  const { trim } = shape.paints;
  const line = (u) => y0 + ((y1 - y0) * (u - u0)) / (u1 - u0);
  const n = Math.round((u1 - u0) / 1.2);
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((k) => u0 + ((u1 - u0) * k) / n);
    const [high, wide] = [0.2 + 0.05 * shape.random(), 0.09 + 0.04 * shape.random()];
    box(shape, [a, b], [-0.12, high], [-thick - wide, wide], trim, { at: (x, y, z) => [x, y + line(x), z], under: true });
  }
  box(shape, [u0 - 0.45, u0 + 0.5], [y0 - 1, y0 + 0.5], [-thick - 0.18, 0.18], trim, { under: true });
  box(shape, [u1 - 0.45, u1 + 0.16], [y1 - 0.5, y1 + 0.42], [-thick - 0.16, 0.16], trim, { slope: 0.06, under: true });
}

const FOOT = 1.15; // metres across the square foot of a column, and across its capital
const SHAFT = 0.42; // and from the middle of a column to its corners
const LIP = 0.004; // see sweep(): the sides of a column are narrow

/** A column on a square foot. If it is `whole` it ends in a capital, which something can stand on; if not, in a rough slope. */
export function column(shape, height, whole) {
  const { stone, trim } = shape.paints;
  sweep(shape, ring(rect(FOOT, FOOT)), [[-0.5, 0], [0.26, 0], [0.38, -0.13], [0.38, -FOOT / 2]], { paint: trim, fine: 0.5, lip: LIP });
  shape.solidBox(0, 0, FOOT, FOOT, 0.38);
  shape.solidRound(0, 0, SHAFT + 0.04, height);
  const drums = (top) => { // the shaft in drums of about a metre, from its foot up to `top`
    const n = Math.max(1, Math.round((top - 0.62) / 1.2));
    return [[0.3, 0.05], [Math.min(0.62, top - 0.05), 0], ...Array.from({ length: n }, (_, i) => [0.62 + ((top - 0.62) * (i + 1)) / n, 0]).filter(([y]) => y > 0.62)];
  };
  if (whole) {
    const neck = height - 0.75;
    sweep(shape, ring(round(8, SHAFT)), [...drums(neck), [neck, 0.09, trim], [neck + 0.13, 0.09, trim], [neck + 0.16, 0, trim], [height - 0.28, 0.17, trim]], { lip: LIP });
    sweep(shape, ring(rect(FOOT, FOOT)), [[height - 0.33, -FOOT / 2], [height - 0.33, -0.1], [height - 0.2, 0], [height, 0], [height, -FOOT / 2]], { paint: trim, fine: 0.5, lip: LIP });
    return;
  }
  const corners = round(8, SHAFT);
  const low = height - 0.45;
  sweep(shape, ring(corners), drums(low), { lip: LIP });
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
