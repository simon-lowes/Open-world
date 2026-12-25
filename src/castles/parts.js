// The kit of parts that castles are put together from.

import { courses, onSide, panels, reach, rect, ring, round, run, sweep, wall } from './walls.js';

// Openings ---------------------------------------------------------------------------------------------------

/** A narrow slot for archers. */
export const slit = (side, u, y, h = 2.4) => ({ side, u, y, w: 0.6, h, arch: null, depth: 1 });

/** An arched window with pale stones around it. */
export const arched = (side, u, y, w, h, more) => ({ side, u, y, w, h, trim: 0.35, ...more });

/** The same opening n times in a row, `gap` apart, around the place of the first. */
export const inRow = (n, gap, opening) => Array.from({ length: n }, (_, i) => ({ ...opening, u: opening.u + (i - (n - 1) / 2) * gap }));

/** Which side of a round tower with n sides looks towards this many degrees from the front. */
export const facing = (n, degrees) => (Math.round((degrees / 360) * n) + n) % n;

/** Closes a wide opening with another wall that has openings of its own. */
export const wallWith = (openings) => (shape, at, { u0, u1, v0, v1, depth }) => {
  wall(shape, { length: u1 - u0 }, (u, y, deeper = 0) => at(u0 + u, y, depth + deeper), v0, v1, { openings, light: 0.9 });
};

/** Closes a gateway: two heavy wooden leaves with iron straps, and the points of a raised portcullis above. */
export function doors(shape, at, { u, u0, u1, v0, v1, depth }) {
  const { wood, iron } = shape.paints;
  const half = (u1 - u0) / 2;
  const across = [0.08, 0.2, 0.4, 0.6, 0.8, 1].map((t, i) => (i ? t * half : t));
  const lines = [...across.map((x) => u - x).reverse(), ...across.map((x) => u + x)];
  const rows = [0, 0.09, 0.14, 0.36, 0.41, 0.62, 0.67, 1].map((t) => v0 + t * (v1 - v0));
  for (let r = 0; r + 1 < rows.length; r++) {
    for (let i = 0; i + 1 < lines.length; i++) {
      const color = shape.shade(i === 5 || r % 2 ? iron : wood, 20); // the middle column is the gap between the leaves
      shape.quad(at(lines[i], rows[r], depth), at(lines[i + 1], rows[r], depth), at(lines[i + 1], rows[r + 1], depth), at(lines[i], rows[r + 1], depth), color);
    }
  }
  const bar = (x, y, o) => at(x, y, -o);
  for (let i = -2; i <= 2; i++) {
    const x = u + (i * half) / 2.6;
    box(shape, [x - 0.13, x + 0.13], [v1 - 2.9 + Math.abs(i) * 0.25, v1], [-1.5, -1.25], iron, { at: bar, under: true });
  }
  box(shape, [u0, u1], [v1 - 2.1, v1 - 1.8], [-1.55, -1.2], iron, { at: bar, under: true });
}

/** What stops people at a gateway in the wall at z = 0: the wall on both sides, and the shut doors `depth` metres further in. */
export function solidGate(shape, { width, gap, depth, y1 }) {
  const side = (width - gap) / 2;
  for (const x of [-1, 1]) shape.solidBox((x * (gap + side)) / 2, -depth / 2, side, depth, y1);
  shape.solidBox(0, -depth - 1, width, 2, y1);
}

// Small solids -----------------------------------------------------------------------------------------------

/**
 * A box from [x0, x1] by [y0, y1] by [z0, z1]. `at` bends it into other coordinates, `slope` lowers the front
 * edge of its top, and `under` adds its underside.
 */
export function box(shape, [x0, x1], [y0, y1], [z0, z1], paint, { at = (...p) => p, slope = 0, light = 1, under = false } = {}) {
  const low = [at(x0, y0, z1), at(x1, y0, z1), at(x1, y0, z0), at(x0, y0, z0)];
  const top = [at(x0, y1 - slope, z1), at(x1, y1 - slope, z1), at(x1, y1, z0), at(x0, y1, z0)];
  low.forEach((corner, i) => {
    const j = (i + 1) % 4;
    shape.quad(corner, low[j], top[j], top[i], shape.shade(paint, y0, light));
  });
  shape.quad(...top, shape.shade(paint, y1, light * 1.05));
  if (under) shape.quad(low[3], low[2], low[1], low[0], shape.shade(paint, y0, light * 0.5));
}

