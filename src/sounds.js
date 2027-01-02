// Every sound of the game. There are no sound files: each one is made of a few tones and bursts of noise, worked out
// by the browser while it plays, a little different every time.
//
// Times are in seconds, heights in Hz. `level` is how loud a part gets; 1 is as loud as the speakers go.

import { random } from './world/noise.js';

const NAME = 'open-world:sound';
const FARTHEST = 60; // metres: nothing is heard from further away
const CHORD = [110, 220, 277.2, 329.6, 440, 554.4, 659.3, 880]; // the light: every stone adds to it, the lamp plays it all

export const SOUNDS = {
  // The sword through the air, and the slow third blow
  swing: (s) => s.noise({ rise: 0.09, long: 0.25, level: 0.8, from: 520, over: 1500, to: 600, sharp: 1.3 }),
  heavy: (s) => {
    s.noise({ rise: 0.15, long: 0.38, level: 1, from: 330, over: 1050, to: 380, sharp: 1.2 });
    s.tone({ rise: 0.12, long: 0.34, level: 0.1, from: 90, to: 60 });
  },
  // Steel on stone
  hit: (s) => {
    s.noise({ long: 0.04, level: 0.35, from: 2600, sharp: 0.7 });
    s.noise({ long: 0.13, level: 1.3, from: 1050, to: 480, sharp: 1.5 });
    s.tone({ long: 0.12, level: 0.13, from: 655 });
    s.tone({ long: 0.07, level: 0.08, from: 1420 });
    s.tone({ long: 0.15, level: 0.4, from: 130, to: 60 });
  },
  // Stone on the flat of the sword: the tones of a bar of steel. In time, it rings.
  block: (s) => {
    s.noise({ long: 0.05, level: 0.6, from: 1500, to: 700, sharp: 1 });
    [430, 1185, 2322].forEach((from, i) => s.tone({ long: [0.42, 0.24, 0.12][i], level: [0.2, 0.11, 0.05][i], from }));
    s.tone({ long: 0.16, level: 0.3, from: 110, to: 65 });
  },
  parry: (s) => {
    s.noise({ long: 0.04, level: 0.4, from: 2400, sharp: 0.8 });
    [640, 1764, 3456].forEach((from, i) => s.tone({ long: [1.1, 0.6, 0.3][i], level: [0.2, 0.1, 0.05][i], from }));
    s.tone({ at: 0.03, long: 0.9, level: 0.07, from: 960 });
  },
  // Stone folk: a foot, getting up, falling to pieces
  step: (s) => {
    s.tone({ long: 0.12, level: 0.32, from: 92, to: 50 });
    s.noise({ kind: 'lowpass', long: 0.1, level: 0.8, from: 280 });
    s.noise({ at: 0.01, long: 0.06, level: 0.16, from: 1500, sharp: 0.8 });
  },
  rise: (s) => {
    for (let i = 0; i < 13; i++) {
      s.noise({ at: i * 0.07, rise: 0.03, long: 0.1 + 0.08 * s.random(), level: 0.35 + 0.06 * i, from: 230 + 240 * s.random(), sharp: 2.5 });
    }
    s.tone({ rise: 0.5, long: 1.05, level: 0.14, from: 44, to: 66 });
  },
  raise: (s) => { // the arms go up: stone turning on stone, higher and higher
    s.noise({ rise: 0.2, long: 0.42, level: 0.75, from: 260, over: 420, to: 560, sharp: 3.5 });
    [0, 0.13, 0.24].forEach((at, i) => s.noise({ at, long: 0.05, level: 0.7, from: 520 + 170 * i, sharp: 2.2 }));
  },
  crumble: (s) => {
    s.noise({ kind: 'lowpass', rise: 0.02, long: 0.7, level: 0.9, from: 210, to: 110 });
    for (let i = 0; i < 10; i++) {
      const at = 0.62 * s.random() ** 1.4;
      const from = 420 + 1000 * s.random();
      s.noise({ at, long: 0.05 + 0.03 * s.random(), level: 1.1 * (1 - at), from, to: 0.7 * from, sharp: 2 });
      s.tone({ at, long: 0.05, level: 0.07 * (1 - at), from: 0.8 * from });
    }
  },
  // The player: a foot on the ground and in water, a blow taken, falling, waking by a fire
  tread: (s) => {
    s.noise({ kind: 'lowpass', rise: 0.008, long: 0.11, level: 0.9, from: 380, to: 160 });
    s.noise({ at: 0.015, rise: 0.01, long: 0.08, level: 0.16, from: 1700, sharp: 0.7 });
  },
  flags: (s) => { // stone slabs and bare rock
    s.noise({ rise: 0.004, long: 0.055, level: 0.5, from: 2100, to: 1100, sharp: 1.4 });
    s.noise({ kind: 'lowpass', rise: 0.005, long: 0.08, level: 0.55, from: 520, to: 220 });
  },
  plank: (s) => { // wooden floorboards, crates, benches, and boats
    s.tone({ rise: 0.005, long: 0.11, level: 0.28, from: 165, to: 108 });
    s.tone({ rise: 0.005, long: 0.07, level: 0.12, from: 330, to: 240 });
    s.noise({ rise: 0.006, long: 0.085, level: 0.45, from: 680, to: 320, sharp: 1.2 });
  },
  splash: (s) => {
    s.noise({ rise: 0.02, long: 0.28, level: 0.55, from: 900, over: 1500, to: 520, sharp: 0.8 });
    for (let i = 0; i < 4; i++) s.tone({ at: 0.05 + 0.16 * s.random(), rise: 0.01, long: 0.06, level: 0.06, from: 420 + 380 * s.random(), to: 900 });
  },
  hurt: (s) => {
    s.tone({ long: 0.24, level: 0.5, from: 112, to: 44 });
    s.noise({ kind: 'lowpass', long: 0.16, level: 0.9, from: 760, to: 200 });
  },
  fall: (s) => {
    s.tone({ rise: 0.02, long: 1.2, level: 0.42, from: 135, to: 36 });
    s.noise({ kind: 'lowpass', rise: 0.02, long: 1, level: 0.8, from: 420, to: 80 });
  },
  flare: (s) => { // a cold hearth catches fire
    s.noise({ kind: 'lowpass', rise: 0.16, long: 1.1, level: 1, from: 240, over: 900, to: 200 });
    s.noise({ at: 0.05, rise: 0.12, long: 0.5, level: 0.25, from: 900, over: 2200, to: 1100, sharp: 0.8 });
  },
  heal: (s) => s.chord([196, 293.7, 392], { rise: 0.6, long: 2.6, level: 0.09 }),
  gate: (s) => { // one wardrobe is pushed aside in three goes, a bar comes up, and heavy wood turns on old iron
    for (const at of [0, 0.42, 0.8]) {
      s.noise({ at, rise: 0.05, long: 0.34, level: 0.55, from: 190 + 60 * s.random(), over: 330, to: 210, sharp: 2.2 });
      s.noise({ at: at + 0.03, rise: 0.05, long: 0.26, level: 0.12, from: 900, to: 640, sharp: 3 });
    }
    s.tone({ at: 1.2, long: 0.16, level: 0.3, from: 118, to: 62 });
    s.noise({ at: 1.2, long: 0.07, level: 0.45, from: 760, to: 420, sharp: 1.4 });
    for (let i = 0; i < 15; i++) { // the hinges, in little jerks that get slower
      const at = 1.42 + 2.1 * (i / 14) ** 1.25;
      s.tone({ shape: 'sawtooth', at, rise: 0.03, long: 0.15 + 0.05 * s.random(), level: 0.028, from: 168 + 34 * Math.sin(i * 0.9) + 14 * s.random(), to: 150 });
    }
    s.noise({ kind: 'lowpass', at: 1.35, rise: 0.8, long: 2.5, level: 0.34, from: 150, over: 230, to: 120 });
    s.tone({ at: 3.72, long: 0.3, level: 0.34, from: 84, to: 44 });
  },
  // Things found
  pebble: (s) => {
    s.tone({ rise: 0.006, long: 0.32, level: 0.12, from: 1046.5 });
    s.tone({ at: 0.07, rise: 0.006, long: 0.45, level: 0.1, from: 1568 });
  },
  stone: (s) => {
    s.chord(CHORD.slice(1, 6), { rise: 0.45, long: 3.6, level: 0.075 });
    s.noise({ rise: 0.4, long: 1.6, level: 0.1, from: 1800, to: 700, sharp: 0.6 });
  },
  note: (s) => {
    s.tone({ rise: 0.02, long: 0.5, level: 0.08, from: 587.3 });
    s.tone({ at: 0.16, rise: 0.02, long: 0.8, level: 0.08, from: 880 });
  },
  // The lamp draws in its breath, and then there is light
  lamp: (s) => {
    s.noise({ rise: 1.5, long: 1.75, level: 0.7, from: 240, over: 900, to: 1900, sharp: 1 });
    s.tone({ at: 1.6, rise: 0.02, long: 1.8, level: 0.4, from: 82, to: 41 });
    s.noise({ kind: 'lowpass', at: 1.6, rise: 0.08, long: 4, level: 0.5, from: 2600, to: 160 });
    s.chord(CHORD, { at: 1.6, rise: 0.9, long: 6.6, level: 0.055 });
  },
};

