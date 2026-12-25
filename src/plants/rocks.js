// The shapes of boulders: blocks of stone with their corners cut off flat, and some moss on top.
// A rock of size 1 is 1 m in radius and sits partly in the ground.

import { lin } from '../config.js';
import { random } from '../world/noise.js';
import { add, cross, dot, middle, Shape, unit } from './shape.js';

export const ROCKS = 4;
const BURIED = -0.45;
const TOP = 0.74;

const moss = lin(0x75853f);

/** The solid that is left inside a set of planes [normal, distance]: one list of corners per plane. */
function cutStone(planes) {
  const faces = planes.map(() => []);
  for (let i = 0; i < planes.length; i++) {
    for (let j = i + 1; j < planes.length; j++) {
      for (let k = j + 1; k < planes.length; k++) {
        const [[a, da], [b, db], [c, dc]] = [planes[i], planes[j], planes[k]];
        const volume = dot(a, cross(b, c));
        if (Math.abs(volume) < 1e-6) continue;
        const sum = add(add(cross(b, c).map((v) => v * da), cross(c, a), db), cross(a, b), dc);
        const p = sum.map((v) => v / volume);
        if (planes.every(([n, d]) => dot(n, p) <= d + 1e-9)) for (const f of [i, j, k]) faces[f].push(p);
      }
    }
  }
  return faces;
}

function rock(seed, level) {
  const rand = random(seed);
  const shape = new Shape();
  const planes = [];
  const cut = (angle, up, d) => planes.push([unit([Math.cos(angle), up, Math.sin(angle)]), d]);
  // Four sides, a slanted top and a flat base make a block. The cuts after that take off its corners, big ones first.
  const slant = rand() * Math.PI * 2;
  cut(slant, 2.2 + rand() * 2, 0.5);
  cut(0, -1e6, 0.6);
  for (let i = 0; i < 4; i++) cut(((i + (rand() - 0.5) * 0.5) / 4) * Math.PI * 2, 0.02 + rand() * 0.5, i % 2 ? 0.5 + rand() * 0.16 : 0.74 + rand() * 0.2);
  for (let i = 0; i < 13; i++) cut(i * 2.4 + rand(), i < 4 ? rand() * 0.8 : rand() * 2, 0.66 + rand() * 0.24);
  for (let i = 0; i < 16; i++) cut(i * 2.4 + rand(), rand() * 1.6, 0.74 + rand() * 0.12);
  const faces = cutStone(planes.slice(0, [35, 11, 6][level]));

  const all = faces.flat();
  const wide = Math.max(...all.map((p) => Math.hypot(p[0], p[2])));
  const low = Math.min(...all.map((p) => p[1]));
  const high = Math.max(...all.map((p) => p[1]));
  const place = (p) => [p[0] / wide, BURIED + ((p[1] - low) / (high - low)) * (TOP - BURIED), p[2] / wide];

  faces.forEach((face, f) => {
    if (face.length < 3 || f === 1) return;
    const n = planes[f][0];
    const centre = middle(face);
    const across = unit(add(face[0], centre, -1));
    const along = cross(n, across);
    const angle = (p) => Math.atan2(dot(add(p, centre, -1), along), dot(add(p, centre, -1), across));
    const rim = face.sort((p, q) => angle(p) - angle(q)).map(place);
    const tone = 0.84 + rand() * 0.26;
    const mossy = n[1] > 0.55 && (f === 0 ? rand() < 0.25 : rand() < 0.6);
    const paint = (light) => (mossy ? moss : [1, 1, 1]).map((v) => v * light);
    // Up close, the six big faces are not quite flat: a point somewhere on them stands out a little.
    if (level === 0 && f < 6) {
      const hub = place(add(add(centre, add(face[0], centre, -1), rand() * 0.5), n, 0.03 + rand() * 0.05));
      rim.forEach((p, i) => shape.facet(hub, p, rim[(i + 1) % rim.length], n, paint(tone * (0.9 + rand() * 0.2)), { leaf: mossy ? 0 : 1 }));
      return;
    }
    for (let i = 1; i + 1 < rim.length; i++) shape.facet(rim[0], rim[i], rim[i + 1], n, paint(tone), { leaf: mossy ? 0 : 1 });
  });
  return shape;
}

/** Every rock shape, each at three levels of detail, finest first. */
export const rockShapes = () => Array.from({ length: ROCKS }, (_, i) => [0, 1, 2].map((level) => rock(48 + i * 51, level).pack()));
