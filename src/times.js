// The four times of day. The sun stands still in each of them: it only gets later when the player rests at a fire.
//
// Everything that gives light is listed here, once for each time. src/daylight.js hands it to the world. Colours are
// linear red, green and blue, and may be brighter than 1.

import { SUN_DIR } from './config.js';
import { lerp } from './world/noise.js';

/** Unit vector towards something in the sky: its compass bearing (0 is north, 90 east) and its height, both in degrees. */
function towards(bearing, height) {
  const [b, h] = [bearing, height].map((v) => (v * Math.PI) / 180);
  return [Math.sin(b) * Math.cos(h), Math.sin(h), -Math.cos(b) * Math.cos(h)];
}

/** The game opens in the late afternoon. */
export const START = 'afternoon';

/**
 * asleep  birds and butterflies are
 * from    where the light comes from: the sun, and at night the moon
 * sun     that light. Land, walls, plants and everybody get it
 * sky     the light of the open sky, from above and thrown back from below
 * mist    what mist adds to the colour of the haze: it is whiter, and has something of the colour of the hour
 * rain    the colour of the sky when it rains. All the rest is worked out from it, in covered()
 * shown   what the shaders have to know, by the names they use for it:
 *   uAirSky uAirSun     the haze, away from the light and towards it
 *   uCloudShade         how dark the shadows of clouds are
 *   uSkyHigh uSkyLow    the sky overhead, and further down
 *   uSkyBand            the band of colour along the horizon
 *   uSkyGlow uSkyCore   what the sky adds around the light, far out and close to it
 *   uStreaks            the high streaks of ice cloud
 *   uHalo uDisc uDiscSize   the sun or the moon itself. The size is the cosine of where it ends and where it is full
 *   uCloudLow uCloudHigh uCloudSun   clouds: their undersides, what faces the open sky, and what the light adds
 *   uSunlight uSkylight the light on water. The same as `sun` and `sky`
 *   uShaded             land that the water mirrors: the share of its light that is left in the shade
 *   uWhiteSun           added to the mirrored glow around the light, which would turn brown on blue water
 *   uSpark uSparkPath   sparks on the ripples, away from the path of glitter and on it
 *   uStars              how much of the stars can be seen
 *   uDark               how much light of their own fires and windows give
 *   uPale               how much of their colour things lose where it is dark
 */