/** Sounds that go on for as long as the player is near, or for as long as it rains: name → how it is made. */
export const LOOPS = {
  fire: (s) => {
    s.keep({ kind: 'lowpass', level: 0.1, from: 260, sway: 0.5, every: 1.7 });
    s.crackle(0.4);
  },
  falls: (s) => {
    s.keep({ kind: 'lowpass', level: 0.16, from: 620, sway: 0.15, every: 3.1 });
    s.keep({ kind: 'bandpass', level: 0.12, from: 2300, sway: 0.2, every: 2.3 });
  },
  wind: (s) => {
    s.keep({ kind: 'bandpass', level: 0.16, from: 330, sway: 0.6, every: 9 });
    s.keep({ kind: 'bandpass', level: 0.05, from: 760, sway: 0.8, every: 5.3 });
  },
  // Rain in the open: a wide soft hiss, and single drops close by
  rain: (s) => {
    s.keep({ kind: 'bandpass', level: 0.075, from: 2700, sway: 0.18, every: 7.3 });
    s.keep({ kind: 'lowpass', level: 0.05, from: 700, sway: 0.25, every: 4.7 });
    s.drops({ count: 260, level: 0.14, from: 1500, to: 4200 });
  },
  // The same rain on whatever is overhead: duller, and it drums
  roof: (s) => {
    s.keep({ kind: 'lowpass', level: 0.17, from: 330, sway: 0.2, every: 6.1 });
    s.drops({ count: 200, level: 0.2, from: 140, to: 420 });
  },
  // Birds in the lower valley on dry mornings and afternoons
  birds: (s) => s.chirps({ count: 26, level: 0.07, from: 2200, to: 3600 }),
};

