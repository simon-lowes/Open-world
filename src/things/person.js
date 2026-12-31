// How the people look who have fled into the lake castle (src/castles/people.js). Each is a shape in two parts: the body, which
// stands or sits still, and the head, which turns on the neck. They face -z, and the ground is at 0. Nothing here needs a browser.

import { PEOPLE } from '../castles/people.js';
import { add, unit } from '../plants/shape.js';
import { tailor } from './cloth.js';

export const PART = { body: 0, head: 1 };
const { body: B, head: H } = PART;
const NECK = 0.2; // metres from the eyes down to the neck
const EYE = 0x211a16;

/** The tools for one person: those of the tailor, and some that know how tall this one is. */
function measure({ eyes }, paints, seed, size = 1) {
  const t = tailor({ eye: EYE, ...paints }, seed);
  const high = eyes - NECK * size; // the top of the shoulders
  /** From [right, up, back], seen from between the eyes, to where that is. */
  const at = ([x, y, z]) => [x * size, eyes + y * size, z * size];
  return {
    ...t,
    high,
    at,
    /** A garment that hangs from the shoulders: rows [up, wide, deep, more] from the hem to the top, `up` as a share of the way to the neck. */
    hang: (rows, sides, paint) => t.skin(rows.map(([up, wide, deep, more]) => t.ring([0, up * high, more?.back ?? 0], wide, deep, sides, more)), paint, B),
    /** Level rings around the head: rows [up, wide, deep, more]. */
    crown: (rows, sides, paint, how) => t.skin(rows.map(([up, wide, deep, more]) => t.ring(at([more?.side ?? 0, up, more?.back ?? 0.01]), wide * size, deep * size, sides, { rough: 0.008, ...more })), paint, H, how),
    /**
     * A shell over the head from the face to the back: rows [back, wide, over, under, brow], where `brow` is how much further
     * forward it comes above the eyes. What `paint` has no name for stays open.
     */
    shell(rows, paint, { rough = 0.01, sides = 9 } = {}) {
      const rings = rows.map(([z, wide, over, under, brow = 0]) => Array.from({ length: sides }, (_, i) => {
        const a = ((i + 0.5) / sides) * Math.PI * 2;
        const c = Math.cos(a);
        return at([Math.sin(a) * wide, -0.02 + c * (c > 0 ? over : under), z - brow * Math.max(0, c)]).map((v) => t.near(v, rough));
      }));
      t.skin(rings, paint, H);
      t.cap(rings.at(-1), [0, 0, 1], typeof paint === 'function' ? paint(rows.length - 2, 0) : paint, H);
      return rings;
    },
  };
}