/** A flat plate in space, `thick` metres deep: corners a, b, c, d counter-clockwise as seen from above. */
function slab(shape, corners, thick, paint, edge = paint) {
  const [a, b, c, d] = corners;
  const between = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
  const width = Math.hypot(...b.map((v, i) => v - a[i]));
  const height = Math.hypot(...d.map((v, i) => v - a[i]));
  const steps = courses(shape, Math.max(a[1], d[1]), height, 0.8);
  const lines = [0, ...steps.map(({ v }) => v / height)].map((t) => (u) => between(between(a, b, u / width), between(d, c, u / width), t));
  panels(shape, { length: width }, lines, steps.map(({ size }) => ({ paint, size, light: 1 })));
  const low = corners.map(([x, y, z]) => [x, y - thick, z]);
  corners.forEach((corner, i) => {
    const j = (i + 1) % 4;
    shape.quad(low[i], low[j], corners[j], corner, shape.shade(edge, corner[1], 0.85));
  });
  shape.quad(low[3], low[2], low[1], low[0], shape.shade(edge, low[0][1], 0.45));
}

/** A chimney with a wider rim. */
export function chimney(shape, w, d, y0, y1) {
  const { trim, dark } = shape.paints;
  sweep(shape, ring(rect(w, d)), [[y0, 0], [y1 - 0.9, 0], [y1 - 0.9, 0.4, trim], [y1, 0.4, trim], [y1, -0.3, trim], [y1 - 0.5, -Math.min(w, d) / 2, dark]], { fine: 0.6 });
}

/** A flight of n steps that climbs from the front up to height y at z = 0. People can walk on it. */
export function stairs(shape, width, y, n, { rise = 0.42, tread = 0.95 } = {}) {
  const paint = shape.paints.trim;
  const lines = [];
  const rows = [];
  for (let i = n; i > 0; i--) {
    const [top, front, back] = [y - (i - 1) * rise, (i - 1) * tread, (i - 2) * tread];
    lines.push((u) => [u - width / 2, top - rise, front], (u) => [u - width / 2, top, front]);
    rows.push({ paint, size: 4.6, light: 0.88 }, { paint, size: 4.6, light: 1 });
    if (i > 1) shape.solidBox(0, (front + back) / 2, width, tread, top);
  }
  rows.pop();
  panels(shape, { length: width }, lines, rows);
}

// Wall heads -------------------------------------------------------------------------------------------------

/** Cross-section of a battlemented wall head: a parapet standing out from the face, and down to the floor behind it. */
const parapet = (y, { out = 0.8, rise = 1.1, thick = 0.7 } = {}) => [[y - 0.5, 0], [y - 0.5, out], [y + rise, out], [y + rise, out - thick], [y, out - thick]];

/** Cross-section of a string course, a ledge of pale stone that runs around a wall. */
export const ledge = (y, out, paint) => [[y, out], [y, out + 0.45, paint], [y + 0.4, out + 0.45, paint], [y + 0.8, out, paint]];

/** The teeth on top of a parapet, and the corbels that carry it. */
export function battlements(shape, sides, y, { out = 0.8, rise = 1.1, thick = 0.7, tooth = 1.4, pitch = 2.8, corbels = 1.8 } = {}) {
  const { stone, trim } = shape.paints;
  for (const side of sides) {
    const [a, b] = [onSide(side, 0, 0, out), onSide(side, side.length, 0, out)];
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const at = (x, h, o) => onSide(side, (x / length) * side.length, h, o);
    const teeth = Math.max(1, Math.round(length / pitch));
    const half = (length / teeth) * 0.31;
    for (let i = 0; i < teeth; i++) {
      const x = ((i + 0.5) * length) / teeth;
      box(shape, [x - half, x + half], [y + rise, y + rise + tooth], [out - thick, out], stone, { at, slope: 0.3 });
    }
    const n = corbels ? Math.max(1, Math.round(length / corbels)) : 0;
    for (let i = 0; i < n; i++) bracket(shape, at, ((i + 0.5) * length) / n, y - 0.5, out - 0.1, trim);
  }
}