/** Builds one sound, to start at once. Returns how many seconds it lasts. */
export function drawSound(ctx, out, name, { seed = 1, pitch = 1 } = {}) {
  const studio = openStudio(ctx, out, random(7919 * seed), pitch);
  (SOUNDS[name] ?? LOOPS[name])(studio);
  return name in LOOPS ? Infinity : studio.length;
}

/** The few tools that all sounds are made with. */
function openStudio(ctx, out, chance, pitch) {
  const start = ctx.currentTime;
  const about = (v) => v * pitch * (0.95 + 0.1 * chance()); // no two blows sound the same
  let length = 0;

  /** A volume that rises to `level` within `rise` seconds and has died away after `long`. */
  function volume({ at = 0, rise = 0.003, long, level }) {
    const node = ctx.createGain();
    node.gain.setValueAtTime(0, start + at);
    node.gain.linearRampToValueAtTime(level, start + at + rise);
    node.gain.exponentialRampToValueAtTime(0.002 * level, start + at + long);
    node.gain.linearRampToValueAtTime(0, start + at + long + 0.02);
    node.connect(out);
    length = Math.max(length, at + long + 0.03);
    return node;
  }

  function run(source, { at = 0, long }) {
    source.start(start + at, source.loop ? 2 * chance() : undefined);
    source.stop(start + at + long + 0.03);
  }

  /** The height goes from `from`, over `over` when the sound is loudest, to `to`. */
  function glide(height, { at = 0, rise = 0.003, long, from, over, to = from }, tune = about(1)) {
    height.setValueAtTime(from * tune, start + at);
    if (over) height.exponentialRampToValueAtTime(over * tune, start + at + rise);
    height.exponentialRampToValueAtTime(to * tune, start + at + long);
  }

  const hiss = () => Object.assign(ctx.createBufferSource(), { buffer: noiseFor(ctx), loop: true });

  /** Over and over. */
  function play(buffer) {
    const source = Object.assign(ctx.createBufferSource(), { buffer, loop: true });
    source.connect(out);
    source.start(start);
  }

  const studio = {
    random: chance,
    get length() {
      return length;
    },
    tone(part) {
      const tone = Object.assign(ctx.createOscillator(), { type: part.shape ?? 'sine' });
      glide(tone.frequency, part, part.exact ? pitch : about(1));
      tone.connect(volume(part));
      run(tone, part);
    },
    noise(part) {
      const noise = hiss();
      const filter = ctx.createBiquadFilter();
      filter.type = part.kind ?? 'bandpass';
      filter.Q.value = part.sharp ?? 0.7;
      glide(filter.frequency, part);
      noise.connect(filter).connect(volume(part));
      run(noise, part);
    },
    /** Several notes together, each a pair that is very slightly out of tune, which sounds warm. */
    chord(notes, part) {
      for (const from of notes) {
        for (const tune of [0.9985, 1.0015]) studio.tone({ ...part, level: part.level / 2, from: from * tune, exact: true });
      }
    },
    /** Noise without an end that swells and sinks. */
    keep({ kind, level, from, sway, every }) {
      const noise = hiss();
      const filter = Object.assign(ctx.createBiquadFilter(), { type: kind });
      filter.frequency.value = from;
      filter.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.value = level;
      const wave = ctx.createOscillator();
      wave.frequency.value = 1 / every;
      const depth = ctx.createGain();
      depth.gain.value = level * sway;
      wave.connect(depth).connect(gain.gain);
      noise.connect(filter).connect(gain).connect(out);
      noise.start(start, 2 * chance());
      wave.start(start);
    },
    /** Snapping wood: a few seconds of small bursts, over and over. */
    crackle(level) {
      const buffer = ctx.createBuffer(1, 7 * ctx.sampleRate, ctx.sampleRate);
      const wave = buffer.getChannelData(0);
      for (let i = 0; i < 70; i++) {
        const at = Math.floor(chance() * (wave.length - 2000));
        const loud = level * chance() ** 3;
        const slow = 60 + 240 * chance();
        for (let j = 0; j < 1500; j++) wave[at + j] += loud * (2 * chance() - 1) * Math.min(1, j / 12) * Math.exp(-j / slow);
      }
      play(buffer);
    },
    /** Falling drops: a few seconds of short soft knocks, each at a height between `from` and `to`, over and over. */
    drops({ count, level, from, to }) {
      const buffer = ctx.createBuffer(1, 5 * ctx.sampleRate, ctx.sampleRate);
      const wave = buffer.getChannelData(0);
      for (let i = 0; i < count; i++) {
        const long = Math.floor((0.012 + 0.03 * chance()) * ctx.sampleRate);
        const at = Math.floor(chance() * (wave.length - long));
        const loud = level * chance() ** 2;
        const turn = (2 * Math.PI * from * (to / from) ** chance()) / ctx.sampleRate;
        for (let j = 0; j < long; j++) wave[at + j] += loud * Math.sin(turn * j) * Math.min(1, j / 20) * (1 - j / long) ** 3;
      }
      play(buffer);
    },
    /** Birdsong: a few seconds of soft high notes gliding up or down, over and over. */
    chirps({ count, level, from, to }) {
      const buffer = ctx.createBuffer(1, 6 * ctx.sampleRate, ctx.sampleRate);
      const wave = buffer.getChannelData(0);
      for (let i = 0; i < count; i++) {
        const long = Math.floor((0.045 + 0.045 * chance()) * ctx.sampleRate);
        const at = Math.floor(chance() * (wave.length - long));
        const loud = level * (0.4 + 0.6 * chance());
        const f0 = from * (to / from) ** chance();
        const f1 = f0 * (0.88 + 0.28 * chance());
        let phase = 0;
        for (let j = 0; j < long; j++) {
          phase += (2 * Math.PI * (f0 + (f1 - f0) * (j / long))) / ctx.sampleRate;
          wave[at + j] += loud * Math.sin(phase) * Math.sin((Math.PI * j) / long) ** 2;
        }
      }
      play(buffer);
    },
  };
  return studio;
}

