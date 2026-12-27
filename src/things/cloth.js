// Tools for figures dressed in cloth: the old keeper (keeper.js) and the people in the lake castle (person.js). Everything is
// made of flat facets that are stretched over rings of points. Nothing here needs a browser.

import { lin } from '../config.js';
import { add, cross, dot, middle, unit } from '../plants/shape.js';
import { random } from '../world/noise.js';

/** `paints` gives every colour a name. All tools add to `out`; `part` says which part of the figure a facet belongs to. */
export function tailor(paints, seed) {
  const rand = random(seed);
  const out = { position: [], normal: [], color: [], part: [] };
  const near = (v, k) => v + (rand() - 0.5) * k;

  function facet(a, b, c, away, paint, part, light = 1) {
    let n = cross(add(b, a, -1), add(c, a, -1));
    if (Math.hypot(...n) < 1e-9) return;
    const flip = dot(n, away) < 0;
    n = unit(flip ? n.map((v) => -v) : n);
    const k = (0.95 + 0.1 * rand()) * light;
    for (const p of flip ? [a, c, b] : [a, b, c]) {
      out.position.push(...p);
      out.normal.push(...n);
      out.color.push(...lin(paints[paint]).map((v) => v * k));
      out.part.push(part);
    }
  }
  /** Stretch cloth over rings of points. `paint(band, side)` names its colour, or nothing where there is a hole. */
  function skin(rings, paint, part, { open = false, inside = false, light = 1 } = {}) {
    for (let k = 0; k + 1 < rings.length; k++) {
      const [p, q] = [rings[k], rings[k + 1]];
      const core = middle([middle(p), middle(q)]);
      for (let i = 0; i < p.length - (open ? 1 : 0); i++) {
        const j = (i + 1) % p.length;
        const away = add(middle([p[i], p[j], q[i], q[j]]), core, -1).map((v) => (inside ? -v : v));
        const name = typeof paint === 'function' ? paint(k, i) : paint;
        if (!name) continue;
        if ((i + k) % 2) { facet(p[i], p[j], q[i], away, name, part, light); facet(p[j], q[j], q[i], away, name, part, light); }
        else { facet(p[i], p[j], q[j], away, name, part, light); facet(p[i], q[j], q[i], away, name, part, light); }
      }
    }
  }
  const cap = (ring, away, paint, part) => { const m = middle(ring); ring.forEach((p, i) => facet(m, p, ring[(i + 1) % ring.length], away, paint, part)); };
  /** A level ring around [x, y, z]. `front` pushes the side at the front further out. */
  const ring = ([x, y, z], rx, rz, n = 9, { front = 0, rough = 0.02, turn = 0.5 } = {}) => Array.from({ length: n }, (_, i) => {
    const a = ((i + turn) / n) * Math.PI * 2;
    const s = -Math.cos(a);
    return [near(x + Math.sin(a) * rx, rough), near(y, rough), near(z + s * (rz + (s < 0 ? front : 0)), rough)];
  });
  /** A tube through points [x, y, z, radius]. */
  const tube = (path, sides, paint, part, ends = true) => {
    const rings = path.map(([x, y, z, r], k) => {
      const along = unit(add(path[Math.min(k + 1, path.length - 1)].slice(0, 3), path[Math.max(k - 1, 0)].slice(0, 3), -1));
      const side = unit(cross(along, Math.abs(along[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0]));
      const up = cross(side, along);
      return Array.from({ length: sides }, (_, i) => {
        const a = (i / sides) * Math.PI * 2;
        return [x, y, z].map((v, c) => v + (side[c] * Math.cos(a) + up[c] * Math.sin(a)) * r);
      });
    });
    skin(rings, paint, part);
    if (ends) { cap(rings[0], add(path[0], path[1], -1), paint, part); cap(rings.at(-1), add(path.at(-1), path.at(-2), -1), paint, part); }
  };

  return { out, near, facet, skin, cap, ring, tube };
}
