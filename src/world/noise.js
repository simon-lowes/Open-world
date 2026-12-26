// Small maths helpers: seeded random numbers, smooth noise, and easing.

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;

/** 0 below a, 1 above b, smooth in between. */
export function smooth(a, b, v) {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Like Math.max, but rounds the corner where the two meet over a height of k. */
export function smoothMax(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.max(a, b) + h * h * k * 0.25;
}

/** A repeatable stream of random numbers from 0 to 1. */
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A random number from 0 to 1 that depends only on two whole numbers. */
export function hash(i, j) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  h = Math.imul(h, 2246822519);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
}

const TURN = new Uint8Array(512);
const GX = new Float64Array(256);
const GZ = new Float64Array(256);
{
  const rand = random(20261224);
  const order = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (let i = 0; i < 512; i++) TURN[i] = order[i & 255];
  for (let i = 0; i < 256; i++) {
    const a = rand() * Math.PI * 2;
    GX[i] = Math.cos(a) * 1.5;
    GZ[i] = Math.sin(a) * 1.5;
  }
}

/** Smooth noise from about -1 to 1, with features about one unit across. */
export function noise(x, z) {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const fx = x - xi;
  const fz = z - zi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const X = xi & 255;
  const Z = zi & 255;
  const a = TURN[TURN[X] + Z];
  const b = TURN[TURN[X + 1] + Z];
  const c = TURN[TURN[X] + Z + 1];
  const d = TURN[TURN[X + 1] + Z + 1];
  const p = GX[a] * fx + GZ[a] * fz;
  const q = GX[b] * (fx - 1) + GZ[b] * fz;
  const r = GX[c] * fx + GZ[c] * (fz - 1);
  const s = GX[d] * (fx - 1) + GZ[d] * (fz - 1);
  return p + (q - p) * u + (r - p) * v + (p - q - r + s) * u * v;
}

/** Several layers of noise, each half as strong and twice as fine as the one before. */
export function fbm(x, z, layers) {
  let sum = 0;
  let amp = 0.5;
  for (let i = 0; i < layers; i++) {
    sum += amp * noise(x, z);
    amp *= 0.5;
    const t = x * 1.6 - z * 1.2;
    z = x * 1.2 + z * 1.6 + 19.7;
    x = t + 7.3;
  }
  return sum;
}