/** A face of a few flat facets, the neck below it, and eyes that are only darker. `wide` cheeks, and `open` eyes. */
function face({ facet, tube, at }, { wide = 1, open = 0.014 } = {}) {
  const points = {
    top: [0, 0.115, -0.09], crown: [0.078, 0.102, -0.062], brow: [0, 0.06, -0.118], ridge: [0.096, 0.044, -0.076], root: [0, 0.02, -0.12], temple: [0.108, 0.03, -0.02],
    cheek: [0.1, -0.052, -0.078], tip: [0, -0.052, -0.168], wing: [0.03, -0.062, -0.12], lip: [0, -0.092, -0.124], mouth: [0.044, -0.088, -0.104], under: [0, -0.104, -0.119],
    chin: [0, -0.152, -0.11], jaw: [0.056, -0.144, -0.078], ear: [0.1, -0.09, -0.012],
  };
  for (const s of [1, -1]) {
    const p = (name) => at([points[name][0] * s * wide, points[name][1], points[name][2]]);
    const flat = (names, paint, light = 1, away = [0, 0, -1]) => facet(...names.map(p), away, paint, H, light);
    flat(['top', 'crown', 'brow'], 'skin'); flat(['crown', 'ridge', 'brow'], 'skin', 0.97);
    flat(['brow', 'ridge', 'root'], 'shade');
    flat(['root', 'ridge', 'cheek'], 'skin', 0.95); flat(['root', 'cheek', 'wing'], 'skin', 1.02);
    flat(['root', 'tip', 'wing'], 'skin', 1.08, [s, 0, -0.3]); flat(['tip', 'wing', 'lip'], 'shade', 1, [0, -1, -0.4]);
    flat(['wing', 'cheek', 'mouth'], 'skin'); flat(['wing', 'mouth', 'lip'], 'skin', 0.96);
    flat(['lip', 'mouth', 'under'], 'shade', 0.8);
    flat(['under', 'mouth', 'chin'], 'skin', 1.03); flat(['mouth', 'jaw', 'chin'], 'skin'); flat(['mouth', 'cheek', 'jaw'], 'skin', 0.97);
    flat(['cheek', 'ear', 'jaw'], 'skin', 0.92, [s, 0, -0.3]); flat(['ridge', 'temple', 'cheek'], 'skin', 0.95, [s, 0, -0.3]); flat(['temple', 'ear', 'cheek'], 'skin', 0.93, [s, 0, -0.3]);
    const near = ([x, y, z]) => at([x * s * wide, y, z]);
    facet(near([0.026, -0.006, -0.123]), near([0.05, open - 0.004, -0.116]), near([0.078, -0.005, -0.1]), [0, 0, -1], 'eye', H);
    const [inner, over, outer, low] = [[0.014, 0.036, -0.13], [0.05, 0.052, -0.118], [0.094, 0.034, -0.092], [0.05, 0.036, -0.122]].map(near);
    facet(inner, over, low, [0, 0, -1], 'hair', H); facet(over, outer, low, [0, 0, -1], 'hair', H, 0.94);
  }
  tube([[...at([0, -0.27, 0.012]), 0.062], [...at([0, -0.1, -0.01]), 0.066]], 7, 'shade', H, false);
}

/** Two legs in boots, from `top` metres up. */
function legs({ tube, ring, skin, cap }, top, { apart = 0.09, thick = 0.066, foot = 1 } = {}) {
  for (const s of [1, -1]) {
    tube([[s * apart, top, 0, thick], [s * apart * 1.05, 0.12, 0.01, thick * 0.82]], 6, 'legs', B, false);
    const boot = [[0.01, 0.062, 0.135, -0.045], [0.1, 0.06, 0.115, -0.03], [0.15, 0.066, 0.07, 0.008], [0.27, 0.074, 0.076, 0.008]].map(([y, rx, rz, z]) => ring([s * apart * 1.05, y * foot, z * foot], rx * foot, rz * foot, 7, { rough: 0 }));
    skin(boot, 'boot', B);
    cap(boot[0], [0, -1, 0], 'boot', B);
    cap(boot[3], [0, 1, 0], 'boot', B);
  }
}

/** An arm on side `s`: a sleeve from the shoulder over the elbow to the wrist, and a hand that ends at `tip`. */
function arm({ tube, high }, s, elbow, wrist, tip, { from = 0.18, thick = 0.066, sleeve = 'coat', hand = 'skin', bare = false } = {}) {
  const side = ([x, y, z]) => [x * s, y, z];
  const [e, w, h] = [elbow, wrist, tip].map(side);
  const top = [s * from, high * 0.945, 0.01];
  if (bare) { // rolled up to the elbow
    tube([[...top, thick], [...add(e, unit(add(e, top, -1)), 0.02), thick * 1.2]], 7, sleeve, B);
    tube([[...e, thick * 0.72], [...w, thick * 0.56]], 6, hand, B);
  } else tube([[...top, thick], [...e, thick * 1.08], [...w, thick * 0.92]], 7, sleeve, B);
  const way = unit(add(h, w, -1));
  tube([[...add(w, way, -0.02), thick * 0.6], [...add(w, way, 0.045), thick * 0.72], [...h, thick * 0.42]], 6, hand, B);
}

