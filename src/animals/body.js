// Tools for building animals out of flat triangles. Nothing here needs a browser, so tests can measure the bodies.
//
// An animal faces -z and stands on y = 0, with x = 0 through its middle. Every corner belongs to a part of the body.
// The shader in src/animals/drawing.js turns the parts about their joints, so a whole herd needs only one shape.
//
// A corner is [x, y, z, part, follow, male]. `follow` is how far it goes along when its part turns, from 0 to 1, which
// keeps the skin smooth at a joint. `male` is 1 on what only males have, such as antlers, and -1 on what only the others
// have; the shader folds that away on the rest.

import { cross, dot, middle, unit } from '../plants/shape.js';
import { hash, lerp } from '../world/noise.js';

/** Legs count left hind, left fore, right hind, right fore. The shin is what lies below the knee. */
export const PART = { body: 0, neck: 1, head: 2, leg: 3, shin: 7, tail: 11 };
const FORE = 1;
const HIND = 0;
const RIGHT = 2;

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mirrored = (part) => (part >= PART.leg && part < PART.tail ? PART.leg + ((part - PART.leg) & 4) + ((part - PART.leg + RIGHT) & 3) : part);

export class Body {
  position = [];
  normal = [];
  color = [];
  part = [];

  /** @param shade gives a number near 1 for every facet, so that neighbours never look quite the same */
  constructor(shade = () => 1) {
    this.shade = shade;
  }

  get triangles() {
    return this.position.length / 9;
  }

  /** Add a flat triangle whose bright side looks towards `out`, and unless `alone` its mirror image on the other side. */
  facet(a, b, c, out, color, alone = false) {
    const n = cross(minus(b, a), minus(c, a));
    if (Math.hypot(...n) < 1e-9) return; // two corners in one place
    const corners = dot(n, out) < 0 ? [a, c, b] : [a, b, c];
    const facing = unit(dot(n, out) < 0 ? n.map((v) => -v) : n);
    const k = this.shade();
    const put = (list, side) => {
      for (const [x, y, z, part, follow = 1, male = 0] of list) {
        this.position.push(x * side, y, z);
        this.normal.push(facing[0] * side, facing[1], facing[2]);
        this.color.push(color[0] * k, color[1] * k, color[2] * k);
        this.part.push(side < 0 ? mirrored(part) : part, follow, male);
      }
    };
    put(corners, 1);
    if (!alone) put([corners[0], corners[2], corners[1]], -1);
  }

  /** Stretch a skin over rings with the same number of corners. `paint(ring, side)` gives the colour of a stretch. */
  skin(rings, closed, paint) {
    for (let k = 0; k + 1 < rings.length; k++) {
      const [near, far] = [rings[k], rings[k + 1]];
      const core = middle([middle(near), middle(far)]);
      if (!closed) core[0] = 0;
      const sides = closed ? near.length : near.length - 1;
      for (let i = 0; i < sides; i++) {
        const j = (i + 1) % near.length;
        const quad = [near[i], near[j], far[j], far[i]];
        const out = minus(middle(quad), core);
        const color = paint(k, i);
        this.facet(near[i], near[j], far[i], out, color);
        this.facet(near[j], far[j], far[i], out, color);
      }
    }
  }

  /** Close the end of a skin with a fan around its first corner. */
  cap(ring, out, color) {
    for (let i = 1; i + 1 < ring.length; i++) this.facet(ring[0], ring[i], ring[i + 1], out, color);
  }
}

/** A colour between two others. */
export const blend = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

/** A shade for new Body(): neighbouring facets differ by a few per cent. */
export function uneven(seed) {
  let n = 0;
  return () => 0.96 + 0.08 * hash(seed, n++);
}

/** Half an outline from the back round one side to the belly, as [across, up]. The mirror image makes it whole. */
export const ROUND = [[0, 1], [0.68, 0.66], [1, -0.02], [0.7, -0.7], [0, -1]];
export const SLIM = [[0, 1], [0.86, 0.5], [0.86, -0.5], [0, -1]];

/**
 * Half a ring around the middle line of an animal.
 * @param at [y, z] of its centre @param lean how far the ring leans back from upright, in radians
 */
export function halfRing(outline, [y, z], lean, wide, top, low, part, follow, male) {
  return outline.map(([across, up]) => {
    const h = up * (up > 0 ? top : low);
    return [across * wide, y + h * Math.cos(lean), z + h * Math.sin(lean), part, follow, male];
  });
}

/** A whole ring around a leg on the right side. */
function legRing(sides, [y, z, wide, deep, x], part, follow) {
  return Array.from({ length: sides }, (_, i) => {
    const a = ((i + 0.5) / sides) * Math.PI * 2;
    return [x + Math.sin(a) * wide, y, z - Math.cos(a) * deep, part, follow];
  });
}

