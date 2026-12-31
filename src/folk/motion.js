// Where every boulder of a being is at this moment. Nothing here needs a browser, and the same input always gives the same answer.
//
// The poses come from poses.js. A clip goes from pose to pose; on top of it the boulders breathe, tremble, take steps and fly
// apart. Which clip shows what one of them does is said in moves.js.

import { FOLK } from './poses.js';

const RAD = Math.PI / 180;
const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);
const mix = (a, b, t) => a + (b - a) * t;
const part = (t, from, to) => clamp((t - from) / (to - from));

/** A turn as a quaternion, from degrees about x, y and z in the order y, x, z. */
export function quaternion(a, b, c) {
  const [c1, s1, c2, s2, c3, s3] = [a, b, c].flatMap((v) => [Math.cos((v * RAD) / 2), Math.sin((v * RAD) / 2)]);
  return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 - s1 * s2 * c3, c1 * c2 * c3 + s1 * s2 * s3];
}
/** One turn after another. */
export const times = ([ax, ay, az, aw], [bx, by, bz, bw]) => [
  aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz,
];
/** From one turn to another, the short way round. */
export function between(p, q, t) {
  const way = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3] < 0 ? -1 : 1;
  const r = p.map((v, i) => v + (way * q[i] - v) * t);
  const l = Math.hypot(...r);
  return r.map((v) => v / l);
}

/** The poses of a kind, each boulder as { at: [x, y, z], turn: quaternion }. */
export const POSES = Object.fromEntries(
  Object.entries(FOLK).map(([kind, { poses }]) => [
    kind,
    Object.fromEntries(Object.entries(poses).map(([name, rows]) => [name, rows.map(([x, y, z, a, b, c]) => ({ at: [x, y, z], turn: quaternion(a, b, c) }))])),
  ]),
);
export const NAMES = Object.fromEntries(Object.entries(FOLK).map(([kind, { names }]) => [kind, names]));

/** How long each clip takes, in seconds. A blow is up, wait, down, stay and back. */
export const TIMES = {
  small: { wake: 0.9, up: 0.38, wait: 0.24, down: 0.16, stay: 0.3, back: 0.5, hurt: 0.32, fall: 0.8 },
  man: { wake: 1.6, up: 0.5, wait: 0.25, down: 0.15, stay: 0.4, back: 0.8, hurt: 0.4, fall: 1.0 },
  ward: { wake: 1.9, up: 0.54, wait: 0.26, down: 0.17, stay: 0.48, back: 0.85, hurt: 0.44, fall: 1.15 },
  big: { wake: 2.8, up: 0.65, wait: 0.3, down: 0.18, stay: 0.7, back: 1.1, hurt: 0.5, fall: 1.7 },
  elder: { wake: 3.0, up: 0.62, wait: 0.28, down: 0.17, stay: 0.65, back: 1.05, hurt: 0.52, fall: 1.85 },
};

/** Partly the one, partly the other. `share` is a number, or a number for each boulder. */
export const mixPose = (from, to, share) => from.map((b, i) => {
  const t = typeof share === 'function' ? share(i) : share;
  return { at: b.at.map((v, k) => mix(v, to[i].at[k], t)), turn: between(b.turn, to[i].turn, t) };
});

/** Through poses at given times, along curves, so that an arm swings round its shoulder and does not cut through the chest. */
function through(poses, times, t) {
  let k = 0;
  while (k + 2 < times.length && t > times[k + 1]) k++;
  const u = clamp((t - times[k]) / (times[k + 1] - times[k]));
  const [p0, p1, p2, p3] = [k - 1, k, k + 1, k + 2].map((i) => poses[Math.min(poses.length - 1, Math.max(0, i))]);
  return p1.map((b, i) => ({
    at: b.at.map((v, c) => {
      const [a0, a2, a3] = [p0[i].at[c], p2[i].at[c], p3[i].at[c]];
      return 0.5 * (2 * v + (a2 - a0) * u + (2 * a0 - 5 * v + 4 * a2 - a3) * u * u + (3 * v - a0 - 3 * a2 + a3) * u * u * u);
    }),
    turn: between(b.turn, p2[i].turn, u),
  }));
}

