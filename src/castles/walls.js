// Outlines, and the walls, floors and roofs drawn along them.
//
// An outline runs counter-clockwise as seen from above, beginning with its front side, so that walking along
// it from left to right you always see it from outside.

/**
 * One straight side of an outline, from a to b as seen left to right from outside. `out` is the way it faces.
 * `outA` and `outB` say how each end moves for every metre the wall grows outward.
 */
export function run(a, b) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const out = [(a[1] - b[1]) / length, (b[0] - a[0]) / length];
  return { a, b, length, out, outA: out, outB: out };
}

/**
 * The sides around a closed outline of [x, z] corners. They stay joined at the corners as they grow outward.
 * `sharpA` and `sharpB` mark the ends where two long sides meet in a corner of the building.
 */
export function ring(corners) {
  const sides = corners.map((corner, i) => run(corner, corners[(i + 1) % corners.length]));
  sides.forEach((side, i) => {
    const next = sides[(i + 1) % sides.length];
    const k = 1 + side.out[0] * next.out[0] + side.out[1] * next.out[1];
    side.outB = next.outA = [(side.out[0] + next.out[0]) / k, (side.out[1] + next.out[1]) / k];
    const turn = side.out[1] * next.out[0] - side.out[0] * next.out[1];
    side.sharpB = next.sharpA = turn > 0.6 && Math.min(side.length, next.length) > 5;
  });
  return sides;
}

/** Corners of a round tower with n flat sides, the first one facing the front. */
export function round(n, r) {
  return Array.from({ length: n }, (_, i) => {
    const angle = ((i - 0.5) / n) * Math.PI * 2;
    return [r * Math.sin(angle), r * Math.cos(angle)];
  });
}

/** Corners of a rectangle: front, right, back and left side in turn. */
export const rect = (w, d) => [[-w / 2, d / 2], [w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2]];

/** How far the nearest side of an outline lies from the middle. */
export const reach = (corners) => Math.min(...ring(corners).map((s) => s.a[0] * s.out[0] + s.a[1] * s.out[1]));

/** The point u metres along a side and y high that stands `out` metres proud of the outline. */
export function onSide(side, u, y, out) {
  const t = u / side.length;
  const at = (i) => (side.a[i] + side.outA[i] * out) * (1 - t) + (side.b[i] + side.outB[i] * out) * t;
  return [at(0), y, at(1)];
}

/**
 * Draw a cross-section along every side: the one tool behind walls, towers, parapets and roofs.
 *
 * The section is a path of [y, out, paint] points. Going up draws a face that looks outward, going inward
 * draws a floor, and going down draws an inner face. A paint is used for the stretch that ends at its point.
 *
 * Whatever shows above the ground is split into courses of stone panels, small ones low down where people
 * stand and larger ones further up. `fine` below 1 makes them larger still.
 */
export function sweep(shape, sides, section, { paint = shape.paints.stone, fine = 1, openings = [] } = {}) {
  sides.forEach((side, k) => {
    const holes = openings.filter((o) => (o.side ?? 0) === k).map((o) => holeOf(o, side));
    const lines = [];
    const rows = [];
    // The courses of neighbouring sides do not line up, so each side reaches a little past its corners.
    const line = (y, out, rough) => (u, dent) => {
      const lip = u === 0 ? -0.02 : u === side.length ? 0.02 : 0;
      return onSide(side, u + lip, y, rough ? out - dent : out);
    };
    lines.push(line(...section[0]));
    for (let i = 1; i < section.length; i++) {
      const [y0, out0] = section[i - 1];
      const [y1, out1, own = paint] = section[i];
      const [y2, out2] = section[i + 1] ?? [y1, out1];
      const rise = y1 - y0;
      const grow = out1 - out0;
      const height = Math.hypot(rise, grow);
      const upright = rise > 1 && rise > Math.abs(grow) * 3;
      const sheltered = upright && rise > 3 && y2 === y1 && out2 > out1; // something stands out above it
      const light = grow > Math.abs(rise) ? 0.5 : rise < 0 ? 0.8 : 1; // undersides, and faces that look inward
      const inWall = upright ? holes.filter((h) => h.v0 >= y0 && h.v1 < y1) : [];
      const edges = inWall.flatMap((h) => [h.v0, h.spring, h.v1]).concat(sheltered ? y1 - 1.4 : []);
      const steps = courses(shape, Math.max(y0, y1), height, rise < 0 ? fine * 0.5 : fine, edges.map((y) => ((y - y0) / rise) * height));
      const outAt = (y) => out0 + ((y - y0) / rise) * grow;
      let low = y0;
      for (const { v, ...course } of steps) {
        const y = v === height ? y1 : y0 + (rise * v) / height;
        lines.push(line(y, out0 + (grow * v) / height, upright && v < height));
        rows.push({
          ...course,
          paint: own,
          light: sheltered && low > y1 - 1.5 ? light * 0.72 : light,
          corners: upright,
          holes: inWall.filter((h) => h.v0 < y - 0.01 && h.v1 > low + 0.01),
        });
        low = y;
      }
      for (const hole of inWall) cut(shape, (u, y, depth = 0) => onSide(side, u, y, outAt(y) - depth), hole, own, light);
      holes.splice(0, holes.length, ...holes.filter((h) => !inWall.includes(h)));
    }
    if (holes.length) throw new Error(`An opening at height ${holes[0].v0} does not fit between the ledges of its wall`);
    panels(shape, side, lines, rows, k);
  });
}