/** A tapering tube through points [x, y, z, radius]; a radius of 0 closes it to a tip. */
function tube(body, path, sides, part, male, paint) {
  const rings = path.map(([x, y, z, r], k) => {
    const along = unit(minus(path[Math.min(k + 1, path.length - 1)], path[Math.max(k - 1, 0)]));
    const side = unit(cross(along, Math.abs(along[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
    const up = cross(side, along);
    return Array.from({ length: sides }, (_, i) => {
      const a = (i / sides) * Math.PI * 2;
      const [c, s] = [Math.cos(a) * r, Math.sin(a) * r];
      return [x + side[0] * c + up[0] * s, y + side[1] * c + up[1] * s, z + side[2] * c + up[2] * s, part, 1, male];
    });
  });
  body.skin(rings, true, paint);
}

/**
 * A four-legged animal, put together from a description such as those in src/animals/beasts.js.
 * @returns { body, joints }: `joints` is where each part turns, as [y, z], in the order of PART
 */
export function fourLegs(is, shade) {
  const body = new Body(shade);
  const { paint } = is;
  const joints = Array.from({ length: 12 }, () => [0, 0]);

  const torso = is.torso.map(([z, y, wide, top, low]) => halfRing(ROUND, [y, z], 0, wide, top, low, PART.body, 1));
  body.skin(torso, false, (k, i) => paint.torso(k / (torso.length - 2), i));
  body.cap(torso[0], [0, 0, -1], paint.torso(0, 2));
  body.cap(torso.at(-1), [0, 0, 1], paint.torso(1, 2));

  joints[PART.neck] = is.neckJoint;
  const neck = is.neck.map(([z, y, lean, wide, top, low, follow]) => halfRing(ROUND, [y, z], lean, wide, top, low, PART.neck, follow));
  body.skin(neck, false, (k, i) => paint.neck(k / (neck.length - 2), i));
  if (is.mane) {
    const mane = is.mane.map(([z, y, lean, wide, top, low, follow]) => halfRing(ROUND, [y, z], lean, wide, top, low, PART.neck, follow, 1));
    body.skin(mane, false, (k, i) => paint.mane(k / (mane.length - 2), i));
  }

  joints[PART.head] = is.headJoint;
  const head = is.head.map(([z, y, lean, wide, top, low]) => halfRing(ROUND, [y, z], lean, wide, top, low, PART.head, 1));
  body.skin(head, false, (k, i) => paint.head(k, i));
  body.cap(head[0], [0, 0.2, 1], paint.head(0, 0));
  body.cap(head.at(-1), [0, 0, -1], paint.head(head.length - 2, 1));
  for (const { points, color } of is.flaps ?? []) {
    // Thin things such as ears: a leaf with a hollow front and a rounded back.
    const [root, one, tip, other] = points.map((p) => [...p, PART.head]);
    const n = unit(cross(minus(tip, root), minus(other, one)));
    const front = n[2] > 0 ? n.map((v) => -v) : n;
    const width = Math.hypot(...minus(one, other).slice(0, 3));
    const inwards = (depth) => [...middle([one, other]).map((v, i) => v - front[i] * depth * width), PART.head];
    for (const [a, b] of [[root, one], [one, tip], [tip, other], [other, root]]) {
      body.facet(a, b, inwards(0.1), front, color[0]);
      body.facet(a, b, inwards(0.4), front.map((v) => -v), color[1]);
    }
  }
  for (const { path, sides = 3, color, male = 0 } of is.horns ?? []) {
    tube(body, path, sides, PART.head, male, (k) => (typeof color === 'function' ? color(k) : color));
  }

  for (const [which, leg] of [[FORE, is.fore], [HIND, is.hind]]) {
    const number = which + RIGHT;
    for (const n of [which, which + RIGHT]) {
      joints[PART.leg + n] = leg.hip;
      joints[PART.shin + n] = leg.knee;
    }
    const rings = leg.rings.map((ring) => {
      const [y, , , , , follow = 1] = ring;
      const low = y < leg.knee[0] - 0.001;
      return legRing(leg.sides ?? 4, ring, (low ? PART.shin : PART.leg) + number, follow);
    });
    body.skin(rings, true, (k) => paint.leg(k / (rings.length - 2), which === FORE));
  }

  joints[PART.tail] = is.tailJoint;
  if (is.tail) {
    const tail = is.tail.map(([z, y, lean, wide, top, low, follow]) => halfRing(SLIM, [y, z], lean, wide, top, low, PART.tail, follow));
    body.skin(tail, false, (k, i) => paint.tail(k / (tail.length - 2), i));
    body.cap(tail.at(-1), [0, -1, 1], paint.tail(1, 1));
  }
  return { body, joints };
}
