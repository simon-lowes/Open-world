// Where to go and what to do, for the compass and the pause menu. Runs in Node.

import { CASTLES } from '../layout.js';
import { DEEP_GROUPS, deepDone, HOMES, towards } from './places.js';
import { DEEP, PLACES, PROMPTS, QUEST, SPEAKERS } from './words.js';

const HERE = 25; // metres: from this near a mark only says its name
const HIGH = CASTLES.find((c) => c.id === 'high');
const ROAD = { x: 388, z: -560 }; // the foot of the road up to the high castle ...
const UP = { above: 166, near: 380 }; // ... and whoever is up there is led to the lamp instead

/** The marks on the compass, as for createHud(). `keeper` is where Tallow is: a spot, or null while nobody knows. */
export function marksOf(state, player, places, keeper) {
  const mark = (id, name, at) => {
    const far = Math.hypot(at.x - player.x, at.z - player.z);
    return { id, label: far < HERE ? name : `${name}, ${10 * Math.round(far / 10)} m`, bearing: towards(player, at) };
  };
  const { stage } = state;
  if (stage === 'start') return [mark('smoke', PROMPTS.smoke, places.keeper)];
  if (stage === 'done' || stage === 'peace') return [];
  if (stage === 'deep') {
    const left = DEEP_GROUPS.filter((g) => !deepDone(state, places.homes, g));
    if (left.length) return left.map((g) => mark(g, DEEP.marks[g], places.homes.find((h) => h.group === g && !state.beaten.includes(h.id))));
    return [mark('fen', SPEAKERS.fen, places.people.find((p) => p.id === 'fen').lit)];
  }
  if (stage === 'fetch' || stage === 'set') {
    const missing = places.stones.filter((s) => !state.stones.includes(s.id));
    if (missing.length) return missing.map((s) => mark(s.id, PLACES[s.id].label, s));
    const up = player.y > UP.above && Math.hypot(player.x - HIGH.x, player.z - HIGH.z) < UP.near;
    return [up ? mark('lamp', PLACES.tower.label, places.lamp) : mark('high', PLACES.high.label, ROAD)];
  }
  return keeper ? [mark('tallow', SPEAKERS.tallow, keeper)] : [];
}

/** What there is to do: { title, text, parts }, as for the hud and the pause menu. */
export function taskOf(state, keeper) {
  const { title, before, tasks, stones } = QUEST;
  const { stage } = state;
  if (stage === 'deep') {
    const parts = DEEP_GROUPS.map((g) => ({ text: DEEP.places[g], done: deepDone(state, HOMES, g) }));
    return parts.every((p) => p.done) ? { title: DEEP.title, text: DEEP.tasks.report, parts: [] } : { title: DEEP.title, text: DEEP.tasks.clear, parts };
  }
  if (stage === 'peace') return { title: DEEP.title, text: DEEP.tasks.peace, parts: [] };
  const task = (text, parts = []) => ({ title: ['start', 'practice', 'hear'].includes(stage) ? '' : title, text, parts });
  if (stage === 'start') return task(before);
  if (stage === 'fetch' && state.stones.length < 3) return task(tasks.fetch, Object.entries(stones).map(([id, text]) => ({ text, done: state.stones.includes(id) })));
  return task({ practice: tasks.practice, hear: tasks.hear, fetch: tasks.carry, set: tasks.light, lit: keeper ? tasks.talk : tasks.lit, done: tasks.done }[stage]);
}
