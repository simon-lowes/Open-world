// Sizes, light and colours shared by every part of the game.
// Units are metres. x points east, y up, z south, so the opening view looks north along -z.

const rad = Math.PI / 180;

// Late-afternoon sun: to the left of the opening view and a little behind it.
const SUN_LEFT_OF_VIEW = 116 * rad;
const SUN_HEIGHT = 32 * rad;

/** Unit vector pointing from the ground towards the sun. */
export const SUN_DIR = [
  -Math.sin(SUN_LEFT_OF_VIEW) * Math.cos(SUN_HEIGHT),
  Math.sin(SUN_HEIGHT),
  -Math.cos(SUN_LEFT_OF_VIEW) * Math.cos(SUN_HEIGHT),
];

/** Nothing nearer than `near` is drawn, or than `nearClose` beside a wall and in the water. */
export const CAMERA = { fov: 55, near: 0.8, nearClose: 0.25, far: 26000, eye: 1.7 };

/** How far from the player real-time shadows reach before the baked ones take over. */
export const NEAR_SHADOW = { full: 48, gone: 66 };

export const MOVE = {
  walk: 1.7,
  run: 5,
  sprint: 8.5,
  jump: 5.2,
  gravity: 16,
  radius: 0.42,
  height: 1.8,
  maxClimb: 0.92, // steepest rise over run the player can walk up (about 43 degrees)
  wade: 1.15, // deepest water the player can stand in
};

/**
 * Kinds of tree. Sizes are for a tree of size 1. `crown` is the height where the leaves start.
 * The shadow bake and collisions use these numbers, so the shapes in src/plants must match them.
 */
export const TREE_KINDS = [
  { id: 'pine', height: 17, radius: 3.0, crown: 3.4, trunk: 0.32 },
  { id: 'fir', height: 23, radius: 3.6, crown: 1.6, trunk: 0.38 },
  { id: 'oak', height: 12, radius: 5.2, crown: 3.2, trunk: 0.5 },
  { id: 'birch', height: 13, radius: 2.9, crown: 4.2, trunk: 0.2 },
];

/** Kinds of ground, stored for every triangle of the land. */
export const GROUND = { grass: 0, meadow: 1, forest: 2, rock: 3, path: 4, shore: 5, snow: 6, bed: 7 };

/** Colours are sRGB hex. Convert with THREE.Color, or with `lin()` below in code that must not import three. */
export const PALETTE = {
  grassLow: 0x7f9a45,
  grassSun: 0xa7ab4e,
  grassDark: 0x55763a,
  meadow: 0x93a548,
  dryGrass: 0xb9a85c,
  forestFloor: 0x4f6436,
  earth: 0x8a6f4b,
  path: 0xb89b6c,
  dust: 0xdfc493,
  sand: 0xc2ad7c,
  rock: 0x857d74,
  rockDark: 0x5f5a58,
  rockWarm: 0xa08c74,
  scree: 0x9a9288,
  snow: 0xeef2f7,
  pine: 0x35583a,
  pineLight: 0x55773f,
  fir: 0x2b4b3a,
  leaf: 0x6f8f3c,
  leafGold: 0xd09a35,
  leafRust: 0xb8642c,
  trunk: 0x5d4632,
  birchTrunk: 0xcfc6b4,
  waterDeep: 0x1f5a6b,
  waterShallow: 0x5fa39a,
  foam: 0xeaf4f2,
};

/** sRGB hex to linear [r, g, b], for code that has to run without three.js. */
export function lin(hex) {
  const f = (v) => {
    v /= 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return [f((hex >> 16) & 255), f((hex >> 8) & 255), f(hex & 255)];
}
