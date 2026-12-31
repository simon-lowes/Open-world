// The first adventure, from the smoke below the ledge to the light on the tower: what happens when, what the player can do
// where, and what is saved. Who says what is in says.js, and the stone folk walk and fight on their own (folk.js). Nothing
// here draws or makes a sound: step() returns what happened, and `things` and `signs` say what there is to see.
// Runs in Node.

import { offMiddle, turnBetween } from '../angles.js';
import { SWING } from '../castles/lakegate.js';
import { dawn } from '../dawn.js';
import { CASTLES, FINDS, LEDGE, PEAK, TARN_VIEW } from '../layout.js';
import { createPlayer, stepPlayer } from '../player.js';
import { clamp, lerp, random, smooth } from '../world/noise.js';
import { awake, HEALTH } from './fight.js';
import { createFolk } from './folk.js';
import { createGathering } from './gathering.js';
import { DEEP_GROUPS, deepDone, dryFor, inReach, placesIn, towards } from './places.js';
import { gateSays, keeperSays, restSays, THE_TASK, yardSays } from './says.js';
import { marksOf, taskOf } from './signs.js';
import { fresh, isLit, readState } from './state.js';
import { createTalk } from './talk.js';
import { CARRIED, DEEP, EMPTY_CAMP, END, FALL, HINTS, LAMP, MEETING, PLACES, POCKETSTONES, PROMPTS, QUEST, REST, RETURN, SPEAKERS, TAKEN, YARD } from './words.js';

const rad = Math.PI / 180;

/** Metres within which the key does something. */
const REACH = { keeper: 3.4, stone: 2, lamp: 2.8, gate: 3, person: 3 };
const BUSY = 10; // metres: nobody talks while one of the stone folk is up this near
const TALK = { far: 4.2, first: 0.6, box: 0.35, nudge: 8 }; // metres until it breaks off, and seconds before a key counts
const FACE = 1.22; // metres from the ground to the eyes of the keeper, who sits
const COLD = { dark: 0.8, moved: 2.5, up: 3.3, light: 4.4, tip: 6 }; // seconds after the player went cold
const EASE = 0.8; // and those who did it strike this much less hard the next time
const FLARE = 9; // metres from a cold hearth at which it flares up
const HEARTH = { reach: 1.9, seen: 38 * rad, near: 5, tell: 10 }; // metres from the flames within which one can rest and how near to the middle of the view they have to be, and metres and seconds until the player is told about it
const RESTS = { dark: 0.9, moved: 1.4, up: 2.2, light: 3.4 }; // seconds after the player has sat down there, as for COLD
const SAFE = 30; // metres: with one of the stone folk up this near nobody rests, and where the player stands is not kept
const TOUGH = { every: 4, more: 10 }; // so many warm pebbles, so much more warmth
const LAMP_TAKES = { least: 2, most: 10 }; // seconds after it has been lit: it waits until the first of them has come up
const GATE_MOVES = { from: 1.3, to: 4.2, clear: 0.85 }; // seconds after somebody has been let in, and the share of the way at which it lets people through
const STEPS_HEARD = 20; // seconds after the lamp has taken
const BEHIND = 65 * rad; // whatever is this far from the middle of the view is not seen
const FACING = 75 * rad; // whoever is this far from the middle of the view is not talked to
const LONG_AGO = 1000; // seconds
const FELT = 8; // seconds between two complaints
const ARRIVED = { camp: 14, near: 60, bridge: 30, lake: 62, ruins: 26, waterfall: 34, high: 70, peak: 14, tarn: 45, watch: 56, arch: 22, ring: 24 }; // metres
const SITES = Object.fromEntries([...CASTLES, ...FINDS, { ...PEAK, id: 'peak' }, TARN_VIEW].filter((s) => ARRIVED[s.id]).map((s) => [s.id, s]));

const NOTHING = { strike: false, guard: false, walk: false };