/** A knitted hat with a rim that is turned up, and a bobble. It sits on a head of this size whose eyes are at `eyes`. */
function knitted(t) {
  t.crown([[0.058, 0.128, 0.138], [0.112, 0.136, 0.146], [0.115, 0.118, 0.128]], 9, 'rim');
  t.crown([[0.1, 0.12, 0.13], [0.17, 0.112, 0.12, { back: 0.018 }], [0.225, 0.078, 0.084, { back: 0.03 }], [0.246, 0.03, 0.032, { back: 0.038 }]], 9, (k, i) => (i % 2 ? 'hat' : 'knit'));
  const [x, y, z] = t.at([0, 0.27, 0.04]);
  const ball = [[-0.04, 0.02], [-0.012, 0.042], [0.022, 0.038], [0.042, 0.012]].map(([up, r]) => t.ring([x, y + up, z], r, r, 6, { rough: 0.006 }));
  t.skin(ball, 'rim', H);
  t.cap(ball[3], [0, 1, 0], 'rim', H);
}
const KNITTED = { hat: 0xb7832f, knit: 0xa57428, rim: 0x8c4030 };

/** Hair as a shell that leaves the face free. `long` says how far down it hangs. */
const hair = (t, { long = 0.12, full = 1 } = {}) => t.shell(
  [[-0.052, 0.108, 0.127, long * 0.8, 0.062], [-0.03, 0.122 * full, 0.16 * full, long], [0.045, 0.126 * full, 0.158 * full, long * 1.3], [0.105, 0.098 * full, 0.11 * full, long * 1.1], [0.135, 0.04, 0.03, long * 0.5]],
  (k, i) => (k < 2 && i > 2 && i < 6 ? null : 'hair'),
);