/** A wedge of stone or wood that carries something standing out from a wall, up to height y. */
function bracket(shape, at, x, y, out, paint) {
  const [l, r, foot] = [x - 0.36, x + 0.36, y - out * 1.9];
  const color = shape.shade(paint, y, 0.9);
  shape.quad(at(l, foot, 0), at(r, foot, 0), at(r, y, out), at(l, y, out), color);
  shape.tri(at(l, foot, 0), at(l, y, out), at(l, y, 0), color);
  shape.tri(at(r, foot, 0), at(r, y, 0), at(r, y, out), color);
}

/** A flat floor or paved yard over an outline, looking up. */
export function floor(shape, corners, y, paint = shape.paints.floor) {
  const [first, ...rest] = corners.map(([x, z]) => [x, y, z]);
  for (let i = 0; i + 1 < rest.length; i++) shape.tri(first, rest[i], rest[i + 1], shape.shade(paint, y));
}

// Roofs ------------------------------------------------------------------------------------------------------

/**
 * A roof that rises from the eaves over any outline to a point, or to a ridge when the outline is long.
 * `flare` bends it inward near the eaves, like a witch's hat, and `tip` adds a gilded spike.
 */
export function spire(shape, corners, y, height, { over = 0.6, flare = 0, tip = 0 } = {}) {
  const { roof, trim } = shape.paints;
  const deep = reach(corners);
  const bend = flare ? [[y + 0.35 + height * 0.28, -deep * (0.28 + flare)]] : [];
  sweep(shape, ring(corners), [[y, -0.3], [y, over, trim], [y + 0.35, over, trim], ...bend, [y + height, -deep]], { paint: roof, fine: 0.9 });
  if (tip) finial(shape, y + height - tip * 0.25, tip);
}

function finial(shape, y, h) {
  const corners = round(5, h * 0.16);
  const r = reach(corners);
  sweep(shape, ring(corners), [[y, -r * 0.6], [y + h * 0.28, 0], [y + h * 0.45, -r * 0.65], [y + h, -r]], { paint: shape.paints.gold, fine: 0.1 });
}

/** A pole standing at height y, with a flag. */
export function flagpole(shape, y, height, length, width) {
  const half = length * 0.028;
  box(shape, [-half, half], [y, y + height], [-half, half], shape.paints.wood);
  shape.flag([0, y + height - 0.2, 0], length, width, shape.paints.cloth.from);
}

// Towers and walls -------------------------------------------------------------------------------------------

/**
 * A tower on any outline, standing at the origin of the current part.
 *   from      where it starts, when it stands on something else; `bracket` makes it grow out of a wall there
 *   foot      how far its sloping base spreads at the ground, and `slope` how high that base is
 *   taper     how much wider it is at the bottom than at the top
 *   ledges    heights of string courses
 *   head      'open' has battlements, 'capped' also a pointed roof inside them, 'eaves' a roof over the whole
 *             tower, 'timber' a wooden gallery with a roof, and 'flat' only a rim of pale stone
 *   roof      height of that roof, with its `flare` and `tip`
 *   flag      a flag on top: height of its pole, and its length and width
 */