const apart = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const near = (a, b, far, up = 2.5) => apart(a, b) < far && Math.abs(a.y - b.y) < up;

/**
 * `saved` is what save() has returned in an earlier visit, or null for a new game. After every tick of the player, call
 * step() with what the keys ask for: { use, choice, strike, guard, walk }. It returns what happened as a list that is used
 * again: the events of the fight, and `say`, `title`, `task`, `pockets`, `stone`, `pebble`, `fire`, `gate`, `soup`, `set`,
 * `kindled`, `lamp`, `rests`, `slept`, `falls`, `wakes` and `save`.
 */
export function createAdventure(world, saved = null, { places = placesIn(world), seed = 1 } = {}) {
  const before = readState(saved, places);
  const state = before ?? fresh();
  const { counts } = state;
  const events = [];
  const soon = []; // [{ at, act }], what happens later, by the clock
  const told = new Set(); // what is said only once in a visit
  let clock = 0;
  let talk = null;
  let held = null; // where a talk was broken off: { id, at }
  let clicked = {}; // on the buttons of the talk
  let offer = null; // what the key does: { prompt, act }
  let news = null; // the title that waits until a talk is over
  let lastTask = null;
  let settled = 0; // when the last talk was over, or the player came round by a fire, or the game went on
  let resting = null; // while the player sits at a fire: { until, t }, a time of day and seconds
  let cold = -1; // seconds since the player went cold, or -1
  let calm = false; // the one at the campfire has given up
  let kindled = -1; // seconds since the lamp has been lit, and ...
  let lit = -1; // ... since it burns
  let keeper = 'fire'; // where Tallow is: there, on the `stairs`, or on the `tower`
  const tries = { hits: 0, guards: 0, hard: 0, slab: 0 };
  let felt = -FELT;

  const hasSword = () => state.stage !== 'start';
  const hasTask = () => !['start', 'practice', 'hear'].includes(state.stage);
  const minds = (f) => hasSword() && (f.home.deep ? state.stage === 'deep' : lit < 0 && (f.group !== 'camp' || (state.stage === 'practice' && !calm)));
  const folk = createFolk(dryFor(world), { homes: places.homes, laid: places.roads, rand: random(seed), minds });
  const gathering = createGathering(folk, places);
  const { me, fight } = folk;
  const first = folk.all.find((f) => f.group === 'camp');

  // The game as it was
  me.armed = hasSword() && state.stage !== 'lit';
  me.most = me.hp = HEALTH.most + TOUGH.more * Math.floor(state.pebbles.length / TOUGH.every);
  fight.stones = state.stones.length;
  folk.lay(state.beaten);
  if (isLit(state)) {
    lit = LONG_AGO;
    keeper = 'tower';
    gathering.sitDown();
  }

  // The gate of the lake castle opens for whoever has talked to them, and for everybody once the light burns.
  const gateIs = () => (lit >= 0 ? 'open' : state.said.includes('welcome') ? 'ajar' : 'shut');
  const gate = { now: [...SWING[gateIs()]], from: null, to: gateIs(), since: GATE_MOVES.to }; // in degrees
  world.gate.set(gateIs());

  // Telling

  const emit = (what, more) => events.push({ what, ...more });
  const say = (line, who = '') => emit('say', { line, who });
  /** What Tallow calls out in the first fight. It makes sense only at once, so it does not wait for other lines. */
  const call = (line) => emit('say', { line, who: SPEAKERS.tallow, urgent: true });
  const after = (seconds, act) => soon.push({ at: clock + seconds, act });

  /** Something that is said only once: in a visit, or in a whole game if it is one of those in state.js. */
  function once(id, act, { ever = false } = {}) {
    if (told.has(id) || (ever && state.said.includes(id))) return;
    told.add(id);
    if (ever) state.said.push(id);
    act();
  }
  const hint = (id) => once(id, () => emit('say', { line: HINTS[id], who: '', hint: true }), { ever: id !== 'smoke' });

  const keeperAt = () => (keeper === 'fire' ? places.keeper : keeper === 'tower' ? places.perch : null);

  /** Shows the task when it has changed, but not over a talk. */
  function tellTask() {
    if (talk || cold >= 0 || !hasSword()) return;
    if (news) emit('title', news);
    news = null;
    const task = taskOf(state, lit < 0 || keeperAt());
    const key = `${task.title} ${task.text} ${task.parts.map((p) => p.done)}`;
    if (key === lastTask) return;
    lastTask = key;
    emit('task', { task });
  }

  // Talking

  /** Begins a talk at this spot. `face` is where to look, if there is anybody to look at. */
  function open(at, says, face = null) {
    const from = held?.id === says.id ? held.at : 0;
    talk = { ...says, spot: at, face, t: 0, shown: 0, asked: false };
    talk.run = createTalk({
      ...says, from,
      onAsk(id) {
        talk.asked = true;
        talk.chosen = id;
        if (id === 'advice') counts.advice++;
        if (id !== 'leave' && says.name === SPEAKERS.tallow && !state.asked.includes(id)) state.asked.push(id);
      },
    });
    clicked = {};
  }

  /** The player reads on, answers, or walks away. */
  function talkOn(dt, player, input) {
    const { run } = talk;
    talk.t += dt;
    talk.shown += dt;
    settled = clock;
    if (apart(player, talk.spot) > TALK.far) return close();
    const on = input.use || input.strike || clicked.next;
    const choice = input.choice || clicked.choice;
    clicked = {};
    if (talk.t < TALK.first || talk.shown < TALK.box) return;
    const { answers } = run.now;
    if (answers.length) {
      const n = choice || (on && answers.length === 1 ? 1 : 0);
      if (!n || n > answers.length) return;
      run.answer(n);
    } else if (on) run.next();
    else return;
    talk.shown = 0;
    follow();
    if (!run.now) close(true);
  }

  const atEnd = () => talk.asked || talk.run.at === talk.boxes.length - 1;

  /** What a talk brings about as soon as a box has been shown. */
  function follow() {
    if (!talk.run.now) return;
    if (talk.id === 'meeting' && atEnd() && first.act === 'sleep') folk.rouse('camp');
    if (talk.id === 'after' && (talk.asked || talk.run.at >= THE_TASK)) giveTask();
  }

  function giveTask() {
    if (state.stage !== 'practice' && state.stage !== 'hear') return;
    state.stage = 'fetch';
    news = { name: QUEST.title, under: '' };
    emit('save');
  }

  function startDeep() {
    state.stage = 'deep';
    news = { name: DEEP.title, under: '' };
    emit('save');
  }

  function close(over = false) {
    if (!talk) return;
    const { id, chosen } = talk;
    if (id === 'after') counts.more = over || atEnd() ? 0 : 1;
    held = !over && (id === 'meeting' || id === 'after') ? { id, at: talk.asked ? talk.boxes.length - 1 : talk.run.at } : null;
    talk = null;
    if (over && id === 'meeting') takeSword();
    if (over && id === 'gate') letIn();
    if (over && id === 'marrow') eat();
    if (over && id === 'rest' && chosen !== 'leave') sitDown(chosen);
    if (over && id === 'fen' && state.stage === 'done' && (chosen === 'answer 0' || chosen === 'deep')) startDeep();
    if (over && id === 'deep-end') {
      state.stage = 'peace';
      news = { name: DEEP.title, under: DEEP.end };
      emit('save');
    }
    if (over && id === 'end') {
      state.stage = 'done';
      me.armed = true;
      news = { name: QUEST.title, under: QUEST.end };
      emit('save');
    }
  }

  function takeSword() {
    state.stage = 'practice';
    me.armed = true;
    emit('sword');
    say(MEETING.sword, SPEAKERS.tallow);
    hint('strike');
    folk.rouse('camp'); // it stands there already, and now it comes
    emit('save');
  }

  function letIn() {
    state.said.push('welcome');
    emit('gate', { x: places.gate.x, z: places.gate.z });
    emit('save');
  }

  function moveGate(dt) {
    const to = gateIs();
    if (to !== gate.to) Object.assign(gate, { from: gate.now, to, since: 0 });
    if (gate.since >= GATE_MOVES.to) return;
    gate.since += dt;
    const share = smooth(GATE_MOVES.from, GATE_MOVES.to, gate.since);
    gate.now = SWING[to].map((degrees, i) => lerp(gate.from[i], degrees, share));
    if (share > GATE_MOVES.clear) world.gate.set(to);
  }

  function eat() {
    me.hp = me.most;
    emit('soup');
  }

  /** What the talk shows now, with a word for the button that goes on. */
  function showTalk() {
    if (!talk) return null;
    const { face, run } = talk;
    const { name, text, answers } = run.now;
    if (talk.id !== 'meeting' || !atEnd()) return { name, text, answers, face };
    return { name, text: talk.shown > TALK.nudge ? MEETING.nudge : text, answers, face, next: PROMPTS.sword };
  }

  // What the player can do here

  const yard = Object.fromEntries(['dark', 'lit'].map((when) => [when, places.people.map((p) => ({ id: p.id, eyes: p.eyes, ...p[when] }))]));

  /** Whom of the people in the lake castle the player has in front of them, no further away than `far` and no further to the side than `aside`. */
  function facing(player, far, aside) {
    let [who, least] = [null, aside];
    for (const p of yard[lit >= 0 ? 'lit' : 'dark']) {
      if (!near(player, p, far)) continue;
      const turn = Math.abs(turnBetween(player.yaw, towards(player, p)));
      if (turn < least) [who, least] = [p, turn];
    }
    return who;
  }

  /** Whoever there is to talk to: { at, face, says() }, or null. */
  function company(player) {
    if (folk.all.some((f) => awake(f) && near(f, player, BUSY, 6))) return null;
    const at = keeperAt();
    if (at && near(player, at, REACH.keeper)) return { at, face: { x: at.x, y: at.y + FACE, z: at.z }, says: () => keeperSays(state) };
    const who = facing(player, REACH.person, FACING);
    return who && { at: who, face: { x: who.x, y: who.y + who.eyes, z: who.z }, says: () => yardSays(state, who.id, places.homes) };
  }

  const burns = ({ id }) => !id || state.fires.includes(id);

  /** The middle of the flames that the player looks into from near by, or null. The keeper's fire is theirs until they have said what there is to do. */
  function flamesAhead(player) {
    if (!hasTask() && near(player, places.keeper, 8, 5)) return null;
    for (const h of places.hearths) {
      if (!burns(h) || !near(player, h, HEARTH.reach + h.size)) continue;
      const flames = { x: h.x, y: h.y + h.size / 2, z: h.z };
      if (offMiddle(player, flames) < HEARTH.seen) return hunted(player, SAFE) ? null : flames;
    }
    return null;
  }

  function look(player) {
    const flames = flamesAhead(player);
    const rest = flames && { prompt: PROMPTS.rest, act: () => open(flames, restSays(state)) };
    const who = company(player);
    if (who) {
      if (rest && offMiddle(player, flames) < offMiddle(player, who.face)) return rest;
      return { prompt: PROMPTS.talk, act: () => open(who.at, who.says(), who.face) };
    }
    const stone = places.stones.find((s) => !state.stones.includes(s.id) && inReach(player, s, REACH.stone));
    if (stone) return { prompt: PROMPTS.summerstone, act: () => (hasSword() ? take(stone) : say(TAKEN.bare)) };
    if (near(player, places.lamp, REACH.lamp) && kindled < 0 && lit < 0) {
      if (state.stage === 'set') return { prompt: PROMPTS.light, act: kindle };
      if (state.stage === 'fetch' && state.stones.length === 3) return { prompt: PROMPTS.set, act: setStones };
      if (!state.stones.length) once('empty', () => say(LAMP.empty), { ever: true });
      else once('some', () => say(LAMP.some), { ever: true });
    }
    if (gateIs() === 'shut' && near(player, places.gate, REACH.gate, 3)) return { prompt: PROMPTS.knock, act: () => open(places.gate, gateSays(state)) };
    return rest;
  }

  function take(stone) {
    const { id } = stone;
    state.stones.push(id);
    fight.stones = state.stones.length;
    me.hp = me.most;
    if (state.stage !== 'fetch') { // off without hearing the rest
      state.stage = 'fetch';
      counts.more = 1;
    }
    emit('stone', { id, x: stone.x, z: stone.z });
    say(TAKEN[id].line);
    if (folk.all.some((f) => f.group === id && f.act !== 'heap')) say(TAKEN[id].stirs);
    say(CARRIED[state.stones.length - 1]);
    folk.rouse(id, id === 'ruins' ? 2.5 : 0);
    emit('save');
  }

  function pocket(pebble) {
    state.pebbles.push(pebble.id);
    const many = state.pebbles.length;
    emit('pebble', { id: pebble.id, x: pebble.x, z: pebble.z });
    emit('pockets', { text: `${POCKETSTONES.many}: ${many} of ${places.pebbles.length}` });
    if (many % TOUGH.every === 0) {
      me.most += TOUGH.more;
      me.hp += TOUGH.more;
    }
    if (many === places.pebbles.length) say(POCKETSTONES.all);
    else if (many % TOUGH.every === 0) say(POCKETSTONES.tougher[many / TOUGH.every - 1]);
    else if (many === 1) say(POCKETSTONES.first);
    emit('save');
  }

  function light(fire) {
    if (state.fires.includes(fire.id)) return;
    state.fires.push(fire.id);
    emit('fire', { id: fire.id, x: fire.x, z: fire.z });
  }

  // The lamp

  function setStones() {
    state.stage = 'set';
    emit('set', { x: places.lamp.x, z: places.lamp.z });
    emit('save');
  }

  function kindle() {
    kindled = 0;
    emit('kindled', { x: places.lamp.x, z: places.lamp.z });
  }

  function burn(dt, player) {
    if (lit < 0) {
      if (kindled < 0) return;
      kindled += dt;
      if (kindled < LAMP_TAKES.least || (!gathering.arrived && kindled < LAMP_TAKES.most)) return;
      lit = 0;
      state.stage = 'lit';
      keeper = 'stairs';
      me.hp = me.most;
      Object.assign(me, { armed: false, act: 'ready', t: 0, pace: 1, asked: false });
      emit('lamp', { x: places.lamp.x, z: places.lamp.z });
      emit('save');
      return;
    }
    lit += dt;
    const { radius } = dawn(lit);
    for (const f of places.fires) if (apart(f, places.lamp) < radius) light(f);
    if (keeper === 'tower') return;
    if (folk.all.some((f) => f.group === 'high' && (f.act === 'sit' || (f.act === 'walk' && near(f, player, 2.2))))) once('past', () => say(LAMP.past));
    if (lit < STEPS_HEARD) return;
    once('steps', () => say(END.stairs, SPEAKERS.tallow));
    const { perch } = places;
    if (player.y < perch.y - 3 || Math.abs(turnBetween(player.yaw, towards(player, perch))) > BEHIND) keeper = 'tower';
  }

  // Resting at a fire

  function sitDown(until) {
    resting = { until, t: 0 };
    once('rest', () => {}, { ever: true }); // nobody has to be told any more
    emit('rests');
  }

  /** It gets dark, and when it gets light again it is another time of day. */
  function rest(dt) {
    const sat = resting.t < RESTS.moved;
    resting.t += dt;
    if (sat && resting.t >= RESTS.moved) getUp(resting.until);
    if (resting.t >= RESTS.light) resting = null;
  }

  function getUp(time) {
    state.time = time;
    me.hp = me.most;
    folk.settle();
    if (lit >= 0) { // by then everybody has come up to the lamp
      lit = Math.max(lit, LONG_AGO);
      keeper = 'tower';
      gathering.sitDown();
    }
    emit('slept');
    say(REST.up[time]);
    emit('save');
  }

  // Going cold

  function goCold() {
    close();
    cold = 0;
    counts.falls++;
    for (const f of folk.all) if (awake(f)) f.ease *= EASE;
    emit('falls');
    say(FALL.down);
  }

  /** It is dark. Then the player lies at the nearest fire. */
  function lieCold(dt, player) {
    const moved = cold >= COLD.moved;
    cold += dt;
    if (!moved && cold >= COLD.moved) wakeUp(player);
    if (cold >= COLD.light) cold = -1;
  }

  function wakeUp(player) {
    const fire = places.fires.reduce((best, f) => (apart(f, player) < apart(best, player) ? f : best));
    const { wake } = fire;
    light(fire);
    state.fire = fire.id;
    if (fire.id === 'camp') counts.here++;
    if (state.stones.length && !counts.kept) counts.kept = 1;
    Object.assign(player, createPlayer(world, wake), { yaw: wake.yaw, pitch: -0.12 });
    me.hp = me.most;
    settled = clock;
    folk.settle();
    emit('wakes', { yaw: player.yaw, pitch: player.pitch });
    say(FALL.woke[Math.min(counts.falls, FALL.woke.length) - 1]);
    const tip = FALL.tips[(counts.falls - 2) % FALL.tips.length];
    if (tip) after(COLD.tip - COLD.moved, () => say(tip));
    emit('save');
  }

  /** How dark it is after so many seconds, from 0 to 1. */
  const veil = (t, { dark, moved, light }) => (t < moved ? clamp(t / dark, 0, 1) : clamp((light - t) / (light - moved), 0, 1));
  const darkness = () => (cold >= 0 ? veil(cold, COLD) : resting ? veil(resting.t, RESTS) : 0);

  // What happens around the player

  /** The fight says what has happened, and Tallow has something to say about the first one. */
  function hear(e, player) {
    const practice = e.foe === first.id;
    switch (e.what) {
      case 'up':
        if (practice) once('raised', () => call(MEETING.fight.raised));
        if (e.move === 'wave') hint('jump');
        break;
      case 'hurt':
        close();
        if (practice) {
          once('hurt', () => call(MEETING.fight.hit));
          hint('guard');
        }
        break;
      case 'stopped':
        if (++tries.guards === 3) hint('timed');
        break;
      case 'hit':
        if (practice && ++tries.hits === 2) hint('guard');
        if (!e.soft) {
          const foe = folk.all.find((f) => f.id === e.foe);
          if (foe?.k.slab) {
            if (++tries.slab === 2) hint('slab');
          } else if (++tries.hard === 4) hint('open');
        }
        break;
      case 'crumble': case 'sinks':
        if (!state.beaten.includes(e.foe)) state.beaten.push(e.foe);
        if (practice && state.stage === 'practice') {
          state.stage = 'hear';
          call(MEETING.done);
        }
        if (state.stage === 'deep') {
          const fallen = folk.all.find((f) => f.id === e.foe);
          if (fallen?.home.deep && deepDone(state, places.homes, fallen.group)) {
            once(fallen.group, () => say(DEEP.settled[fallen.group]), { ever: true });
            if (DEEP_GROUPS.every((g) => deepDone(state, places.homes, g))) once('all-deep', () => say(DEEP.back));
          }
        }
        emit('save');
        break;
      case 'touch':
        if (practice) calm = false; // it had given up, and somebody has struck it all the same
        else if (keeper === 'tower' && apart(player, places.perch) < 15) complain(END.struck);
        break;
      case 'swing': {
        if (folk.all.some((f) => awake(f) && near(f, player, 4))) break;
        const at = keeperAt();
        const who = facing(player, 2.6, 50 * rad);
        if (at && near(player, at, 2.6) && Math.abs(turnBetween(player.yaw, towards(player, at))) < 50 * rad) complain(keeper === 'tower' ? END.struck : RETURN.struck);
        else if (who) complain(YARD[who.id].struck, SPEAKERS[who.id]);
        break;
      }
    }
  }

  function complain(line, who = SPEAKERS.tallow) {
    if (clock - felt < FELT) return;
    felt = clock;
    say(line, who);
  }

  function lookAround(player) {
    for (const p of places.pebbles) if (!state.pebbles.includes(p.id) && inReach(player, p, p.reach)) pocket(p);
    for (const f of places.fires) {
      if (!hasSword() || !near(player, f, FLARE, 4)) continue;
      light(f);
      state.fire = f.id;
    }
    for (const [id, site] of Object.entries(SITES)) if (apart(player, site) < ARRIVED[id]) arrive(id);
    if (near(player, places.lamp, 8, 3)) arrive('tower');
    if (state.stage === 'fetch' && state.stones.length === 3) {
      if (near(player, places.court, 16, 3)) once('court', () => say(LAMP.court), { ever: true });
      if (gathering.climbing) once('stairs', () => say(LAMP.stairs), { ever: true });
    }
    if (state.stage === 'practice' && first.act === 'home') calm = true;
    if (keeper !== 'fire' && near(player, places.keeper, 12, 5)) once('camp', () => say(EMPTY_CAMP), { ever: true });
    if (hasTask() && clock > settled + HEARTH.tell && !state.said.includes('rest') && places.hearths.some((h) => burns(h) && near(player, h, HEARTH.near)) && !hunted(player, SAFE)) hint('rest');
    if (!hasSword()) {
      if (clock > 12 && apart(player, LEDGE) < 40) hint('smoke');
      return;
    }
    if (lit >= 0 && state.stage !== 'deep') return;
    if (player.speed > 3 && folk.all.some((f) => f.act === 'sleep' && minds(f) && f.group !== 'camp' && apart(f, player) > 14 && near(f, player, 34, 4))) hint('soft');
    if (me.hp < 40 && !state.said.includes('water') && folk.all.some((f) => awake(f) && near(f, player, 12, 4)) && waterNear(player)) hint('water');
  }

  function arrive(id) {
    if (state.places.includes(id)) return;
    state.places.push(id);
    const { label, line, open: welcome = line } = PLACES[id];
    if (line) emit('title', { name: label, under: lit >= 0 ? welcome : line });
  }

  function waterNear({ x, z }) {
    for (let i = 0; i < 36; i++) {
      const [far, turn] = [10 * (1 + (i % 3)), (i * Math.PI) / 18];
      const [px, pz] = [x + far * Math.sin(turn), z + far * Math.cos(turn)];
      if (world.waterAt(px, pz) > world.heightAt(px, pz) + 0.3) return true;
    }
    return false;
  }

  const hunted = (player, far) => folk.all.some((f) => awake(f) && near(f, player, far, 12));

  const signs = { marks: [], prompt: null, talk: null, warmth: me.hp, most: me.most, danger: false, stones: 0, dark: 0, task: taskOf(state, lit < 0 || keeperAt()) };

  function show(player) {
    offer = talk || resting || cold >= 0 ? null : look(player);
    Object.assign(signs, {
      marks: marksOf(state, player, places, keeperAt()),
      prompt: offer?.prompt ?? null,
      talk: showTalk(),
      warmth: Math.max(0, me.hp), most: me.most,
      danger: hunted(player, 40),
      stones: state.stage === 'fetch' ? state.stones.length : 0,
      dark: darkness(),
      task: taskOf(state, lit < 0 || keeperAt()),
    });
  }

  /** Where to begin: where the player stood, if it still holds, or beside the last fire. */
  function begin() {
    const { wake } = places.fires.find((f) => f.id === state.fire);
    const { place } = state;
    if (!place) return { ...wake, pitch: -0.12 };
    const player = Object.assign(createPlayer(world, place), { x: place.x, y: place.y, z: place.z });
    for (let i = 0; i < 60; i++) stepPlayer(player, { forward: 0, right: 0, sprint: false, walk: false, jump: false }, 1 / 60, world);
    return Math.hypot(player.x - place.x, player.y - place.y, player.z - place.z) < 0.3 ? place : { ...wake, pitch: -0.12 };
  }

  return {
    folk, places, signs,
    /** Where a saved game goes on: { x, y, z, yaw, pitch }, or null for a new one. */
    start: before ? begin() : null,

    /** Seconds since the lamp burns, or -1. */
    get lit() {
      return lit;
    },
    /**
     * What to draw: what has been taken, which fires burn, and where the sword, the keeper and the lamp's stones are. How many
     * degrees the two leaves of the lake castle's gate stand open, and in which of their places the people there are. And
     * where the player has been.
     */
    get things() {
      return {
        stones: state.stones, pebbles: state.pebbles, fires: state.fires, places: state.places, time: state.time, keeper,
        gate: gate.now, people: lit >= 0 ? 'lit' : 'dark',
        sword: !hasSword() ? 'fire' : state.stage === 'lit' ? 'down' : 'hand',
        lamp: lit >= 0 ? 'lit' : kindled >= 0 ? 'kindled' : state.stage === 'set' ? 'set' : 'empty',
      };
    },

    /** What the keys ask the feet for: less while the sword is busy, and nothing while the player lies in the dark or sits at a fire. */
    feet(input) {
      const wish = folk.feet(input);
      if ((cold >= 0 && cold < COLD.up) || resting?.t < RESTS.up) Object.assign(wish, { forward: 0, right: 0, jump: false });
      return wish;
    },

    step(dt, player, input) {
      events.length = 0;
      clock += dt;
      for (const later of soon.splice(0)) if (later.at > clock) soon.push(later);
        else later.act();
      if (cold >= 0) lieCold(dt, player);
      else if (resting) rest(dt);
      else {
        const talking = talk !== null;
        if (talking) talkOn(dt, player, input);
        else if (input.use && offer) offer.act();
        const happened = folk.step(dt, player, talking || talk ? NOTHING : input);
        for (const e of happened) events.push(e);
        for (const e of happened) hear(e, player);
        gathering.step(dt, player, hasSword() ? state.stones.length : 0, lit);
        if (me.hp <= 0) goCold();
        else lookAround(player);
        burn(dt, player);
        moveGate(dt);
      }
      tellTask();
      show(player);
      return events;
    },

    /** Somebody clicks on the button of the talk that goes on, or on an answer, counted from 1. */
    next() {
      clicked.next = true;
    },
    answer(n) {
      clicked.choice = n;
    },

    /** The player has been put somewhere else: whoever was up stays behind, and nobody goes on talking. */
    jumped() {
      close();
      resting = null;
      soon.length = 0;
      folk.settle();
      if (state.stage === 'practice') calm = true;
    },

    /** The game as plain data, or null as long as there is nothing worth keeping. */
    save(player) {
      if (!hasSword()) return null;
      const { x, y, z, yaw, pitch } = player;
      const safe = cold < 0 && player.grounded && !hunted(player, SAFE);
      return { ...JSON.parse(JSON.stringify(state)), place: safe ? { x, y, z, yaw, pitch } : null };
    },
  };
}
