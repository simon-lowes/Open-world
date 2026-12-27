// The old keeper of the lamp, who sits on a log (src/castles/things.js). A shape in four parts that turn about their joints: the
// body with the lap, the head with the hood, and both arms. The keeper faces -z, and the ground is at 0. Nothing here needs a
// browser.

import { turnBetween } from '../angles.js';
import { lin } from '../config.js';
import { add, cross, dot, middle, unit } from '../plants/shape.js';
import { clamp, random } from '../world/noise.js';

export const PART = { body: 0, head: 1, armR: 2, armL: 3 };
/** Where each part turns, in metres. */
export const JOINTS = [[0, 0.5, 0.05], [0, 1.05, -0.04], [0.23, 0.95, 0.05], [-0.23, 0.95, 0.05]];

const PAINT = {
  cloak: 0x64574a, fold: 0x564a3f, patch: 0x5b6063, lining: 0x2d2520, scarf: 0x94713a, wool: 0x7c7a70,
  skin: 0x87604a, shade: 0x62453a, hair: 0x9d978b, eye: 0x211a16, mitt: 0x5f4535, boot: 0x43352a, iron: 0x3a393c,
};

export function keeperShape() {
  const rand = random(411);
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
      out.color.push(...lin(PAINT[paint]).map((v) => v * k));
      out.part.push(part);
    }
  }
  /** Stretch cloth over rings of points. `paint(band, side)` names its colour. */
  function skin(rings, paint, part, { open = false, inside = false, light = 1 } = {}) {
    for (let k = 0; k + 1 < rings.length; k++) {
      const [p, q] = [rings[k], rings[k + 1]];
      const core = middle([middle(p), middle(q)]);
      for (let i = 0; i < p.length - (open ? 1 : 0); i++) {
        const j = (i + 1) % p.length;
        const away = add(middle([p[i], p[j], q[i], q[j]]), core, -1).map((v) => (inside ? -v : v));
        const name = typeof paint === 'function' ? paint(k, i) : paint;
        if ((i + k) % 2) { facet(p[i], p[j], q[i], away, name, part, light); facet(p[j], q[j], q[i], away, name, part, light); }
        else { facet(p[i], p[j], q[j], away, name, part, light); facet(p[i], q[j], q[i], away, name, part, light); }
      }
    }
  }
  const cap = (ring, away, paint, part) => { const m = middle(ring); ring.forEach((p, i) => facet(m, p, ring[(i + 1) % ring.length], away, paint, part)); };
  /** A level ring around [x, y, z]. `front` pushes the side towards the fire further out. */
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

  // The cloak: over the knees in front, down to the ground all round.
  const cloak = [
    ring([0, 0.05, -0.02], 0.43, 0.3, 10, { front: 0.12, rough: 0.07 }),
    ring([0, 0.26, -0.04], 0.39, 0.28, 10, { front: 0.12, rough: 0.03 }),
    ring([0, 0.5, -0.03], 0.33, 0.26, 10, { front: 0.12, rough: 0.03 }),
    ring([0, 0.6, 0.04], 0.28, 0.22, 10, { front: 0.02, rough: 0.02 }),
    ring([0, 0.82, 0.07], 0.28, 0.2, 10),
    ring([0, 0.97, 0.05], 0.25, 0.18, 10),
    ring([0, 1.06, 0], 0.14, 0.13, 10, { rough: 0.01 }),
  ];
  // A grey shawl round bent shoulders.
  skin([ring([0, 0.72, 0.06], 0.35, 0.265, 11, { rough: 0.05 }), ring([0, 0.86, 0.07], 0.335, 0.25, 11, { rough: 0.02 }), ring([0, 1.0, 0.045], 0.25, 0.2, 11), ring([0, 1.08, 0.01], 0.13, 0.12, 11, { rough: 0.01 })], 'wool', PART.body);
  skin(cloak, (k, i) => (k === 1 && i === 7) || (k === 3 && i === 1) ? 'patch' : (i * 3 + k) % 4 === 0 ? 'fold' : 'cloak', PART.body);
  for (const s of [1, -1]) {
    const boot = [ring([s * 0.13, 0.02, -0.46], 0.065, 0.13, 6, { rough: 0 }), ring([s * 0.13, 0.1, -0.45], 0.06, 0.12, 6, { rough: 0 }), ring([s * 0.13, 0.14, -0.4], 0.05, 0.07, 6, { rough: 0 })];
    skin(boot, 'boot', PART.body);
    cap(boot[2], [0, 1, 0], 'boot', PART.body);
  }
  // The scarf, wound twice, with one end hanging down in front.
  skin([ring([0, 0.99, -0.03], 0.18, 0.165, 9), ring([0, 1.04, -0.04], 0.21, 0.19, 9), ring([0, 1.1, -0.05], 0.185, 0.17, 9), ring([0, 1.12, -0.05], 0.12, 0.11, 9)], 'scarf', PART.body);
  const tail = [[[0.13, 1.03, -0.21], [0.03, 1.03, -0.235]], [[0.15, 0.86, -0.235], [0.045, 0.87, -0.25]], [[0.155, 0.7, -0.245], [0.055, 0.68, -0.26]]];
  for (let k = 0; k < 2; k++) { const [[a, b], [c, d]] = [tail[k], tail[k + 1]]; facet(a, b, c, [0, 0.2, -1], 'scarf', PART.body); facet(b, d, c, [0, 0.2, -1], 'scarf', PART.body, 0.94); }

  // The head: a face in the shadow of its hood, wrapped up to the nose.
  const H = PART.head;
  const oval = (z, rx, top, low, n = 9) => Array.from({ length: n }, (_, i) => {
    const a = ((i + 0.5) / n) * Math.PI * 2;
    const c = Math.cos(a);
    return [Math.sin(a) * rx, 1.265 + c * (c > 0 ? top : low), z];
  });
  const hood = [oval(-0.155, 0.128, 0.165, 0.15), oval(-0.12, 0.155, 0.185, 0.165), oval(-0.01, 0.165, 0.185, 0.17), oval(0.1, 0.135, 0.13, 0.15), oval(0.17, 0.05, 0.03, 0.08)];
  hood.forEach((r) => r.forEach((p) => { p[0] = near(p[0], 0.012); p[1] = near(p[1], 0.012); }));
  hood[0].forEach((p) => { if (p[1] > 1.38) p[2] -= 0.045; }); // its brim comes forward over the brow
  hood[4].forEach((p) => { p[1] -= 0.02; p[2] += 0.03; });
  skin(hood, (k, i) => (i * 2 + k) % 5 === 0 ? 'fold' : 'cloak', H);
  cap(hood[4], [0, 0, 1], 'cloak', H);
  skin([hood[0], oval(-0.06, 0.115, 0.14, 0.13)], 'lining', H, { inside: true });
  // Face: cheeks and brow as a shallow wedge, a strong nose, grey brows, eyes that are only darker facets.
  const F = { brow: [0, 1.345, -0.125], browR: [0.1, 1.33, -0.09], browL: [-0.1, 1.33, -0.09], root: [0, 1.31, -0.132], cheekR: [0.1, 1.23, -0.1], cheekL: [-0.1, 1.23, -0.1], tip: [0, 1.236, -0.198], wingR: [0.032, 1.225, -0.14], wingL: [-0.032, 1.225, -0.14], low: [0, 1.2, -0.135] };
  const front = [0, 0, -1];
  facet(F.brow, F.browR, F.root, front, 'shade', H); facet(F.brow, F.browL, F.root, front, 'shade', H);
  facet(F.root, F.browR, F.cheekR, front, 'skin', H, 0.92); facet(F.root, F.browL, F.cheekL, front, 'skin', H, 0.98);
  facet(F.root, F.cheekR, F.wingR, front, 'skin', H); facet(F.root, F.cheekL, F.wingL, front, 'skin', H, 1.05);
  facet(F.root, F.tip, F.wingR, [1, 0, -0.3], 'skin', H, 1.04); facet(F.root, F.tip, F.wingL, [-1, 0, -0.3], 'skin', H, 1.14);
  facet(F.tip, F.wingR, F.wingL, [0, -1, -0.2], 'shade', H);
  for (const s of [1, -1]) {
    // Eyes narrowed by a smile, under heavy brows that hang down at the outside.
    facet([s * 0.027, 1.281, -0.139], [s * 0.05, 1.294, -0.137], [s * 0.076, 1.279, -0.123], front, 'eye', H);
    const [inner, high, outer, low] = [[s * 0.012, 1.316, -0.15], [s * 0.05, 1.337, -0.142], [s * 0.1, 1.297, -0.112], [s * 0.05, 1.306, -0.15]];
    facet(inner, high, low, front, 'hair', H, 1.06);
    facet(high, outer, low, front, 'hair', H, 0.94);
  }
  // The scarf again, over mouth and chin.
  const wrap = [[0.125, 1.2, -0.05], [0.09, 1.222, -0.128], [0.035, 1.222, -0.17], [-0.035, 1.222, -0.17], [-0.09, 1.222, -0.128], [-0.125, 1.2, -0.05]];
  const chin = [[0.14, 1.09, -0.02], [0.105, 1.08, -0.135], [0.04, 1.075, -0.185], [-0.04, 1.075, -0.185], [-0.105, 1.08, -0.135], [-0.14, 1.09, -0.02]];
  skin([chin, wrap], 'scarf', H, { open: true });
  wrap.slice(0, -1).forEach((p, i) => facet(p, wrap[i + 1], [0, 1.19, -0.09], [0, 1, 0], 'scarf', H, 0.6));
  // A grey braid comes out of the hood and lies on the chest, with an iron ring round it.
  const braid = [[-0.105, 1.2, -0.13], [-0.13, 1.14, -0.175], [-0.135, 1.08, -0.2], [-0.13, 1.02, -0.205], [-0.125, 0.96, -0.205], [-0.125, 0.9, -0.205]];
  braid.forEach(([x, y, z], i) => {
    const r = 0.036 - i * 0.0025;
    const [t, b] = [[x + 0.012 * (i % 2 ? 1 : -1), y + 0.05, z], [x - 0.012 * (i % 2 ? 1 : -1), y - 0.046, z]];
    const mid = [0, 1, 2, 3].map((k) => [x + Math.cos(k * 1.57 + i) * r, y, z + Math.sin(k * 1.57 + i) * r]);
    mid.forEach((p, k) => { const q = mid[(k + 1) % 4]; const away = add(middle([p, q]), [x, y, z], -1); facet(t, p, q, away, 'hair', H, 0.9 + 0.2 * (i % 2)); facet(b, p, q, away, 'hair', H, 0.86); });
  });
  tube([[-0.125, 0.935, -0.205, 0.026], [-0.125, 0.915, -0.205, 0.026]], 6, 'iron', H, false);

  // Arms: a wide sleeve and a mitten. The right hand is on the sword, the left one rests on the knee.
  for (const [s, part, elbow, wrist, tip] of [[1, PART.armR, [0.34, 0.74, -0.08], [0.2, 0.68, -0.32], [0.15, 0.66, -0.43]], [-1, PART.armL, [-0.33, 0.72, -0.06], [-0.17, 0.6, -0.31], [-0.12, 0.585, -0.43]]]) {
    tube([[s * 0.17, 0.97, 0.05, 0.08], [s * 0.27, 0.87, 0.0, 0.095], [...elbow, 0.09], [...wrist, 0.082]], 7, 'cloak', part);
    const way = unit(add(tip, wrist, -1));
    tube([[...add(wrist, way, -0.02), 0.05], [...add(wrist, way, 0.05), 0.056], [...tip, 0.036]], 6, 'mitt', part);
    const thumb = add(wrist, way, 0.05);
    tube([[thumb[0] - s * 0.03, thumb[1] + 0.03, thumb[2], 0.022], [thumb[0] - s * 0.045, thumb[1] + 0.05, thumb[2] - 0.055, 0.014]], 4, 'mitt', part);
  }
  // An old back is bent: the head sits lower and further forward.
  for (let i = 0; i < out.part.length; i++) if (out.part[i] === H) { out.position[i * 3 + 1] -= 0.055; out.position[i * 3 + 2] -= 0.075; }
  return out;
}