export function tower(shape, corners, {
  height, from, bracket: grows = 0, foot = 0.8, slope = 4, taper = 0.35, ledges = [], openings = [], head = 'open',
  roof = 12, flare, tip, flag, battle, paint, fine, solid = from === undefined,
}) {
  const { floor, wood, trim } = shape.paints;
  const sides = ring(corners);
  const middle = -reach(corners);
  const grounded = from === undefined;
  const start = !grounded ? from + grows : foot ? slope : -shape.deep;
  const out = (y) => (taper * (height - y)) / (height - start);
  const base = grounded && foot ? [[-shape.deep, taper + (foot * (slope + shape.deep)) / slope]] : grows ? [[from, middle]] : [];
  const section = [...base, [start, taper], ...ledges.flatMap((y) => ledge(y, out(y), trim))];
  if (head === 'open' || head === 'capped') section.push(...parapet(height, battle), [height, middle, floor]);
  else if (head === 'eaves') section.push([height, 0]);
  else if (head === 'flat') section.push([height - 0.9, 0], [height - 0.9, 0.5, trim], [height, 0.5, trim], [height, middle, floor]);
  else section.push([height, 0], [height, 1.3, wood], [height + 2.7, 1.3, wood]);
  sweep(shape, sides, section, { paint, fine, openings });

  if (head === 'open' || head === 'capped') battlements(shape, sides, height, battle);
  if (head === 'capped') {
    const inner = corners.map(([x, z]) => [x * 0.72, z * 0.72]);
    sweep(shape, ring(inner), [[height, 0], [height + 2.6, 0]]);
    spire(shape, inner, height + 2.4, roof, { flare, tip });
  }
  if (head === 'eaves') spire(shape, corners, height - 0.4, roof, { flare, tip });
  if (head === 'timber') {
    const wide = corners.map(([x, z]) => [x * (1 - 1.3 / middle), z * (1 - 1.3 / middle)]);
    for (const side of sides) for (const t of [0.25, 0.75]) bracket(shape, (x, y, o) => onSide(side, x, y, o), side.length * t, height, 1.2, wood);
    spire(shape, wide, height + 2.4, roof, { flare, tip });
  }
  const top = head === 'open' || head === 'flat' ? height : height + roof;
  if (flag) flagpole(shape, top, ...flag);
  if (!solid) return;
  if (corners.length === 4) shape.solidBox(0, 0, (corners[1][0] + taper + foot) * 2, (corners[0][1] + taper + foot) * 2, top);
  else shape.solidRound(0, 0, Math.hypot(...corners[0]) + taper + foot, top);
}

/**
 * A curtain wall from a to b with a walk along its top, behind battlements or under a lean-to roof that rises by
 * `roof` metres. Its ends are open, so let them run into towers.
 */
export function curtain(shape, a, b, { height, from, inside = from ?? 0, thick = 3, foot = 0.8, slope = 4, ledges = [], openings, piers = 0, battle, roof, solid = from === undefined }) {
  const { trim, floor } = shape.paints;
  const side = run(a, b);
  const base = from !== undefined ? [[from, 0]] : foot ? [[-shape.deep, (foot * (slope + shape.deep)) / slope], [slope, 0]] : [[-shape.deep, 0]];
  const head = roof
    ? [[height, 0], [height, 0.8, trim], [height + 0.4, 0.8, trim], [height + 0.4 + roof, -thick, shape.paints.roof]]
    : [...parapet(height, battle), [height, -thick, floor]];
  sweep(shape, [side], [...base, ...ledges.flatMap((y) => ledge(y, 0, trim)), ...head, [inside, -thick]], { openings });
  if (!roof) battlements(shape, [side], height, battle);
  for (let i = 0; i < piers; i++) {
    buttress(shape, side, (side.length * (i + 1)) / (piers + 1), 2.4, [[-shape.deep, 2.4], [height * 0.3, 2.2], [height * 0.42, 1.3], [height * 0.6, 1.2], [height * 0.76, 0]]);
  }
  if (!solid) return;
  const turn = (Math.atan2(side.out[0], side.out[1]) * 180) / Math.PI;
  shape.place([(a[0] + b[0]) / 2, 0, (a[1] + b[1]) / 2], turn, () => {
    shape.solidBox(0, (foot - thick) / 2, side.length, thick + foot, height);
  });
}

/** A buttress u metres along a side. Its section is a path of [y, out] points from the foot to the wall. */
function buttress(shape, side, u, width, section, paint = shape.paints.stone) {
  const at = (x, y, out) => onSide(side, x, y, out);
  const [l, r] = [u - width / 2, u + width / 2];
  const [a, b] = [at(l, 0, 0), at(r, 0, 0)];
  sweep(shape, [run([a[0], a[2]], [b[0], b[2]])], section, { paint, fine: 0.6 });
  for (let i = 1; i < section.length; i++) {
    const [[y0, out0], [y1, out1]] = [section[i - 1], section[i]];
    const color = shape.shade(paint, (y0 + y1) / 2, 0.95);
    shape.quad(at(l, y0, -0.3), at(l, y0, out0), at(l, y1, out1), at(l, y1, -0.3), color);
    shape.quad(at(r, y0, out0), at(r, y0, -0.3), at(r, y1, -0.3), at(r, y1, out1), color);
  }
}

