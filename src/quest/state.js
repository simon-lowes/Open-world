// How far the adventure has come: plain data, which is also what a saved game holds. Runs in Node.

import { PEOPLE } from '../castles/people.js';
import { START, TIMES } from '../times.js';

/** In this order. `practice`: has the sword. `hear`: the keeper has more to say. `set`: the stones lie in the lamp. */
export const STAGES = ['start', 'practice', 'hear', 'fetch', 'set', 'lit', 'done', 'deep', 'peace'];

/** What is told only once, and the questions that make a difference later. Never use one of these names for something else. */
const SAID = ['soup', 'carrying', 'none', 'one', 'two', 'three', 'pockets', 'empty', 'some', 'court', 'stairs', 'camp', 'soft', 'timed', 'open', 'jump', 'water', 'guard', 'welcome', 'boil', 'warm', 'rest', 'thaw', 'slab', 'hollow', 'gorge', 'crags', 'cleared'];
const ASKED = ['you', 'known', 'why', 'where', 'advice', 'soup', 'plenty'];
const PLACES = ['camp', 'near', 'bridge', 'lake', 'ruins', 'waterfall', 'high', 'tower', 'peak', 'tarn', 'watch', 'arch', 'ring'];

const FAR = 5000; // metres: nothing of the world is further out than this

export const isLit = ({ stage }) => ['lit', 'done', 'deep', 'peace'].includes(stage);
/** By this name it is counted how often the player has talked to one of the people in the lake castle, before the light and after it. */
export const talksWith = (id, lit) => (lit ? `${id} lit` : id);
const talks = Object.fromEntries(PEOPLE.flatMap(({ id }) => [[talksWith(id, false), 0], [talksWith(id, true), 0]]));

export const fresh = () => ({
  version: 1, // of this list
  stage: 'start',
  stones: [], pebbles: [], // taken, by their ids
  beaten: [], // the stone folk that lie down
  fires: ['camp'], // that burn
  places: [], // where the player has been
  asked: [], said: [],
  // falls: how often the player went cold, `here` at the campfire, and how many of those the keeper has `told` about.
  // kept: 1 after a fall with a summerstone, 2 once the keeper has said something about it. more: the keeper had not finished.
  // lake: knocks at the gate of the lake castle.
  counts: { falls: 0, here: 0, told: 0, kept: 0, more: 0, advice: 0, later: 0, peace: 0, lake: 0, ...talks },
  fire: 'camp', // the last one that the player sat at
  place: null, // where the player stood: { x, y, z, yaw, pitch }
  time: START, // of day: one of TIMES in src/times.js
});

const known = (list, ids) => (Array.isArray(list) ? [...new Set(list)].filter((id) => ids.includes(id)) : []);

/** Reads a saved game, field by field, and believes only what makes sense. Returns null when there is nothing to go on with. */
export function readState(saved, places) {
  if (saved?.version !== 1 || !STAGES.includes(saved.stage) || saved.stage === 'start') return null;
  const state = fresh();
  const all = (things) => things.map((t) => t.id);
  state.stage = saved.stage;
  state.stones = known(saved.stones, all(places.stones));
  if (state.stones.length < 3 && STAGES.indexOf(state.stage) > 3) state.stage = 'fetch';
  state.pebbles = known(saved.pebbles, all(places.pebbles));
  state.beaten = known(saved.beaten, all(places.homes));
  state.fires = [...new Set(['camp', ...known(saved.fires, all(places.fires))])];
  state.places = known(saved.places, PLACES);
  state.asked = known(saved.asked, ASKED);
  state.said = known(saved.said, SAID);
  for (const key of Object.keys(state.counts)) {
    const n = saved.counts?.[key];
    if (Number.isSafeInteger(n) && n > 0) state.counts[key] = n;
  }
  if (state.fires.includes(saved.fire)) state.fire = saved.fire;
  if (typeof saved.time === 'string' && Object.hasOwn(TIMES, saved.time)) state.time = saved.time;
  const p = saved.place;
  if (p && ['x', 'y', 'z', 'yaw', 'pitch'].every((k) => Number.isFinite(p[k]) && Math.abs(p[k]) < FAR)) state.place = { x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch };
  return state;
}
