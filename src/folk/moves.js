// What one of the stone folk looks like from moment to moment. The fight (src/quest/fight.js) says what each of them does and
// for how long; here that becomes boulders in their places. The clips of motion.js are stretched to the time that the fight
// gives them, so that what one sees is what is going to happen. This also says how cold its stones are, and how much light
// shines out between them. Nothing here needs a browser.

import { LIES, weak } from '../quest/fight.js';
import { bouldersOf, mixPose, NAMES, quaternion, strideOf, times, TIMES } from './motion.js';

/** They are drawn this much larger than their boulders were made, so that they are as tall as the fight says. */
export const SIZE = { small: 1.35, man: 1.03, ward: 1.03, big: 1.02, elder: 1.02 };

/** Seconds from the pose it was in to what it does now. Whatever is not named here takes `else`. */
const TURNS_TO = { up: 0.15, strike: 0.05, rest: 0.12, flinch: 0.1, reel: 0.1, heap: 0, tumble: 0, wake: 0.12, notice: 0.4, sit: 0.5, else: 0.24 };
const GOES = [0.15, 0.35]; // metres a second: below the first it stops, above the second it takes steps
const SWEEP = { round: 1, aside: 0.5 }; // radians: in a blow that goes round the arms swing so far to either side, and before it the body leans so far to its right
const LEAP = 0.45; // metres that it is off the ground in the middle of a leap
const REACHES = 4.2; // metres to the player within which one that can come no nearer holds out a hand
const JUMP = 1.5; // metres: whoever moves further in one frame has been put somewhere

const clamp = (v) => Math.min(1, Math.max(0, v));
const ease = (t) => t * t * (3 - 2 * t);
/** Nearer to a value, however long the frame was. `slow` is the time that two thirds of the way take. */
const towards = (from, to, dt, slow) => to + (from - to) * Math.exp(-dt / slow);

/** The clip that shows what it does, and how far into it. */
function clipOf(f, kind, going, near) {
  const { k, t, move } = f;
  const time = TIMES[kind];
  const top = time.up + time.wait;
  const waiting = near < REACHES ? 'reach' : 'stand';
  switch (f.act) {
    case 'sleep': case 'heap': return { clip: 'fall', t };
    case 'wake': return { clip: 'wake', t: (t / k.wake) * time.wake };
    case 'sit': return { clip: 'sit' };
    case 'idle': return { clip: 'cold' };
    case 'notice': return { clip: 'stand' };
    case 'up': { // up within half of the warning, and then it waits until the fight lets it strike
      const rise = Math.min(1.25 * time.up, 0.5 * f.long);
      return { clip: 'strike', t: time.up * Math.min(1, t / rise) + (t > rise ? 0.001 : 0) };
    }
    case 'strike': return { clip: 'strike', t: top + time.down * Math.min(1, t / (0.6 * move.time)) };
    case 'rest': return { clip: 'strike', t: top + time.down + (time.stay + time.back) * Math.min(1, t / move.rest) };
    case 'flinch': return { clip: 'hurt', t: (t / k.flinch) * time.hurt };
    case 'reel': { // thrown back at once, and slowly upright again
      const u = t / k.reel;
      return { clip: 'hurt', t: time.hurt * (u < 0.06 ? (0.25 * u) / 0.06 : u < 0.7 ? 0.25 : 0.25 + (0.75 * (u - 0.7)) / 0.3) };
    }
    case 'kneel': return { clip: 'strike', t: top + time.down + 0.01 + (time.stay + time.back) * clamp((t / k.kneel - 0.6) / 0.4) };
    case 'tumble': {
      const up = Math.min(k.wake, 1.2);
      return t < LIES - up ? { clip: 'fall', t: t * 1.3 } : { clip: 'wake', t: ((t - LIES + up) / up) * time.wake };
    }
    default:
      return { clip: going ? 'walk' : f.act === 'held' ? 'reach' : f.act === 'climb' ? waiting : 'stand' };
  }
}

/** In a blow that goes round: how far it leans to its right, and how far its arms have swung to its left, in radians. */
function swingOf({ act, t, long, move }) {
  if (!move || move.id !== 'sweep') return null;
  const drawn = ease(clamp(t / (0.5 * long)));
  if (act === 'up') return [SWEEP.aside * drawn, -SWEEP.round * drawn];
  const across = clamp(t / move.time);
  if (act === 'strike') return [SWEEP.aside * (1 - ease(across)), SWEEP.round * (2 * across - 1)];
  if (act === 'rest') return [0, SWEEP.round * (1 - ease(clamp((t / move.rest - 0.3) / 0.5)))];
  return null;
}

