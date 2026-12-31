// What the keeper says when they are talked to, and the people in the lake castle: which words of words.js, by how far the
// adventure has come. Asking changes the state, so that nobody says the same thing twice. Runs in Node.

import { DEEP_GROUPS, deepDone, HOMES, PEBBLES } from './places.js';
import { isLit, talksWith } from './state.js';
import { TIMES } from '../times.js';
import { DEEP, END, GATE, MEETING, REST, RETURN, SPEAKERS, YARD } from './words.js';

/** The box of MEETING.after that tells the player what to do. */
export const THE_TASK = 3;

const turnOf = (list, count) => list[count % list.length];

/** Once: true the first time, and never again. */
function first(state, id) {
  if (state.said.includes(id)) return false;
  state.said.push(id);
  return true;
}

const ask = (id, { ask: words, say }, more = {}) => ({ id, ask: words, say, ...more });
const leave = (words) => ask('leave', words, { last: true });

/** @returns { id, name, boxes, questions }, as for createTalk(). Talks with the same `id` go on where they were broken off. */
export function keeperSays(state) {
  const { stage } = state;
  const say = (id, boxes, questions = []) => ({ id, name: SPEAKERS.tallow, boxes, questions });
  if (stage === 'start') return say('meeting', [state.places.some((p) => p !== 'camp') ? MEETING.open.been : MEETING.open.plain, ...MEETING.before]);
  if (stage === 'practice' || stage === 'hear' || state.counts.more) {
    const { you, known, why } = MEETING.questions;
    return say('after', MEETING.after, [ask('you', you), ask('known', known), ask('why', why), leave(MEETING.leave)]);
  }
  if (stage === 'lit') return say('end', END.order.flatMap((part) => END[part === 'confess' && state.asked.includes('why') ? 'asked' : part]));
  if (['done', 'deep', 'peace'].includes(stage)) {
    if (stage === 'peace' && first(state, 'cleared')) return say('later', [DEEP.tallow]);
    if (state.pebbles.length === PEBBLES.length && first(state, 'pockets')) return say('later', [END.pockets]);
    return say('later', [turnOf(END.later, state.counts.later++)]);
  }
  return say('return', [...comingBack(state), ...greeting(state)], questions(state));
}

/** They have carried the player in since the last talk. */
function comingBack({ counts }) {
  const boxes = [];
  if (counts.here > counts.told) {
    const line = RETURN.carried[counts.told];
    if (line) boxes.push(line);
    counts.told = counts.here;
  }
  if (counts.kept === 1) {
    boxes.push(...RETURN.kept);
    counts.kept = 2;
  }
  return boxes;
}

function greeting(state) {
  const many = ['none', 'one', 'two', 'three'][state.stones.length];
  const words = RETURN[many];
  if (!first(state, many)) return words.again;
  return many === 'none' && state.places.some((p) => ['bridge', 'ruins', 'waterfall'].includes(p)) ? words.been : words.first;
}

function questions(state) {
  const { where, advice, why, soup, plenty } = RETURN.questions;
  const missing = ['bridge', 'ruins', 'waterfall'].filter((id) => !state.stones.includes(id));
  const list = [
    ask('where', { ask: where.ask, say: missing.length ? missing.flatMap((id) => where.say[id]) : where.say.tower }),
    ask('advice', { ask: advice.ask, say: [turnOf(advice.say, state.counts.advice)] }),
    ask('why', state.asked.includes('why') ? why : { ask: why.ask, say: MEETING.questions.why.say }),
  ];
  if (state.said.includes('soup')) {
    if (!state.asked.includes('plenty')) list.push(ask('plenty', plenty));
  } else if (!state.asked.includes('soup')) list.push(ask('soup', soup));
  return [...list, leave(RETURN.leave)];
}

const carries = ({ stage, stones }) => stage === 'fetch' && stones.length > 0;
/** Two answers, or more, that end the talk with some boxes of their own and then the `rest`. */
const either = (answers, rest) => answers.map((a, i) => ask(`answer ${i}`, { ask: a.ask, say: [...a.say, ...rest] }, { last: true }));

/** Beside a fire: until when the player rests. The times come in the order in which they will, and each answer is the id of one, or `leave`. */
export function restSays({ time }) {
  const all = Object.keys(TIMES);
  const now = all.indexOf(time);
  const until = (id, words) => ask(id, { ask: words, say: [] }, { last: true });
  const coming = [...all.slice(now + 1), ...all.slice(0, now)].map((id) => until(id, REST.until[id]));
  return { id: 'rest', name: '', boxes: [REST.ask], questions: [...coming, until('leave', REST.leave)] };
}

/** Behind the shut gate of the lake castle. */
export function gateSays(state) {
  const say = (boxes, questions = []) => ({ id: 'gate', name: SPEAKERS.gate, boxes, questions });
  const rest = carries(state) ? GATE.carrying : GATE.hand;
  return state.counts.lake++ ? say([GATE.again, ...rest]) : say(GATE.first, either(GATE.answers, rest));
}

/** What a saved game remembers when they have said how warm the player is. */
const WARM = { marrow: 'boil', pip: 'warm', bracken: 'thaw' };

/** One of the people inside. */
export function yardSays(state, id, homes = HOMES) {
  const say = (boxes, questions = []) => ({ id, name: SPEAKERS[id], boxes, questions });
  if (id === 'fen' && state.stage === 'peace') return say([turnOf(DEEP.after, state.counts.peace++)]);
  if (id === 'fen' && state.stage === 'deep') {
    const left = DEEP_GROUPS.filter((g) => !deepDone(state, homes, g));
    if (!left.length) return { id: 'deep-end', name: SPEAKERS.fen, boxes: DEEP.done, questions: [] };
    return say([DEEP.left[DEEP_GROUPS.length - left.length]], [ask('where', { ask: DEEP.where.ask, say: left.map((g) => DEEP.where.say[g]) }), leave({ ask: DEEP.leave, say: [] })]);
  }
  const words = YARD[id][isLit(state) ? 'lit' : 'dark'];
  const before = state.counts[talksWith(id, isLit(state))]++;
  const met = state.stage !== 'start';
  const about = !met ? (words.unmet ?? []) : words.tallow && first(state, 'soup') ? words.tallow : [];
  if (!before) return words.answers ? say(words.first, either(words.answers, about)) : say([...words.first, ...about]);
  if (met && about.length) return say(about);
  if (words.warm && carries(state) && first(state, WARM[id])) return say(words.warm);
  if (id === 'fen' && state.stage === 'done') {
    return say([turnOf(words.again, before - 1)], [ask('deep', DEEP.offer, { last: true }), leave({ ask: DEEP.later, say: [] })]);
  }
  return say([turnOf(words.again, before - 1)]);
}