/** In degrees: how far the old neck turns, behind which angle it gives up, how fast it turns in a second, and where the fire is. */
const NECK = { most: 65, gives: 110, fast: 130, up: 28, fire: -14 };
const NEAR = 12; // metres: who is nearer is looked at

/** Where the keeper looks: at whoever is near and not behind them, and otherwise into the fire. In degrees; `pitch` counts up. */
export function createGaze() {
  const gaze = {
    yaw: 0, pitch: NECK.fire,
    /** `keeper` is { x, y, z, yaw }, and `player` where the other one stands. */
    step(dt, keeper, player) {
      const [dx, dz] = [player.x - keeper.x, player.z - keeper.z];
      const far = Math.hypot(dx, dz);
      const to = (turnBetween(keeper.yaw, Math.atan2(-dx, -dz)) * 180) / Math.PI;
      const sees = far < NEAR && Math.abs(to) < NECK.gives;
      const yaw = sees ? clamp(to, -NECK.most, NECK.most) : 0;
      const pitch = sees ? Math.min(NECK.up, (Math.atan2(player.y + 1.7 - keeper.y - 1.2, Math.max(1, far)) * 180) / Math.PI) : NECK.fire;
      const turn = (to, now) => clamp((to - now) * (1 - Math.exp(-dt / 0.25)), -NECK.fast * dt, NECK.fast * dt);
      gaze.yaw += turn(yaw, gaze.yaw);
      gaze.pitch += turn(pitch, gaze.pitch);
    },
  };
  return gaze;
}