/** Everything above the hip, leaning to its right and turned to its left. */
function swung(names, boulders, [lean, round]) {
  const [cl, sl, cr, sr] = [Math.cos(lean), Math.sin(lean), Math.cos(round), Math.sin(round)];
  const turn = quaternion(0, (round * 180) / Math.PI, (-lean * 180) / Math.PI);
  const [, hip] = boulders[names.indexOf('hip')].at;
  return boulders.map((b, i) => {
    if (/^(hip|leg|foot)/.test(names[i])) return b;
    const [x, y, z] = [b.at[0] * cl + (b.at[1] - hip) * sl, hip + (b.at[1] - hip) * cl - b.at[0] * sl, b.at[2]];
    return { at: [x * cr + z * sr, y, z * cr - x * sr], turn: times(turn, b.turn) };
  });
}

/**
 * The look of one of them. `f` is what the fight knows about it. Call step(dt, { near, warm }) once in every frame: `near`
 * is how far away the player is, in metres, and `warm` how much warmth of a fire it feels, from 0 to 1.
 */
export function createMoves(f) {
  const kind = f.k.size;
  const names = NAMES[kind];
  const seed = (f.n * 0.618 + 0.13) % 1;
  // `still` says that no boulder has moved since the last frame.
  const look = { boulders: null, cold: 1, light: 0, still: false };
  let act = null;
  let clip = null;
  let from = null; // the boulders it had when it began to do something else, and ...
  let since = 0; // ... for how many seconds it has done that ...
  let over = 0; // ... and how many it takes to get there
  let [now, phase, speed, going, shine] = [0, seed, 0, false, 0];
  let way = [0, -1];
  let was = null; // where it stood

  function walk(dt) {
    const [dx, dz] = was ? [f.x - was.x, f.z - was.z] : [0, 0];
    was = { x: f.x, z: f.z };
    const far = Math.hypot(dx, dz);
    if (far > JUMP) from = act = null;
    if (far > JUMP || dt <= 0) return;
    speed = towards(speed, far / dt / SIZE[kind], dt, 0.07);
    going = speed > GOES[going ? 0 : 1];
    if (far < 1e-6) return;
    const [c, s] = [Math.cos(f.yaw), Math.sin(f.yaw)];
    const to = [(dx * c - dz * s) / far, (dx * s + dz * c) / far]; // the way it goes, in its own space
    const next = way.map((v, i) => towards(v, to[i], dt, 0.1));
    const long = Math.hypot(...next) || 1;
    way = next.map((v) => v / long);
    phase += far / SIZE[kind] / strideOf(kind, speed);
  }

  function warmth(dt, warm) {
    const pain = 1 - Math.max(0, f.hp) / f.full;
    if (f.act === 'heap') {
      shine *= Math.exp(-dt / 5);
      look.light = towards(look.light, 0.2 + 0.8 * shine, dt, 0.06);
      look.cold = towards(look.cold, 0, dt, 0.5);
      return;
    }
    const asleep = f.act === 'sleep';
    let light = asleep ? 0 : 0.1 + 0.75 * pain;
    if (f.act === 'up') light += 0.3 * clamp(f.t / 0.35);
    if ((f.k.hard || f.k.slab) && weak(f)) light = Math.max(light, 0.85); // whoever hardly feels a blow shows when it does
    light = Math.min(1, light + 0.3 * warm);
    const cold = (asleep ? 1 : (f.k.rime ? 0.9 : 0.75) * (1 - pain)) * (1 - 0.9 * warm);
    look.light = towards(look.light, light, dt, light > look.light ? 0.12 : 0.5);
    look.cold = towards(look.cold, cold, dt, 0.6);
  }

  return Object.assign(look, {
    step(dt, { near = 99, warm = 0 } = {}) {
      now += dt;
      const first = !look.boulders;
      walk(dt);
      const next = clipOf(f, kind, going, near);
      const other = f.act !== act || next.clip !== clip;
      if (other) {
        if (f.act === 'heap' && act !== null) shine = 1;
        from = act === null ? null : look.boulders;
        since = 0;
        over = f.act === act ? TURNS_TO.else : TURNS_TO[f.act] ?? TURNS_TO.else;
        act = f.act;
        clip = next.clip;
      }
      since += dt;
      warmth(first ? 99 : dt, warm);

      const lies = clip === 'fall';
      look.still = lies && !other && (from === null || since > 3);
      if (look.still) return look;
      let boulders;
      if (lies && from === null) boulders = bouldersOf(kind, { clip: 'asleep' }); // it lay there before anybody came
      else boulders = bouldersOf(kind, { ...next, t: lies ? since * (act === 'tumble' ? 1.3 : 1) : next.t, phase, speed, way, now, seed, from: from ?? undefined });
      const swing = swingOf(f);
      if (swing) boulders = swung(names, boulders, swing);
      if (f.act === 'strike' && f.move.far) {
        const up = (LEAP / SIZE[kind]) * Math.sin(Math.PI * clamp(f.t / f.move.time));
        boulders = boulders.map((b) => ({ at: [b.at[0], b.at[1] + up, b.at[2]], turn: b.turn }));
      }
      if (!lies && from && since < over) boulders = mixPose(from, boulders, ease(since / over));
      look.boulders = boulders;
      return look;
    },
  });
}