/** Which boulders move first when a being gathers itself: it is built from the ground up, and the head comes last. */
const ORDER = { foot: 0.1, leg: 0.18, hip: 0.28, hood: 0.3, chest: 0.36, bit: 0.45, arm: 0.42, fore: 0.48, hand: 0.55, core: 0.3, brow: 0.62, jaw: 0.66 };
/** And which come loose first when it falls. The boulder on its back comes down last. */
const LOOSE = { hand: 0, fore: 0.03, jaw: 0.05, bit: 0.04, arm: 0.08, brow: 0.1, leg: 0.14, foot: 0.16, hip: 0.18, chest: 0.2, core: 0.2, hood: 0.3 };
const plain = (name) => name.replace(/[RLAB]$/, '');

function wake(names, asleep, stand, t, size) {
  const shudder = part(t, 0, 0.05) * (1 - part(t, 0.24, 0.34));
  return names.map((name, i) => {
    const start = ORDER[plain(name)];
    const u = part(t, start, start + 0.36);
    const [a, b] = [asleep[i], stand[i]];
    const along = ease(part(u, 0, 0.75)); // it rolls to its place on the ground first, then rises
    const rise = ease(part(u, 0.3, 1));
    const at = [mix(a.at[0], b.at[0], along), mix(a.at[1], b.at[1], rise) + Math.sin(Math.PI * u) * 0.03 * size, mix(a.at[2], b.at[2], along)];
    const shake = shudder * (name === 'hood' ? 1 : 0.35);
    at[1] += Math.abs(Math.sin(t * 190 + i)) * 0.022 * size * shake;
    return { at, turn: times(quaternion(Math.sin(t * 170 + i) * 2.2 * shake, 0, Math.sin(t * 230 + i * 2) * 1.6 * shake), between(a.turn, b.turn, ease(u))) };
  });
}

function fall(names, from, asleep, t, size) {
  return names.map((name, i) => {
    const start = LOOSE[plain(name)];
    const [a, b] = [from[i], asleep[i]];
    const drop = Math.max(0.02, a.at[1] - b.at[1]);
    const long = 0.16 + 0.24 * Math.sqrt(drop / size); // falling takes as long as the height asks for
    const u = (t - start) / long;
    const down = clamp(u);
    const hop = u > 1 ? Math.max(0, Math.sin(Math.PI * part(u, 1, 1.6))) * 0.05 * size * Math.min(1, drop / size) : 0;
    const out = Math.sin(Math.PI * clamp(u / 1.4)) * 0.12 * size;
    const away = Math.hypot(a.at[0], a.at[2]) || 1;
    const at = [mix(a.at[0], b.at[0], ease(clamp(u / 1.25))) + (a.at[0] / away) * out, b.at[1] + (a.at[1] - b.at[1]) * (1 - down * down) + hop, mix(a.at[2], b.at[2], ease(clamp(u / 1.25))) + (a.at[2] / away) * out];
    return { at, turn: between(a.turn, b.turn, ease(clamp(u / 1.2))) };
  });
}

const ON_GROUND = 0.64; // the share of a stride for which a hand or a foot of a heavy one stands on the ground

/** How far one goes in a stride, in metres of its own size: further the faster it is. `speed` is in the same metres a second. */
export function strideOf(kind, speed) {
  if (kind === 'small') return clamp((0.5 + 0.2 * speed) / 1.3) * 1.3;
  const size = SCALE[kind];
  return (size * Math.min(1.05, Math.max(0.55, 0.45 + (0.16 * speed) / size))) / ON_GROUND;
}

/**
 * Steps of a heavy one: a hand and the foot across from it move together. `phase` counts strides, `reach` is how far a foot
 * goes over the ground while it stands on it, and `way` is where the being goes, in its own space.
 */
