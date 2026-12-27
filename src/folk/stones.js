// The boulders that the stone folk are made of: blocks with their corners cut off flat, like the rocks in the valley.
// Nothing here needs a browser.
//
// Every stone is drawn around its own middle, at its real size in metres. A being faces -z.

import { lin } from '../config.js';
import { add, cross, dot, middle, unit } from '../plants/shape.js';
import { random } from '../world/noise.js';

const MOSS = [lin(0x69753e), lin(0x606c39), lin(0x737c49)];

/** The solid left inside a set of planes [normal, distance]: one list of corners per plane. */
function cutStone(planes) {
  const faces = planes.map(() => []);
  for (let i = 0; i < planes.length; i++) {
    for (let j = i + 1; j < planes.length; j++) {
      for (let k = j + 1; k < planes.length; k++) {
        const [[a, da], [b, db], [c, dc]] = [planes[i], planes[j], planes[k]];
        const volume = dot(a, cross(b, c));
        if (Math.abs(volume) < 1e-6) continue;
        const p = add(add(cross(b, c).map((v) => v * da), cross(c, a), db), cross(a, b), dc).map((v) => v / volume);
        if (planes.every(([n, d]) => dot(n, p) <= d + 1e-9)) for (const f of [i, j, k]) faces[f].push(p);
      }
    }
  }
  return faces;
}

/**
 * One boulder.
 *   size   [width, height, depth] in metres
 *   seed   the same seed always gives the same stone
 *   block  1 is a box with sharp corners, 2 is round like a cobble
 *   cuts   how many corners are cut off
 *   narrow [x, z] how much narrower it is at its foot, as a share
 *   planes more cuts, as [x, y, z, distance] with the stone reaching from -1 to 1 each way
 *   moss   the share of its facets on the back and on top where moss grows
 *   light  how bright it is
 * @returns { position, color, own } three numbers per corner, and one that is 1 where the being's own colour applies
 */
export function stone({ size, seed, block = 1.3, cuts = 13, narrow = [0, 0], planes: more = [], moss = 0, mossy = [0, 0.75, 0.65], light = 1 }) {
  const rand = random(seed);
  const jitter = (k) => (rand() - 0.5) * k;
  const out = (n) => (Math.abs(n[0]) ** block + Math.abs(n[1]) ** block + Math.abs(n[2]) ** block) ** (1 / block);
  const planes = [];
  const cut = (n, k = 1) => {
    const u = unit(n);
    planes.push([u, out(u) * k]);
  };
  const [nx, nz] = narrow;
  for (const [x, y, z] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) {
    cut([x + jitter(0.2), y - Math.abs(x) * nx - Math.abs(z) * nz + jitter(0.16), z + jitter(0.2)], 0.93 + 0.06 * rand());
  }
  const turn = rand() * 6;
  for (let i = 0; i < cuts; i++) { // spread evenly over all directions, but not in rows
    const y = 1 - (2 * (i + 0.5)) / cuts;
    const a = turn + i * 2.399963 + jitter(0.7);
    const r = Math.sqrt(1 - y * y);
    cut([Math.cos(a) * r, y + jitter(0.3), Math.sin(a) * r], 0.84 + 0.12 * rand());
  }
  for (const [x, y, z, d] of more) planes.push([unit([x, y, z]), d]);

  const faces = cutStone(planes);
  const half = size.map((v) => v / 2);
  const position = [];
  const color = [];
  const own = [];
  faces.forEach((face, f) => {
    if (face.length < 3) return;
    const [n] = planes[f];
    const centre = middle(face);
    const across = unit(add(face[0], centre, -1));
    const along = cross(n, across);
    const angle = (p) => Math.atan2(dot(add(p, centre, -1), along), dot(add(p, centre, -1), across));
    const rim = [...face].sort((p, q) => angle(p) - angle(q)).filter((p, i, all) => Math.hypot(...add(p, all[(i + 1) % all.length], -1)) > 1e-6);
    if (rim.length < 3) return;
    const green = moss > 0 && dot(n, unit(mossy)) > 0.35 && rand() < moss;
    const paint = green ? MOSS[Math.floor(rand() * MOSS.length)] : [1, 1, 1];
    const tone = light * (0.93 + 0.14 * rand());
    const put = (corners, k) => {
      for (const p of corners) {
        position.push(p[0] * half[0], p[1] * half[1], p[2] * half[2]);
        color.push(...paint.map((v) => v * tone * k));
        own.push(green ? 0 : 1);
      }
    };
    // Large faces are not quite flat: a point somewhere on them stands out a little.
    const wide = Math.max(...rim.map((p) => Math.hypot(...add(p, centre, -1).map((v, i) => v * half[i]))));
    if (wide > 0.17 && rim.length > 3) {
      const hub = add(add(centre, add(rim[0], centre, -1), rand() * 0.45), n, 0.02 + rand() * 0.045);
      rim.forEach((p, i) => put([hub, p, rim[(i + 1) % rim.length]], 0.965 + 0.07 * rand()));
    } else {
      for (let i = 1; i + 1 < rim.length; i++) put([rim[0], rim[i], rim[i + 1]], 1);
    }
  });
  return { position, color, own };
}

/** All stones of a being in one shape. `which` says for every corner which stone it belongs to. */
export function bodyOf(stones) {
  const all = { position: [], color: [], own: [], which: [] };
  stones.forEach((s, i) => {
    const made = s.made ?? stone(s);
    all.position.push(...made.position);
    all.color.push(...made.color);
    all.own.push(...made.own);
    for (let k = 0; k < made.own.length; k++) all.which.push(i);
  });
  return all;
}