/** One flat wall from y0 up to y1 with openings. `at(u, y, depth)` gives its points. */
export function wall(shape, side, at, y0, y1, { paint = shape.paints.stone, light = 1, openings = [] } = {}) {
  const holes = openings.map((o) => holeOf(o, side));
  const steps = courses(shape, y0, y1 - y0, 1, holes.flatMap((h) => [h.v0, h.spring, h.v1]).map((y) => y - y0));
  const heights = [y0, ...steps.map(({ v }) => y0 + v)];
  const rows = steps.map(({ size, small }, i) => ({
    paint, light, size, small, corners: true, holes: holes.filter((h) => h.v0 < heights[i + 1] - 0.01 && h.v1 > heights[i] + 0.01),
  }));
  panels(shape, side, heights.map((y) => (u, dent) => at(u, y, y > y0 && y < y1 ? dent : 0)), rows);
  for (const hole of holes) cut(shape, at, hole, paint, light);
}

/**
 * Split a stretch of wall into courses: at every fixed edge, and in between in an uneven rhythm of tall courses
 * with a thin one of small stones here and there. `height` is measured along the wall and y is where it ends.
 * Gives the upper edge v of each course and how wide its panels should be.
 */
export function courses(shape, y, height, fine, edges = []) {
  const list = [];
  const hidden = Math.max(0, height - Math.max(0, shape.above(y))); // the part below the ground, left in one piece
  let from = hidden < height ? hidden : 0;
  for (const edge of [...edges, height].sort((a, b) => a - b)) {
    const span = edge - from;
    if (span < 1e-6) continue;
    const up = Math.max(0, shape.above(y) - height + (from + edge) / 2);
    const tall = (2.5 + up * 0.1) / fine;
    const parts = [];
    const n = hidden < height ? Math.max(1, Math.round(span / tall)) : 1;
    for (let i = 0; i < n; i++) {
      parts.push(0.8 + shape.random() * 0.4);
      if (i + 1 < n && fine === 1 && up < 9 && shape.random() < 0.45) parts.push(0.3);
    }
    const unit = span / parts.reduce((a, b) => a + b);
    let v = from;
    for (const part of parts) list.push({ v: (v += part * unit), size: part < 0.5 ? 2.2 : tall * 2.2, small: part < 0.5 });
    list.at(-1).v = edge;
    from = edge;
  }
  return list;
}

/**
 * One flat side in rows of stone panels, each a slightly different shade.
 *   side    its length, and where it has corners to be built of cut stone
 *   lines   one function for each line between rows, from the bottom up, that gives the point at u metres
 *   rows    what lies above each line: { paint, light, size, small, corners, holes }
 * Neighbouring rows share their points on the line between them, so no light leaks through the joints.
 */
export function panels(shape, side, lines, rows, odd = 0) {
  const pieces = rows.map((row, i) => splitRow(shape, row, side, (i + odd) % 2));
  const firm = new Set([0, side.length, ...rows.flatMap(({ holes = [] }) => holes.flatMap((h) => [h.u0, h.u, h.u1]))]);
  const points = lines.map((line, i) => {
    const below = rows[i - 1]?.holes ?? [];
    const above = rows[i]?.holes ?? [];
    const us = new Set(below.filter((h) => h.arch !== null && !above.includes(h)).map((h) => h.u)); // tops of arches
    for (const { from, to } of [...(pieces[i - 1] ?? []), ...(pieces[i] ?? [])]) us.add(from).add(to);
    return [...us].sort((a, b) => a - b).map((u) => ({ u, p: line(u, firm.has(u) ? 0 : shape.random() * 0.12) }));
  });
  rows.forEach((row, i) => {
    for (const { from, to, paint } of pieces[i]) {
      const part = (list) => list.filter(({ u }) => u >= from && u <= to).map(({ p }) => p);
      const low = part(points[i]);
      const high = part(points[i + 1]);
      strip(shape, low, high, shape.shade(paint, (low[0][1] + high[0][1]) / 2, row.light));
    }
  });
}

