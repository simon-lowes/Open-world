// The weather: a clear valley most of the time, and now and then mist or rain. It turns slowly while the player walks about,
// and at once when they sleep at a fire. Runs in Node.
//
// It changes only what there is to see and to hear. src/daylight.js makes light of it, and src/rain.js lets the rain fall.

import { random, smooth } from './world/noise.js';

/** How much mist and how much rain there is in each kind of weather, from 0 to 1. */
export const WEATHERS = {
  clear: { mist: 0, rain: 0 },
  mist: { mist: 1, rain: 0 },
  rain: { mist: 0.3, rain: 1 },
};

const FIRST = [190, 270]; // seconds for which the valley is clear when the game opens: at least, and at most
const LASTS = { clear: [300, 480], mist: [150, 250], rain: [150, 230] }; // the same for every kind of weather after that
const TURNS = 45; // seconds until all of the mist or the rain has come, or gone
const AFTER_RAIN = 0.4; // how often mist rises from the wet valley when the rain is over
const AFTER_SLEEP = 0.45; // how often it is clear when the player wakes up

const kindOf = (id) => (Object.hasOwn(WEATHERS, id) ? id : null);
const nearer = (now, goal, most) => now + Math.max(-most, Math.min(most, goal - now));

/** @param seed a number. Another one gives other weather. */
export function createWeather({ seed }) {
  const chance = random(seed);
  const between = ([least, most]) => least + (most - least) * chance();
  const now = { ...WEATHERS.clear };
  let kind = 'clear'; // what it is, or is turning into
  let left = between(FIRST); // seconds until it turns again
  let last = chance() < 0.5 ? 'mist' : 'rain'; // which of the two there was the last time: they take turns
  let chosen = null;
  let hadToBeClear = false;

  function turn(into, long = between(LASTS[into])) {
    kind = into;
    left = long;
    if (into !== 'clear') last = into;
  }
  const other = () => (last === 'mist' ? 'rain' : 'mist');
  const jump = () => Object.assign(now, WEATHERS[kind]);

  return {
    get kind() {
      return kind;
    },
    get mist() {
      return now.mist;
    },
    get rain() {
      return now.rain;
    },
    /** The kind that the player wants to stay, or null. */
    get chosen() {
      return chosen;
    },

    /**
     * Goes on by `dt` seconds. While `clear` holds, there is neither mist nor rain. What the player has chosen before that
     * ends then as well, since they cannot know what they would miss. They may choose again.
     */
    step(dt, clear = false) {
      if (clear && !hadToBeClear && chosen !== 'clear') chosen = null;
      hadToBeClear = clear;
      if (chosen) return;
      left -= dt;
      if (clear) {
        if (kind !== 'clear') turn('clear');
        left = Math.max(left, FIRST[0]);
      } else if (left <= 0) turn(kind === 'clear' || (kind === 'rain' && chance() < AFTER_RAIN) ? other() : 'clear');
      for (const what of Object.keys(now)) now[what] = nearer(now[what], WEATHERS[kind][what], dt / TURNS);
    },

    /** The player has slept. */
    rest(clear = false) {
      if (chosen) return;
      turn(clear || chance() < AFTER_SLEEP ? 'clear' : other());
      jump();
    },

    /** Another game begins. */
    begin() {
      if (chosen) return;
      turn('clear', between(FIRST));
      jump();
    },

    /** The player wants this kind from now on, or, with anything else, whatever comes. */
    choose(id) {
      chosen = kindOf(id);
      if (!chosen) return;
      turn(chosen);
      jump();
    },
  };
}

/** How hard it pours, from 0 to 1. The clouds come first and the drops follow, and at the end the drops stop first. */
export const falling = (rain) => smooth(0.4, 1, rain);

const CLEAR_AFTER = 240; // seconds after the lamp is lit

/** Nothing may hide the valley in the last part of the adventure: from the third stone until some time after the lamp is lit. */
export const staysClear = ({ things, lit }) => things.stones.length === 3 && !(lit > CLEAR_AFTER);

/**
 * The mist lies on the bottom of the valley: `thick` is how much of it there is per metre at the height `valley`, and it
 * thins over `thins` metres on the way up. `uneven` is how much thicker or thinner the banks are that drift through it.
 */
export const MIST = { valley: 130, thick: 0.009, thins: 14, uneven: 0.5, seen: 140 };

/**
 * How thick it is for somebody whose eyes are at this height. From above it looks like a white lake, but whoever stands in it
 * has to find the way, and sees for `seen` metres.
 */
export const mistAt = (eye) => Math.min(MIST.thick, Math.exp((eye - MIST.valley) / MIST.thins) / MIST.seen);
