// The step of rock that the waterfall drops from: a low cliff across the valley floor, bent into a bay where the water
// comes down. The land behind it is raised. It falls back to its old height far behind the step, and at both of its ends.
// To the left of the water the rock gives way to a slope that people can walk up.

import { clamp, lerp, noise, smooth } from './noise.js';

const BEHIND = 330; // metres over which the raised land falls back to its old height
const NORTH = 82; // where the step ends, to the left and to the right of the water
const SOUTH = 110;
const SCREE = 7; // metres that broken stone reaches from the foot of the rock
const LIP = 0.01; // the stream's bed ends this far before the edge
const SLOPE = 30; // here, to the left of the water, the rock begins to give way to the slope

/** Takes the waterfall's entry in FINDS. The middle of that site is where the water leaves the rock. */
export function createStep({ x, z, gate, drop, lip }) {
  const [sin, cos] = gate.map((v) => v / Math.hypot(...gate));
  const rightOf = (px, pz) => (px - x) * cos - (pz - z) * sin;
  const frontOf = (px, pz) => (px - x) * sin + (pz - z) * cos;

  // All of these depend on how far to the right of the water a place lies.
  /** Is it sheer rock here (0), or the slope that people can walk up (1)? */
  const slope = (right) => smooth(SLOPE, SLOPE + 14, -right);
  /** How far the edge of the rock stands in front of the spot where the water leaves it, through a notch. */
  const edge = (right) => {
    const aside = Math.abs(right);
    const notch = 0.7 * smooth(lip, lip + 0.5, aside);
    const bays = 6 * smooth(14, 40, aside) * noise(right / 19, 2.5);
    const corners = 1.1 * smooth(4.5, 10, aside) * noise(right / 3.1, 11.5) * (1 - slope(right));
    const bay = right < 0 ? 5 * smooth(4, 15, aside) : 7.3 * smooth(4, 26, aside); // turned to the sun on both sides
    return notch + bay + bays + corners - 0.0022 * Math.max(0, aside - 34) ** 2;
  };
  /** How much ground the rock face takes up, seen from above. Behind the water it is nearly upright. */
  const face = (right) => lerp(1.1 + smooth(5, 16, Math.abs(right)) * (1.7 + 1.3 * noise(right / 5.3, 8.5)), 20, slope(right));
  /** The face bends once on its way down: how far out, and how high that is, both from 0 to 1. */
  const bend = (right) => [0.35 * noise(right / 3.7, 21.5), 0.02 + 0.4 * noise(right / 4.3, 33.5)].map((v) => 0.5 + v * (1 - slope(right)));
  /** How tall the step is, from 0 to 1. */
  const tall = (right) => (1 - (right < 0 ? smooth(18, NORTH, -right) : smooth(22, SOUTH, right))) * (1 + 0.11 * smooth(5, 14, Math.abs(right)) * noise(right / 5.7, 44.5));
  /** How high broken stone lies against its foot, in metres. */
  const scree = (right) => Math.max(0, 1.1 + 1.5 * noise(right / 7.3, 51.5)) * smooth(9, 17, Math.abs(right)) * Math.min(1, 2 * tall(right)) * (1 - slope(right));

  /** How far a place lies behind the edge of the rock. Negative on the rock face and in front of it. */
  const behind = (px, pz) => edge(rightOf(px, pz)) - frontOf(px, pz);

  return {
    behind,

    /** How much higher the land is here than it would be without the step. */
    raised(px, pz) {
      const right = rightOf(px, pz);
      const most = drop * tall(right);
      const back = edge(right) - frontOf(px, pz);
      const wide = face(right);
      if (most <= 0 || back >= BEHIND) return 0;
      if (back >= 0) return most * (1 - smooth(0, BEHIND, back));
      const low = scree(right);
      if (back <= -wide) return low * smooth(SCREE, 0, -back - wide);
      const out = -back / wide;
      const [at, height] = bend(right);
      return low + (most - low) * (out < at ? lerp(1, height, out / at) : lerp(height, 0, (out - at) / (1 - at)));
    },

    /** Is this place above the rock's edge, below its foot, or on the rock face in between? */
    level(px, pz) {
      const back = behind(px, pz);
      return back >= LIP ? 'above' : back <= -face(rightOf(px, pz)) ? 'below' : 'between';
    },

    /** Metres to the rock face, or Infinity where there is none. */
    near(px, pz) {
      const right = rightOf(px, pz);
      if (tall(right) < 0.02 || slope(right) > 0.5) return Infinity;
      const back = behind(px, pz);
      return Math.max(0, back, -back - face(right));
    },

    /** Rows of corners for the land, along the edge of the rock, its bend, its foot, and a little beside them. */
    corners() {
      const list = [];
      const asides = [0, 0.5 * lip, lip, lip + 0.5, lip + 2];
      while (asides.at(-1) < SOUTH) asides.push(asides.at(-1) + clamp(0.06 * asides.at(-1), 1.7, 3.4));
      for (const right of [...asides, ...asides.slice(1).map((v) => -v)]) {
        if (tall(right) < 0.02) continue;
        const [front, wide] = [edge(right), face(right)];
        const put = (out, apart) => list.push([x + right * cos + (front + out) * sin, z - right * sin + (front + out) * cos, apart]);
        put(-LIP - 0.02, 0.3);
        put(wide * bend(right)[0], 0.3);
        put(wide + 0.02, 0.3);
        put(wide + 2.4, 1.5);
        put(-3, 1.5);
      }
      return list;
    },
  };
}