/** Split a row into panels of loosely varying width, leaving out holes, with cut stones at the building's corners. */
function splitRow(shape, { paint, size = Infinity, small, corners, holes = [] }, side, odd) {
  const own = small ? { ...paint, spread: paint.spread * 2.2 } : paint;
  const row = [];
  let start = 0;
  for (const gap of [...holes].sort((a, b) => a.u0 - b.u0).concat({ u0: side.length, u1: side.length })) {
    let [from, to] = [start, gap.u0];
    start = gap.u1;
    if (to - from < 1e-6) continue;
    if (corners && size < Infinity && to - from > 4) {
      const wide = odd ? 1.6 : 0.95;
      if (side.sharpA && from === 0) row.push({ from, to: (from += wide), paint: shape.paints.trim });
      if (side.sharpB && to === side.length) row.push({ to, from: (to -= 2.55 - wide), paint: shape.paints.trim });
    }
    const n = Math.max(1, Math.round((to - from) / (paint.boards ?? size) + (shape.random() - 0.5) * 0.8));
    let last = from;
    for (let i = 1; i <= n; i++) {
      const next = i === n ? to : from + ((to - from) * (i + (shape.random() - 0.5) * 0.5)) / n;
      row.push({ from: last, to: next, paint: own });
      last = next;
    }
  }
  return row;
}

/** Fill the space between two rows of points that run left to right. */
function strip(shape, low, high, color) {
  let l = 0;
  let h = 0;
  while (l + 1 < low.length || h + 1 < high.length) {
    const useLow = h + 1 === high.length || (l + 1 < low.length && (l + 0.5) / (low.length - 1) <= (h + 0.5) / (high.length - 1));
    if (useLow) shape.tri(low[l], low[++l], high[h], color);
    else shape.tri(low[l], high[h + 1], high[h++], color);
  }
}

/**
 * Work out the shape of an opening in a side:
 *   side, u, y   the number of its side, how far right of the middle it is, and the height of its sill
 *   w, h         width and full height
 *   arch         0 for a round arch, 0.5 for a pointed one, null for a straight lintel
 *   bends        how many flat pieces make up half the arch
 *   trim         width of the lighter stones around it
 *   depth        how far its back lies inside the wall
 *   back         what closes it: a paint, or a function that draws it
 */
export function holeOf({ u, y, w, h, arch = 0, bends = 2, trim = 0, depth = 0.8, back }, side) {
  const middle = u + side.length / 2;
  const c = w * (arch ?? 0);
  const spring = arch === null ? h : h - Math.sqrt((w / 2 + c) ** 2 - c * c);
  const loop = (grow) => {
    const r = w / 2 + c + grow;
    const end = Math.acos(c / r);
    const right = arch === null ? [[w / 2 + grow, h + grow]] : [];
    if (arch !== null) for (let i = 0; i < bends; i++) right.push([r * Math.cos((end * i) / bends) - c, spring + r * Math.sin((end * i) / bends)]);
    const left = right.map(([x, v]) => [-x, v]).reverse();
    const top = arch === null ? [] : [[0, spring + r * Math.sin(end)]];
    return [[-w / 2 - grow, 0], [w / 2 + grow, 0], ...right, ...top, ...left].map(([x, v]) => [middle + x, y + v]);
  };
  const [inner, outer] = [loop(0), loop(trim)];
  return {
    side, arch, trim, depth, back, inner, outer,
    u: middle, u0: outer[0][0], u1: outer[1][0], v0: y, spring: outer[2][1], v1: Math.max(...outer.map((p) => p[1])),
  };
}

/** Draw an opening: the wall in the corners above its arch, the trim, its sides going in, and its back. */
export function cut(shape, at, hole, paint, light) {
  const { inner, outer, u0, u1, v0, v1, trim, depth, back } = hole;
  const { trim: pale, dark } = shape.paints;
  const wall = shape.shade(paint, v0, light);
  for (let i = 2; i + 1 < outer.length; i++) {
    shape.tri(at(...outer[i]), at(i < outer.length / 2 ? u1 : u0, v1), at(...outer[i + 1]), wall);
  }
  inner.forEach((p, i) => {
    const j = (i + 1) % inner.length;
    const q = inner[j];
    if (trim && i > 0) shape.quad(at(...outer[i]), at(...outer[j]), at(...q), at(...p), shape.shade(pale, v0, light));
    shape.quad(at(...p), at(...q), at(...q, depth), at(...p, depth), shape.shade(paint, v0, light * (i === 0 ? 0.9 : 0.62)));
  });
  if (typeof back === 'function') back(shape, at, hole);
  else shape.quad(at(u0, v0 - 0.2, depth), at(u1, v0 - 0.2, depth), at(u1, v1, depth), at(u0, v1, depth), shape.shade(back ?? dark, 20));
}