function step(names, pose, phase, reach, size, [ux, uz], { shielded = false } = {}) {
  const turn = phase * Math.PI * 2;
  const swing = { handR: 0, footL: 0.06, handL: 0.5, footR: 0.56 };
  const limb = (key) => {
    const p = (((phase + swing[key]) % 1) + 1) % 1;
    const air = 1 - ON_GROUND;
    const inAir = part(p, 0, air);
    const z = p < air ? mix(1, -1, ease(inAir)) : mix(-1, 1, (p - air) / ON_GROUND);
    return { z: z * reach * 0.5, y: p < air ? Math.sin(Math.PI * inAir) * 0.13 * size : 0 };
  };
  const moves = Object.fromEntries(Object.keys(swing).map((k) => [k, limb(k)]));
  const share = shielded ? { arm: 0.08, fore: 0.1, hand: 0.12, foot: 1, leg: 0.55 } : { hand: 1, fore: 0.72, arm: 0.26, foot: 1, leg: 0.55 };
  const roll = Math.sin(turn) * 3.2;
  const lean = quaternion(0, Math.cos(turn) * 2.4, roll);
  return names.map((name, i) => {
    const { at: [x, y, z], turn: q } = pose[i];
    const part = plain(name);
    if (share[part]) {
      const lower = part === 'foot' || part === 'leg';
      const { z: dz, y: dy } = moves[(lower ? 'foot' : 'hand') + name.slice(-1)];
      const k = share[part];
      const swingBack = shielded
        ? (part === 'foot' ? (dy / size) * 90 : part === 'leg' ? (-dz / size) * 24 : (-dz / size) * 8)
        : (part === 'hand' || part === 'foot' ? dy / size * 90 : (-dz / size) * 34 * (part === 'arm' ? 1.2 : 0.7));
      return { at: [x - ux * dz * k, y + (shielded && !lower ? 0 : dy * k), z - uz * dz * k], turn: times(quaternion(swingBack, 0, 0), q) };
    }
    const bob = Math.abs(Math.sin(turn)) * 0.035 * size;
    return { at: [x - Math.sin(roll * RAD) * y, y + bob, z], turn: times(lean, q) };
  });
}

/** The small ones hop, like hares: hands, then feet. */
function hop(names, pose, phase, size, [ux, uz]) {
  const p = ((phase % 1) + 1) % 1;
  const air = part(p, 0.18, 0.82);
  const y = 4 * air * (1 - air) * 0.3 * size;
  const pitch = mix(16, -18, ease(air)) * (0.4 + 0.6 * part(p, 0, 0.12) * (1 - part(p, 0.9, 1)));
  const lean = quaternion(pitch, 0, 0);
  const [c, s] = [Math.cos(pitch * RAD), Math.sin(pitch * RAD)];
  return names.map((name, i) => {
    const { at: [x, h, z], turn } = pose[i];
    const part = plain(name);
    const stretch = Math.sin(Math.PI * air) * 0.16 * size * (part === 'hand' ? -1 : part === 'foot' ? 1.2 : part === 'arm' ? -0.5 : 0);
    const mid = 0.28 * size;
    return { at: [x - ux * stretch, Math.max(0.05 * size, mid + (h - mid) * c - z * s) + y, (h - mid) * s + z * c - uz * stretch], turn: times(lean, turn) };
  });
}

/** A size that says how far things move: 1 for a being as high as a man. */
export const SCALE = { small: 0.45, man: 1, ward: 1.15, big: 1.75, elder: 2 };

/**
 * The boulders of a being.
 *   clip    'asleep', 'wake', 'stand', 'walk', 'reach', 'cold', 'strike', 'hurt', 'fall' or 'sit'
 *   t       seconds since it began
 *   phase   for walking: how many strides it has made, ...
 *   speed   ... how fast it goes, in metres of its own size a second, and ...
 *   way     ... where to, in its own space: [0, -1] is straight ahead
 *   now     seconds of the game, for breath and shivers
 *   seed    a number of its own, from 0 to 1, so that no two move alike
 *   from    the boulders that it falls out of
 */