export const TIMES = {
  morning: {
    asleep: false,
    from: [-SUN_DIR[0], SUN_DIR[1], SUN_DIR[2]],
    sun: { color: [1, 0.9, 0.74], strength: 4 },
    sky: { above: [0.6, 0.77, 1], below: [0.4, 0.38, 0.29], strength: 1.65 },
    mist: [0.25, 0.16, 0.06],
    rain: [0.4, 0.45, 0.5],
    shown: {
      uAirSky: [0.58, 0.73, 0.9], uAirSun: [1.3, 1.08, 0.78], uCloudShade: 0.5,
      uSkyHigh: [0.05, 0.19, 0.55], uSkyLow: [0.12, 0.38, 0.86], uSkyBand: [1.5, 0.92, 0.22], uSkyGlow: [0.4, 0.46, 0.3], uSkyCore: [2.8, 1.6, 0.6],
      uStreaks: [1.1, 0.95, 0.72], uHalo: [3, 1.9, 0.9], uDisc: [18, 15.5, 11.5], uDiscSize: [0.99984, 0.99991],
      uCloudLow: [0.17, 0.23, 0.38], uCloudHigh: [0.42, 0.52, 0.8], uCloudSun: [3.2, 2.3, 1.35],
      uSunlight: [1.3, 1.17, 0.96], uSkylight: [0.25, 0.32, 0.41], uShaded: [0.32, 0.38, 0.46], uWhiteSun: [0, 1, 1.5],
      uSpark: [2.3, 1.9, 1.3], uSparkPath: [6, 5.4, 4.4], uStars: 0, uDark: 0, uPale: 0,
    },
  },
  afternoon: {
    asleep: false,
    from: SUN_DIR,
    sun: { color: [1, 0.83, 0.61], strength: 4.3 },
    sky: { above: [0.58, 0.74, 1], below: [0.42, 0.36, 0.26], strength: 1.6 },
    mist: [0.25, 0.17, 0.08],
    rain: [0.36, 0.41, 0.47],
    shown: {
      uAirSky: [0.5, 0.66, 0.87], uAirSun: [1.35, 0.98, 0.62], uCloudShade: 0.55,
      uSkyHigh: [0.035, 0.14, 0.48], uSkyLow: [0.08, 0.31, 0.82], uSkyBand: [1.9, 0.85, 0], uSkyGlow: [0.4, 0.5, 0.26], uSkyCore: [3.2, 1.2, 0.1],
      uStreaks: [1.1, 0.85, 0.5], uHalo: [3, 1.4, 0.3], uDisc: [18, 14, 9], uDiscSize: [0.99984, 0.99991],
      uCloudLow: [0.13, 0.18, 0.35], uCloudHigh: [0.36, 0.45, 0.76], uCloudSun: [3.6, 2.1, 0.8],
      uSunlight: [1.4, 1.16, 0.85], uSkylight: [0.23, 0.3, 0.4], uShaded: [0.3, 0.36, 0.45], uWhiteSun: [0, 1.5, 2.2],
      uSpark: [2.4, 1.7, 0.9], uSparkPath: [6, 5.2, 3.8], uStars: 0, uDark: 0, uPale: 0,
    },
  },
  // Most of the castles and places still have the sun, the lake and half of the valley do not. Any lower, and there would be
  // spots in the shade of mountains that the real-time shadow close to the player knows nothing of (aimSunShadow in src/air.js).
  evening: {
    asleep: false,
    from: towards(304, 15),
    sun: { color: [1, 0.46, 0.16], strength: 4.2 },
    sky: { above: [0.62, 0.62, 1], below: [0.46, 0.31, 0.3], strength: 1.25 },
    mist: [0.1, 0.07, 0.08],
    rain: [0.2, 0.19, 0.25],
    shown: {
      uAirSky: [0.36, 0.33, 0.52], uAirSun: [1.7, 0.68, 0.24], uCloudShade: 0.4,
      uSkyHigh: [0.03, 0.06, 0.27], uSkyLow: [0.13, 0.18, 0.52], uSkyBand: [1.3, 0.42, 0.12], uSkyGlow: [0.75, 0.32, 0.14], uSkyCore: [2.6, 0.8, 0.05],
      uStreaks: [1.3, 0.5, 0.3], uHalo: [3, 1, 0.15], uDisc: [16, 7.5, 2.4], uDiscSize: [0.99975, 0.99984],
      uCloudLow: [0.13, 0.12, 0.27], uCloudHigh: [0.24, 0.23, 0.46], uCloudSun: [3, 1.05, 0.42],
      uSunlight: [1.364, 0.627, 0.218], uSkylight: [0.194, 0.194, 0.312], uShaded: [0.52, 0.68, 0.9], uWhiteSun: [0, 0.3, 0.4],
      uSpark: [1.8, 0.75, 0.28], uSparkPath: [3.4, 1.4, 0.4], uStars: 0.12, uDark: 0.6, uPale: 0,
    },
  },
  // The moon stands where the sun is in the afternoon: it lights what one sees from the ledge.
  night: {
    asleep: true,
    from: SUN_DIR,
    sun: { color: [0.55, 0.72, 1], strength: 1.6 },
    sky: { above: [0.25, 0.37, 0.74], below: [0.14, 0.18, 0.28], strength: 0.62 },
    mist: [0.03, 0.04, 0.045],
    rain: [0.026, 0.038, 0.066],
    shown: {
      uAirSky: [0.028, 0.05, 0.105], uAirSun: [0.09, 0.135, 0.22], uCloudShade: 0.45,
      uSkyHigh: [0.0032, 0.0075, 0.028], uSkyLow: [0.011, 0.029, 0.086], uSkyBand: [0.012, 0.022, 0.03], uSkyGlow: [0.03, 0.05, 0.09], uSkyCore: [0.16, 0.2, 0.26],
      uStreaks: [0.018, 0.025, 0.038], uHalo: [0.4, 0.46, 0.55], uDisc: [2.6, 2.7, 2.6], uDiscSize: [0.99958, 0.99963],
      uCloudLow: [0.012, 0.019, 0.044], uCloudHigh: [0.03, 0.046, 0.095], uCloudSun: [0.24, 0.32, 0.45],
      uSunlight: [0.286, 0.374, 0.519], uSkylight: [0.039, 0.057, 0.115], uShaded: [0.26, 0.29, 0.36], uWhiteSun: [0, 0, 0],
      uSpark: [0.3, 0.38, 0.5], uSparkPath: [1.1, 1.3, 1.6], uStars: 1, uDark: 1, uPale: 0.85,
    },
  },
};

const brightness = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

/**
 * One of these times under rain clouds: { sky, shown }, with the same names, of which some more are only of use here:
 *   uCover     how far the shadow of the clouds has spread: over the whole valley. The sun itself stays as it is
 *   uAirHaze   the haze, as in src/air.js: one does not see as far
 *   uMistMore  what the mist adds to its colour. In clear weather that is `mist`
 */
export function covered({ rain: grey, sky, shown }) {
  const share = (k) => grey.map((v) => v * k);
  const level = brightness(sky.above) / brightness(grey); // as much light as a clear sky gives, but without its blue
  const above = share(level);
  const none = [0, 0, 0];
  const more = 1 + 2.2 * shown.uPale; // the moon shines through the clouds, or nobody would find the way at night
  return {
    sky: { above, below: share(0.45 * level), strength: sky.strength * more },
    shown: {
      uCover: 0.6, uCloudShade: 0.9, uAirHaze: [0.00042, 0.00044, 0.00047],
      uAirSky: grey, uAirSun: share(1.1), uMistMore: share(0.12),
      uSkyHigh: share(0.62), uSkyLow: share(0.85), uSkyBand: none, uSkyGlow: none, uSkyCore: none, uStreaks: none, uHalo: none,
      uCloudLow: share(0.62), uCloudHigh: share(0.9), uCloudSun: share(0.15),
      uSkylight: above.map((v) => (0.785 * v * sky.strength * more) / Math.PI), uShaded: shown.uShaded.map((v, i) => (v * above[i] * more) / sky.above[i]),
      uWhiteSun: none, uSpark: none, uSparkPath: none, uStars: 0, uDark: lerp(shown.uDark, 1, 0.35),
    },
  };
}