// Houses -----------------------------------------------------------------------------------------------------

/**
 * A house with a gable at front and back and a steep roof between them. Openings above the eaves belong to
 * the gables.
 *   from      where it starts, when it stands on something else
 *   steps     number of steps up each side of a crow-stepped gable; without them the roof oversails the walls
 */
export function hall(shape, w, d, { eaves, ridge, from = -1, openings = [], steps = 0, over = 0.6, paint = shape.paints.stone, roof = shape.paints.roof, fine, solid = false }) {
  const { trim } = shape.paints;
  const sides = ring(rect(w, d));
  const pitch = (ridge - eaves) / (w / 2);
  const cornice = [[eaves - 0.5, 0], [eaves - 0.5, 0.45, trim], [eaves, 0.45, trim], [eaves, 0, trim]];
  sweep(shape, sides, [[from, 0], ...cornice], { paint, fine, openings: openings.filter((o) => o.y < eaves) });
  for (const k of [0, 2]) {
    const at = (u, y, depth = 0) => {
      const half = (ridge - y) / pitch; // half the gable's width at this height
      return onSide(sides[k], Math.min(w / 2 + half, Math.max(w / 2 - half, u)), y, -depth);
    };
    wall(shape, { length: w }, at, eaves, ridge, { paint, openings: openings.filter((o) => o.y >= eaves && (o.side ?? 0) === k) });
  }
  const z = steps ? d / 2 - 0.6 : d / 2 + over;
  const [x, low, top] = [w / 2 + over, eaves + 0.4 - over * pitch, ridge + 0.4];
  slab(shape, [[x, low, z], [x, low, -z], [0, top, -z], [0, top, z]], 0.55, roof, trim);
  slab(shape, [[-x, low, -z], [-x, low, z], [0, top, z], [0, top, -z]], 0.55, roof, trim);
  for (let i = 0; i < steps; i++) {
    const [x0, x1] = [(w / 2) * (1 - (i + 1) / steps), (w / 2) * (1 - i / steps)];
    const y1 = eaves + ((ridge - eaves) * (i + 1)) / steps + 0.9;
    const y = [Math.max(eaves, y1 - (ridge - eaves) / steps - 1.6), y1];
    for (const z of [[d / 2 - 0.7, d / 2 + 0.45], [-d / 2 - 0.45, 0.7 - d / 2]]) {
      box(shape, [x0, x1], y, z, trim, { under: true });
      box(shape, [-x1, -x0], y, z, trim, { under: true });
    }
  }
  if (solid) shape.solidBox(0, 0, w, d, ridge);
}

// Cloth ------------------------------------------------------------------------------------------------------

/** A long banner hanging from a rod at y = 0, in front of a wall that lies at z = 0. */
export function banner(shape, w, h) {
  const { cloth, badge, wood } = shape.paints;
  const down = [0, -0.5, -h * 0.2, -h * 0.2 - w * 0.42, -h * 0.2 - w * 0.84, -h];
  const at = (i, j) => [(i / 4 - 0.5) * w, down[j] + (j === 5 ? Math.min(i, 4 - i) * w * 0.24 : 0), i % 2 ? 0.8 : 0.55];
  box(shape, [-w / 2 - 0.4, w / 2 + 0.4], [-0.1, 0.15], [0.5, 0.92], wood, { under: true });
  for (let i = 0; i < 4; i++) {
    const light = i % 2 ? 0.9 : 1.05;
    for (let j = 0; j < 5; j++) {
      const [a, b, c, d] = [at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), at(i, j)];
      const [lower, upper] = (i + j) % 2 ? [[a, b, c], [a, c, d]] : [[d, a, b], [d, b, c]];
      const middle = i === 1 || i === 2; // four half-coloured cells make a diamond
      shape.tri(...lower, shape.shade(j === 0 || (middle && j === 2) ? badge : cloth, 20, light));
      shape.tri(...upper, shape.shade(j === 0 || (middle && j === 3) ? badge : cloth, 20, light));
    }
    shape.quad(at(i + 1, 5), at(i, 5), at(i, 0), at(i + 1, 0), shape.shade(cloth, 20, 0.7));
  }
}
