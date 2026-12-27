// What the keeper says when they are talked to, and the voice behind the lake castle's gate: which words of words.js, by how
// far the adventure has come. Asking changes the state, so that nobody says the same thing twice. Runs in Node.

import { END, GATE, MEETING, RETURN, SPEAKERS } from './words.js';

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
  if (stage === 'done') {
    if (state.pebbles.length === 24 && first(state, 'pockets')) return say('later', [END.pockets]);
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

/** Behind the shut gate. */
export function gateSays(state) {
  const { dark, lit } = GATE;
  const say = (boxes, questions = []) => ({ id: 'gate', name: SPEAKERS.gate, boxes, questions });
  const { counts } = state;
  const visit = counts.lake++;
  if (state.stage === 'lit' || state.stage === 'done') {
    const thanked = counts.thanks++;
    return say(thanked ? [turnOf(lit.again, thanked - 1)] : lit.first);
  }
  const met = state.stage !== 'start';
  const soup = met && first(state, 'soup') ? dark.soup : [];
  if (!visit) {
    const rest = [...dark.then, ...(met ? soup : dark.unmet)];
    return say(dark.first, dark.answers.map((a, i) => ask(`answer ${i}`, { ask: a.ask, say: [...a.say, ...rest] }, { last: true })));
  }
  if (state.stones.length && first(state, 'carrying')) return say([...dark.carrying, ...soup]);
  return say([...dark.again, ...soup]);
}