const NOISE = new WeakMap();

/** Two and a half seconds of plain noise, made once. */
function noiseFor(ctx) {
  let buffer = NOISE.get(ctx);
  if (!buffer) {
    buffer = ctx.createBuffer(1, 2.5 * ctx.sampleRate, ctx.sampleRate);
    const wave = buffer.getChannelData(0);
    const chance = random(20261227);
    for (let i = 0; i < wave.length; i++) wave[i] = 2 * chance() - 1;
    NOISE.set(ctx, buffer);
  }
  return buffer;
}

/**
 * @param Context the browser's AudioContext, or nothing where there is none
 * @param storage the browser's localStorage, or something like it
 * @returns { on, start(), stop(), update(listener), play(name, options), places, around }. start() must come from a click:
 *   browsers keep a page silent until then. Until then, and when there is no sound at all, everything else does nothing.
 */
export function createSounds({ Context, storage }) {
  let ctx = null;
  let master;
  let on = recall();
  let count = 0;
  const here = { x: 0, y: 0, z: 0, yaw: 0 };
  const loops = new Map(); // name → the volume of a sound that goes on

  function recall() {
    try {
      return storage.getItem(NAME) !== 'off';
    } catch {
      return true;
    }
  }

  function open() {
    try {
      ctx = new Context();
      const limit = ctx.createDynamicsCompressor(); // many blows at once must not crackle
      limit.threshold.value = -14;
      limit.ratio.value = 10;
      limit.attack.value = 0.002;
      limit.release.value = 0.2;
      master = ctx.createGain();
      master.gain.value = on ? 1 : 0;
      master.connect(limit).connect(ctx.destination);
    } catch {
      ctx = null;
    }
  }

  /** How loud something at x, z is for the player, and how far to the right (-1 to 1) it is. */
  function placed(x, z) {
    const dx = x - here.x;
    const dz = z - here.z;
    const far = Math.hypot(dx, dz);
    const right = dx * Math.cos(here.yaw) - dz * Math.sin(here.yaw);
    return { far, level: 1 / (1 + (far / 8) ** 2), side: (0.8 * right) / Math.max(far, 1.5) };
  }

  return {
    /** Places with a sound that goes on: { name, x, y, z, reach } */
    places: [],
    /** Sounds that are all around the player: name → how loud, from 0 to 1 */
    around: {},
    get on() {
      return on;
    },
    set on(wanted) {
      on = wanted;
      if (ctx) master.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.03);
      try {
        storage.setItem(NAME, on ? 'on' : 'off');
      } catch {}
    },
    start() {
      if (!ctx) open();
      else ctx.resume().catch(() => {});
    },
    /** While the game is paused, nothing is heard. */
    stop() {
      ctx?.suspend().catch(() => {});
    },
    /** `x` and `z` say where it comes from; without them it is right here. Returns how it is heard, or null. */
    play(name, { x, z, loud = 1, pitch = 1 } = {}) {
      if (!ctx || !on) return null;
      const heard = x === undefined ? { far: 0, level: 1, side: 0 } : placed(x, z);
      if (heard.far > FARTHEST) return null;
      const volume = ctx.createGain();
      volume.gain.value = heard.level * loud;
      const side = ctx.createStereoPanner();
      side.pan.value = heard.side;
      volume.connect(side).connect(master);
      drawSound(ctx, volume, name, { seed: ++count, pitch });
      return heard;
    },
    /** Follows the player: x, y, z, yaw, and optional shelter (0 open, 1 indoors) to hush outside wind. */
    update(listener) {
      Object.assign(here, { x: listener.x, y: listener.y, z: listener.z, yaw: listener.yaw });
      if (!ctx) return;
      const shelter = listener.shelter ?? 0;
      const wanted = new Map(Object.entries(this.around));
      for (const place of this.places) {
        const far = Math.hypot(place.x - here.x, place.y - here.y, place.z - here.z);
        const raw = Math.max(0, 1 - far / place.reach) ** 2;
        const level = place.name === 'wind' ? raw * (1 - 0.85 * shelter) : raw;
        wanted.set(place.name, Math.max(level, wanted.get(place.name) ?? 0));
      }
      for (const [name, level] of wanted) {
        if (!loops.has(name)) {
          if (!level) continue;
          const volume = ctx.createGain();
          volume.gain.value = 0;
          volume.connect(master);
          drawSound(ctx, volume, name, { seed: loops.size + 1 });
          loops.set(name, volume);
        }
        loops.get(name).gain.setTargetAtTime(level, ctx.currentTime, 0.25);
      }
    },
  };
}