// Everybody's colours and clothes. All measures are in metres, for somebody as tall as they are.
const LOOKS = {
  // A helmet with a wide brim over a padded hood, a quilted coat, a ring of keys, and a spear to lean on.
  latch: {
    paints: { skin: 0x96694f, shade: 0x6d4a39, hair: 0x3b2c22, coat: 0x4d5b69, fold: 0x434f5d, hood: 0x7b7160, belt: 0x48362a, legs: 0x4a433b, boot: 0x382d26, iron: 0x837c70, dark: 0x6a645a, wood: 0x6f5439 },
    draw(t) {
      const quilted = (k, i) => (i % 2 ? 'coat' : 'fold');
      legs(t, 0.62);
      t.hang([[0.36, 0.25, 0.205, { rough: 0.03 }], [0.5, 0.228, 0.185], [0.64, 0.205, 0.165], [0.75, 0.178, 0.145], [0.88, 0.205, 0.155], [0.965, 0.2, 0.125], [1.0, 0.1, 0.09]], 12, quilted);
      t.hang([[0.725, 0.196, 0.162, { rough: 0 }], [0.77, 0.194, 0.16, { rough: 0 }]], 12, 'belt');
      t.hang([[0.86, 0.235, 0.175, { rough: 0.03 }], [0.95, 0.218, 0.15], [1.02, 0.11, 0.1]], 10, 'hood');
      for (const [x, y] of [[0.115, 0.86], [0.14, 0.84], [0.165, 0.87]]) t.tube([[x, 1.03, -0.172, 0.006], [x, y, -0.192, 0.011]], 4, 'iron', B);
      arm(t, 1, [0.32, 1.1, -0.05], [0.33, 1.1, -0.26], [0.335, 1.12, -0.345]);
      arm(t, -1, [0.32, 1.09, 0.03], [0.215, 1.0, -0.16], [0.13, 0.985, -0.2]);
      const [x, z] = [0.335, -0.325];
      t.tube([[x, 0.01, z, 0.015], [x, 1.95, z, 0.015]], 5, 'wood', B);
      const [low, tip] = [[x, 1.93, z], [x, 2.27, z]];
      const edge = [[x + 0.036, 2.03, z], [x, 2.03, z - 0.012], [x - 0.036, 2.03, z], [x, 2.03, z + 0.012]];
      edge.forEach((p, i) => { const q = edge[(i + 1) % 4]; const away = [p[0] + q[0] - 2 * x, 0, p[2] + q[2] - 2 * z]; t.facet(low, p, q, away, 'iron', B); t.facet(tip, p, q, away, 'iron', B, 1.06); });
      face(t);
      t.shell([[-0.095, 0.112, 0.13, 0.155], [-0.05, 0.128, 0.15, 0.175], [0.03, 0.136, 0.15, 0.19], [0.1, 0.105, 0.11, 0.18], [0.135, 0.04, 0.03, 0.09]], 'hood');
      t.crown([[0.078, 0.245, 0.26], [0.082, 0.24, 0.255], [0.128, 0.142, 0.155]], 10, 'dark');
      t.crown([[0.076, 0.24, 0.255], [0.11, 0.142, 0.155]], 10, 'dark', { inside: true, light: 0.5 });
      t.crown([[0.126, 0.144, 0.157], [0.178, 0.135, 0.147], [0.226, 0.09, 0.1], [0.246, 0.02, 0.022]], 10, 'iron');
    },
  },

  // The coat is still in the wardrobe, so it has to be a blanket, held shut with one hand. Dark hair in a knot.
  sorrel: {
    paints: { skin: 0x70492f, shade: 0x503321, hair: 0x2a201c, dress: 0x6b3f3a, fold: 0x5d3733, boot: 0x3b2d25, blanket: 0xa6916c, stripe: 0x7c4c39 },
    draw(t) {
      for (const s of [1, -1]) t.tube([[s * 0.09, 0.05, 0.02, 0.05], [s * 0.095, 0.045, -0.2, 0.038]], 6, 'boot', B);
      t.hang([[0.04, 0.265, 0.225, { rough: 0.03 }], [0.22, 0.24, 0.2], [0.5, 0.205, 0.17], [0.62, 0.19, 0.155]], 10, (k, i) => ((i + k) % 3 ? 'dress' : 'fold'));
      t.hang([[0.36, 0.3, 0.24, { rough: 0.06 }], [0.42, 0.296, 0.236], [0.55, 0.288, 0.228], [0.61, 0.284, 0.226], [0.76, 0.272, 0.21, { front: 0.03 }], [0.89, 0.25, 0.18, { front: 0.035 }], [0.97, 0.185, 0.135], [1.01, 0.1, 0.1]], 11, (k, i) => (k < 4 && i === 10 ? 'dress' : k === 1 || k === 3 ? 'stripe' : 'blanket'));
      t.tube([[0.1, 1.09, -0.225, 0.034], [0.035, 1.115, -0.262, 0.038], [-0.03, 1.12, -0.26, 0.024]], 6, 'skin', B);
      face(t, { wide: 0.96 });
      hair(t, { long: 0.13 });
      t.crown([[0.1, 0.03, 0.03, { back: 0.11 }], [0.125, 0.062, 0.058, { back: 0.12 }], [0.175, 0.066, 0.062, { back: 0.125 }], [0.21, 0.03, 0.03, { back: 0.12 }]], 7, 'hair');
      t.cap(t.ring(t.at([0, 0.21, 0.12]), 0.03, 0.03, 7, { rough: 0.004 }), [0, 1, 0], 'hair', H);
    },
  },

  // A child in a coat to grow into, with a scarf, mittens and a hat. Without the hat there is a lot of hair.
  pip: {
    size: 0.9,
    paints: { ...KNITTED, skin: 0x8c5f46, shade: 0x664333, hair: 0x5a3a22, coat: 0x5d6b66, fold: 0x525f5b, scarf: 0x964735, legs: 0x5a4a3f, boot: 0x3f3129 },
    draw(t, { hat = true }) {
      legs(t, 0.4, { apart: 0.068, thick: 0.05, foot: 0.72 });
      t.hang([[0.4, 0.185, 0.165, { rough: 0.02 }], [0.56, 0.176, 0.152], [0.74, 0.156, 0.13], [0.88, 0.15, 0.118], [0.965, 0.135, 0.095], [1.0, 0.07, 0.07]], 9, (k, i) => ((i + k) % 3 ? 'coat' : 'fold'));
      for (const s of [1, -1]) arm(t, s, [0.205, 0.61, 0.0], [0.232, 0.47, -0.075], [0.226, 0.395, -0.125], { from: 0.115, thick: 0.05, hand: 'hat' });
      t.hang([[0.94, 0.105, 0.1], [1.0, 0.128, 0.122], [1.08, 0.112, 0.108], [1.1, 0.07, 0.068]], 8, 'scarf');
      const tail = [[[0.02, 0.83, -0.135], [0.085, 0.83, -0.12]], [[0.03, 0.7, -0.16], [0.1, 0.7, -0.145]], [[0.035, 0.58, -0.172], [0.108, 0.59, -0.158]]];
      for (let k = 0; k < 2; k++) { const [[a, b], [c, d]] = [tail[k], tail[k + 1]]; t.facet(a, b, c, [0, 0.2, -1], 'scarf', B); t.facet(b, d, c, [0, 0.2, -1], 'scarf', B, 0.93); }
      face(t, { wide: 1.02, open: 0.022 });
      hair(t, { long: 0.1, full: hat ? 0.93 : 1.08 });
      if (hat) knitted(t);
      else { // it goes everywhere
        for (const [x, y, z, dx, dy, dz] of [[0, 0.15, -0.06, 0.02, 0.07, -0.05], [0.07, 0.14, -0.04, 0.05, 0.06, -0.04], [-0.07, 0.13, -0.05, -0.06, 0.05, -0.03], [0.03, 0.165, 0.02, 0.0, 0.085, 0.02], [-0.05, 0.16, 0.03, -0.05, 0.07, 0.03], [0.1, 0.08, 0.02, 0.08, 0.03, 0.02], [-0.11, 0.06, 0.02, -0.07, 0.05, 0.03], [0.04, 0.12, 0.1, 0.03, 0.06, 0.07], [-0.03, 0.05, 0.13, -0.02, 0.04, 0.08]]) {
          const [root, tip] = [t.at([x, y, z]), t.at([x + dx, y + dy, z + dz])];
          t.tube([[...add(root, add(tip, root, -1), -0.35), 0.04], [...root, 0.034], [...tip, 0.004]], 4, 'hair', H, false);
        }
      }
    },
  },

  // The cook: broad, with sleeves rolled up, an apron, a cloth round the hair, and the only spoon.
  marrow: {
    paints: { skin: 0xa3745a, shade: 0x7a5341, hair: 0x6e6257, dress: 0x5d4b58, fold: 0x52414d, apron: 0xb9ad91, crease: 0xaa9e83, cloth: 0xa8743a, boot: 0x3b2d25, wood: 0x7b5b3c },
    draw(t) {
      for (const s of [1, -1]) t.tube([[s * 0.1, 0.05, 0.0, 0.052], [s * 0.105, 0.045, -0.24, 0.042]], 6, 'boot', B);
      const front = (i) => i === 9 || i === 0 || i === 8;
      t.hang([[0.04, 0.3, 0.255, { rough: 0.03 }], [0.14, 0.295, 0.25], [0.34, 0.285, 0.245, { front: 0.01 }], [0.54, 0.275, 0.235, { front: 0.03 }], [0.68, 0.262, 0.215, { front: 0.05 }], [0.82, 0.25, 0.19, { front: 0.04 }], [0.93, 0.225, 0.15, { front: 0.01 }], [0.985, 0.13, 0.11], [1.02, 0.088, 0.09]], 10, (k, i) => (front(i) && k > 0 && k < 5 ? (i === 9 ? 'apron' : 'crease') : (i + k) % 3 ? 'dress' : 'fold'));
      t.hang([[0.655, 0.283, 0.252, { rough: 0, front: 0.03 }], [0.69, 0.279, 0.246, { rough: 0, front: 0.032 }]], 10, 'crease');
      arm(t, 1, [0.36, 1.02, -0.05], [0.3, 1.09, -0.27], [0.285, 1.13, -0.34], { from: 0.2, thick: 0.078, sleeve: 'dress', bare: true });
      arm(t, -1, [0.38, 0.98, 0.04], [0.285, 0.875, -0.14], [0.22, 0.865, -0.2], { from: 0.2, thick: 0.078, sleeve: 'dress', bare: true });
      t.tube([[0.27, 0.8, -0.31, 0.014], [0.3, 1.46, -0.355, 0.012]], 5, 'wood', B);
      t.tube([[0.302, 1.44, -0.35, 0.02], [0.305, 1.49, -0.372, 0.052], [0.306, 1.54, -0.38, 0.046], [0.306, 1.565, -0.382, 0.016]], 6, 'wood', B);
      face(t, { wide: 1.12 });
      t.shell([[-0.058, 0.121, 0.118, 0.09, 0.066], [-0.035, 0.136, 0.165, 0.11, 0.03], [0.045, 0.14, 0.166, 0.15], [0.11, 0.108, 0.115, 0.14], [0.145, 0.045, 0.03, 0.06]], (k, i) => (k < 2 && i > 2 && i < 6 ? null : 'cloth'));
      for (const s of [1, -1]) { const [knot, a, b] = [[0, -0.05, 0.15], [s * 0.075, -0.14, 0.17], [s * 0.02, -0.17, 0.165]].map(t.at); t.facet(knot, a, b, [0, 0, 1], 'cloth', H, 0.95); }
    },
  },

  // Long and thin, in a cape against the wet, with a wide hat and a rod.
  reed: {
    paints: { skin: 0x5c3b2b, shade: 0x422a1f, hair: 0x8d877d, cape: 0x80713f, fold: 0x736537, scarf: 0x566873, legs: 0x45494b, boot: 0x3a3029, hat: 0x6a5d3d, under: 0x3d3626, wood: 0x8b6c46, line: 0xb8b2a2, float: 0x9c4433 },
    draw(t) {
      legs(t, 0.8, { apart: 0.085, thick: 0.062, foot: 1.08 });
      t.hang([[0.44, 0.3, 0.24, { rough: 0.05 }], [0.6, 0.278, 0.228], [0.77, 0.25, 0.2], [0.9, 0.222, 0.16], [0.97, 0.16, 0.122], [1.01, 0.1, 0.1]], 10, (k, i) => ((i * 2 + k) % 5 < 2 ? 'fold' : 'cape'));
      t.tube([[0.2, 1.06, -0.14, 0.055], [0.262, 1.04, -0.285, 0.05]], 7, 'fold', B);
      t.tube([[0.255, 1.04, -0.27, 0.036], [0.27, 1.045, -0.32, 0.042], [0.278, 1.05, -0.365, 0.026]], 6, 'skin', B);
      t.tube([[0.29, 0.02, -0.35, 0.014], [0.272, 1.05, -0.34, 0.013], [0.25, 2.1, -0.34, 0.009], [0.24, 2.55, -0.4, 0.006], [0.235, 2.8, -0.52, 0.004]], 5, 'wood', B);
      t.tube([[0.235, 2.79, -0.515, 0.0025], [0.235, 1.46, -0.515, 0.0025]], 3, 'line', B, false);
      t.tube([[0.235, 1.48, -0.515, 0.006], [0.235, 1.44, -0.515, 0.02], [0.235, 1.38, -0.515, 0.004]], 5, 'float', B);
      t.hang([[0.955, 0.13, 0.125], [1.0, 0.15, 0.14], [1.055, 0.125, 0.12], [1.07, 0.075, 0.075]], 9, 'scarf');
      face(t, { wide: 0.94, open: 0.01 });
      hair(t, { long: 0.1 });
      t.crown([[0.055, 0.285, 0.285, { back: 0.035, rough: 0.02 }], [0.06, 0.28, 0.28, { back: 0.035, rough: 0.02 }], [0.118, 0.132, 0.145]], 10, 'hat');
      t.crown([[0.052, 0.28, 0.28, { back: 0.035, rough: 0.02 }], [0.1, 0.13, 0.142]], 10, 'under', { inside: true });
      t.crown([[0.115, 0.134, 0.147], [0.185, 0.115, 0.125], [0.222, 0.075, 0.08], [0.23, 0.02, 0.02]], 9, 'hat');
    },
  },

  // Very old, on the bench in the garden, in a nightcap and a quilt, with a letter.
  eider: {
    paints: { skin: 0x9c7663, shade: 0x745546, hair: 0xb3aea4, gown: 0xaaa28c, shawl: 0x71656b, cap: 0xb9b19c, seam: 0xa79f8a, one: 0x7b5647, two: 0x8a7b59, three: 0x5a6b70, four: 0x8f8566, slip: 0x5c4038, paper: 0xd0c8b2 },
    draw(t) {
      const quilt = [[0.07, -0.36, 0.27, 0.125, 0.04], [0.32, -0.37, 0.285, 0.135, 0.02], [0.53, -0.31, 0.3, 0.2, 0.02], [0.645, -0.2, 0.3, 0.26, 0.02], [0.72, -0.05, 0.265, 0.19, 0.02], [0.84, 0.015, 0.235, 0.165, 0.02]];
      t.skin(quilt.map(([y, z, wide, deep, rough]) => t.ring([0, y, z], wide, deep, 10, { rough })), (k, i) => ['one', 'two', 'three', 'four'][(i + 2 * k + (i >> 2)) % 4], B);
      for (const s of [1, -1]) t.tube([[s * 0.1, 0.045, -0.36, 0.045], [s * 0.105, 0.04, -0.53, 0.036]], 6, 'slip', B);
      t.skin([[0.74, 0.02, 0.29, 0.21, 0.04], [0.85, 0.025, 0.272, 0.2, 0.02], [0.945, 0.015, 0.215, 0.155, 0.02], [1.01, -0.005, 0.11, 0.105, 0.01]].map(([y, z, wide, deep, rough]) => t.ring([0, y, z], wide, deep, 10, { rough })), 'shawl', B);
      arm(t, 1, [0.27, 0.78, -0.09], [0.15, 0.76, -0.3], [0.09, 0.785, -0.36], { from: 0.16, sleeve: 'gown' });
      arm(t, -1, [0.27, 0.78, -0.09], [0.15, 0.76, -0.3], [0.09, 0.785, -0.36], { from: 0.16, sleeve: 'gown' });
      const [a, b, c, d] = [[-0.095, 0.755, -0.352], [0.095, 0.755, -0.352], [0.1, 0.985, -0.44], [-0.1, 0.985, -0.44]];
      t.facet(a, b, c, [0, 1, 0.4], 'paper', B); t.facet(a, c, d, [0, 1, 0.4], 'paper', B, 0.97);
      face(t, { wide: 0.95, open: 0.008 });
      hair(t, { long: 0.13, full: 0.97 });
      t.crown([[0.062, 0.128, 0.138], [0.1, 0.134, 0.144], [0.104, 0.12, 0.13]], 9, 'seam');
      t.crown([[0.09, 0.124, 0.134], [0.16, 0.112, 0.12, { back: 0.02 }], [0.205, 0.075, 0.08, { back: 0.05, side: -0.03 }]], 9, 'cap');
      t.tube([[...t.at([-0.03, 0.185, 0.05]), 0.078], [...t.at([-0.1, 0.2, 0.08]), 0.052], [...t.at([-0.165, 0.13, 0.09]), 0.034], [...t.at([-0.18, 0.03, 0.09]), 0.018]], 7, 'cap', H);
      t.tube([[...t.at([-0.18, 0.04, 0.09]), 0.014], [...t.at([-0.182, 0.005, 0.09]), 0.03], [...t.at([-0.183, -0.03, 0.09]), 0.012]], 6, 'seam', H);
    },
  },

  // Keeps count of rooms and blankets in the palace, with a woollen cap and a small slate.
  fen: {
    paints: { skin: 0x8d6249, shade: 0x674634, hair: 0x4b423b, coat: 0x3f5668, fold: 0x354959, shirt: 0x7c543e, belt: 0x433227, legs: 0x46423d, boot: 0x352b24, cap: 0x4d4339, slate: 0x565c61 },
    draw(t) {
      legs(t, 0.58);
      t.hang([[0.35, 0.23, 0.19, { rough: 0.025 }], [0.52, 0.21, 0.175], [0.72, 0.19, 0.155], [0.88, 0.2, 0.15], [0.97, 0.18, 0.12], [1.0, 0.095, 0.09]], 10, (k, i) => ((i + k) % 2 ? 'coat' : 'fold'));
      t.hang([[0.71, 0.198, 0.164, { rough: 0 }], [0.755, 0.196, 0.162, { rough: 0 }]], 10, 'belt');
      arm(t, 1, [0.27, 1.0, -0.04], [0.19, 0.94, -0.22], [0.11, 0.95, -0.27], { sleeve: 'shirt' });
      arm(t, -1, [0.27, 1.0, 0.02], [0.19, 0.9, -0.18], [0.11, 0.91, -0.24], { sleeve: 'shirt' });
      const [a, b, c, d] = [[-0.105, 0.9, -0.255], [0.105, 0.9, -0.255], [0.11, 1.1, -0.33], [-0.11, 1.1, -0.33]];
      t.facet(a, b, c, [0, 1, 0.35], 'slate', B); t.facet(a, c, d, [0, 1, 0.35], 'slate', B, 0.94);
      face(t, { wide: 0.98 });
      hair(t, { long: 0.09 });
      t.crown([[0.065, 0.128, 0.138], [0.115, 0.145, 0.155, { back: 0.015 }], [0.155, 0.115, 0.125, { back: 0.025 }], [0.175, 0.03, 0.032, { back: 0.03 }]], 9, 'cap');
      t.cap(t.ring(t.at([0, 0.175, 0.03]), 0.03, 0.032, 9, { rough: 0.004 }), [0, 1, 0], 'cap', H);
    },
  },

  // Minds the hall fire while the others sleep, in a mossy coat and a warm shawl with arms folded.
  bracken: {
    paints: { skin: 0x7d523b, shade: 0x5b3b2a, hair: 0x342821, coat: 0x4e5f48, fold: 0x42513d, shawl: 0xa47a39, legs: 0x4d433a, boot: 0x372c24, band: 0x854334 },
    draw(t) {
      legs(t, 0.52);
      t.hang([[0.32, 0.245, 0.2, { rough: 0.03 }], [0.5, 0.225, 0.185], [0.68, 0.205, 0.168], [0.85, 0.21, 0.16], [0.96, 0.185, 0.13], [1.0, 0.095, 0.09]], 10, (k, i) => ((i + k) % 3 ? 'coat' : 'fold'));
      t.hang([[0.8, 0.235, 0.185, { rough: 0.02 }], [0.92, 0.22, 0.165], [1.02, 0.125, 0.115], [1.05, 0.085, 0.085]], 9, 'shawl');
      arm(t, 1, [0.27, 0.95, -0.03], [0.11, 0.92, -0.215], [-0.06, 0.93, -0.225]);
      arm(t, -1, [0.27, 0.94, -0.02], [0.11, 0.885, -0.195], [-0.05, 0.895, -0.205]);
      face(t, { wide: 1.03 });
      hair(t, { long: 0.12 });
      t.crown([[0.055, 0.126, 0.138], [0.092, 0.13, 0.142]], 9, 'band');
    },
  },
};

/** The shape of one of PEOPLE: { position, normal, color, part }. Pip can be had without the `hat`. */
export function personShape(id, options = {}) {
  const person = PEOPLE.find((p) => p.id === id);
  const { paints, size, draw } = LOOKS[id];
  const tools = measure(person, paints, 500 + PEOPLE.indexOf(person), size);
  draw(tools, options);
  return tools.out;
}

/** Pip's hat by itself. It fits a head whose eyes are at 0. */
export function hatShape() {
  const tools = measure({ eyes: 0 }, KNITTED, 77, LOOKS.pip.size);
  knitted(tools);
  return tools.out;
}

/** Where the head of one of PEOPLE turns, in metres. */
export const neckOf = ({ id, eyes }) => [0, eyes - 0.23 * (LOOKS[id].size ?? 1), 0.02];
