// The people who have fled into the lake castle: where each of them is in its yard while the light is out, and where once it
// burns again. How they look is in src/things/person.js, and what they say in src/quest/words.js. Runs in Node.

/**
 * `dark` and `lit` are their places before and after the light: they stand, or sit on something, `at` a spot, and face the
 * one at `to`. Both are [right, front], as for inCastle() in src/layout.js, with optional `up` metres above the site ground
 * when standing indoors. `eyes` is how many metres up they have their eyes.
 */
export const PEOPLE = [
  { id: 'latch', eyes: 1.6, dark: { at: [2.15, 33], to: [1, 39] }, lit: { at: [4.4, 43], to: [1.4, 54] } }, // keeps the gate
  { id: 'sorrel', eyes: 1.55, dark: { at: [-1.15, 35.15], to: [2.2, 31] }, lit: { at: [15, 31.6], to: [10, 26] } }, // has lent it a wardrobe
  { id: 'pip', eyes: 1.02, dark: { at: [-2.6, 24.2], to: [0.4, 28] }, lit: { at: [-1.75, 32.15], to: [0.6, 36] } }, // a child
  { id: 'marrow', eyes: 1.52, dark: { at: [11.5, 22.3], to: [6, 26] }, lit: { at: [11.5, 22.3], to: [6, 26] } }, // cooks
  { id: 'reed', eyes: 1.62, dark: { at: [30.3, 12.2], to: [24, 15] }, lit: { at: [30.3, 12.2], to: [24, 15] } }, // fishes
  { id: 'eider', eyes: 1.2, sits: true, dark: { at: [9.2, -22.6], to: [13, -19.4] }, lit: { at: [9.2, -22.6], to: [13, -19.4] } }, // is old
  { id: 'fen', eyes: 1.58, dark: { at: [-7.2, -5.5], to: [-7.2, -1.5], up: 0.24 }, lit: { at: [-8.5, -17], to: [-11.5, -18.5], up: 0.24 } }, // keeps count in the palace
  { id: 'bracken', eyes: 1.54, dark: { at: [21.61, -2.47], to: [19.77, -0.03], up: 0.24 }, lit: { at: [21.76, -7.49], to: [21.48, -11.48], up: 0.24 } }, // minds the hall fire
];

/** Where the small one of the stone folk has gone to sleep, once the light burns: just inside the gate. */
export const SLEEPER = { at: [-1.95, 33.5], to: [1, 36] };