export function bouldersOf(kind, { clip = 'stand', t = 0, phase = 0, speed = 1, way = [0, -1], now = 0, seed = 0, from } = {}) {
  const names = NAMES[kind];
  const poses = POSES[kind];
  const time = TIMES[kind];
  const size = SCALE[kind];
  let pose;
  let apart = 1;
  let restless = 1;
  if (clip === 'wake') pose = wake(names, poses.asleep, poses.stand, clamp(t / time.wake), size);
  else if (clip === 'fall') pose = fall(names, from ?? poses.hurt, poses.asleep, t / time.fall, size);
  else if (clip === 'walk') pose = kind === 'small' ? hop(names, poses.stand, phase, size, way) : step(names, poses.stand, phase, strideOf(kind, speed) * ON_GROUND, size, way, { shielded: kind === 'ward' });
  else if (clip === 'strike') {
    const { up, wait, down, stay, back } = time;
    const top = up + wait;
    if (t < up) pose = through([poses.stand, poses.lift, poses.raise], [0, 0.45, 1], Math.sin((clamp(t / up) * Math.PI) / 2));
    else if (t < top) pose = poses.raise;
    else if (t < top + down) pose = through([poses.raise, poses.lift, poses.strike], [0, 0.5, 1], ((t - top) / down) ** 1.6);
    else if (t < top + down + stay) pose = poses.strike;
    else pose = mixPose(poses.strike, poses.stand, ease(part(t, top + down + stay, top + down + stay + back)));
    restless = t < up || t > top ? 0.6 : 3; // trembling at the top
  } else if (clip === 'hurt') {
    const u = clamp(t / time.hurt);
    const thrown = u < 0.25 ? ease(u / 0.25) : 1 - ease((u - 0.25) / 0.75);
    pose = mixPose(poses.stand, poses.hurt, thrown);
    apart = 1 + 0.3 * thrown; // the boulders come apart for a moment
  } else pose = poses[clip];

  // Held together by nothing: every boulder floats a little, and a cold one shivers now and then.
  const still = clip === 'asleep' || clip === 'fall' || clip === 'wake';
  const chill = clip === 'cold' ? Math.max(0, Math.sin(now * 2.6 + seed * 40)) ** 6 : 0;
  const middle = pose[names.indexOf('chest')].at;
  return pose.map((b, i) => {
    if (still) return b;
    const own = seed * 50 + i * 2.4;
    const breath = Math.sin(now * 1.9 + seed * 9) * 0.008 + Math.sin(now * 1.3 + own) * 0.005;
    const spread = apart + breath * restless;
    const tremble = chill * 0.007 * size;
    const onGround = b.at[1] < 0.2 * size && (clip === 'walk' || clip === 'stand' || clip === 'cold' || clip === 'sit' || clip === 'reach');
    return {
      at: b.at.map((v, k) => (onGround && apart === 1 ? v : middle[k] + (v - middle[k]) * spread + Math.sin(now * (61 + 7 * k) + own * 3) * tremble)),
      turn: times(quaternion(Math.sin(now * 1.1 + own) * 0.9 * restless + (apart - 1) * 40 * Math.sin(own * 7), 0, Math.sin(now * 1.45 + own * 2) * 0.9 * restless + (apart - 1) * 40 * Math.sin(own * 5)), b.turn),
    };
  });
}

/** Lays the boulders on uneven ground: what is near the ground follows it, what is high up does not. The being is drawn `large` times its size. */
export function settle(boulders, { x, y, z, yaw = 0, kind, large = 1 }, heightAt) {
  const [c, s] = [large * Math.cos(yaw), large * Math.sin(yaw)];
  const size = SCALE[kind];
  return boulders.map((b) => {
    const [px, py, pz] = b.at;
    const rise = (heightAt(x + px * c + pz * s, z - px * s + pz * c) - y) / large;
    return { ...b, at: [px, py + (rise * (1 - clamp(py / (1.1 * size)))) - 0.025 * size, pz] };
  });
}
