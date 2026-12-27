// The signs on the screen while playing: which way things lie, what the key does, who says what, and how warm the player
// still is. The markup is in index.html. Nothing here knows the story: the game says what to show, and this shows it.
//
// Time passes here only through update(), so whatever is on the screen waits while the game is paused.

import { turnBetween } from './angles.js';

const REACH = 75; // degrees from the middle of the compass to its ends
const NAMED = 7; // degrees: a mark this close to the middle is named
const POINTS = ['N', 'E', 'S', 'W'];
const COLD_BELOW = 0.65; // the share of all warmth below which frost creeps in
const HINT = 5.5; // seconds a hint stays at least, because nobody waits for one
const deg = 180 / Math.PI;

const $ = (selector) => document.querySelector(selector);

/** How long it takes to read this, in seconds. */
const reading = (text) => 1.5 + 0.32 * text.split(/\s+/).length;

/** @returns { update(seconds, state), say(line, who, { urgent }), hint(text), title(name, under), task(task), pockets(text), blow(from), warn(from, seconds), hush() } */
export function createHud({ onAnswer = () => {}, onNext = () => {} } = {}) {
  const parts = Object.fromEntries(
    ['compass', 'prompt', 'talk', 'line', 'tip', 'title', 'task', 'warmth', 'carried', 'pockets', 'cold', 'blow', 'warn', 'dark'].map((name) => [name, $(`.playing .${name}`)]),
  );
  const show = (el, seen) => el.classList.toggle('seen', Boolean(seen));

  /** Calls `write` only when `value` is not the same as last time, because every change on a page costs time. */
  const last = new Map();
  function when(name, value, write) {
    if (last.get(name) === value) return;
    last.set(name, value);
    write(value);
  }

  // The compass: a strip of letters that slides by, and marks that slide on top of it

  const points = parts.compass.querySelector('.points');
  points.replaceChildren(...Array.from({ length: 24 }, (_, i) => {
    const heading = (i - 12) * 45;
    const point = document.createElement('span');
    point.textContent = heading % 90 ? '' : POINTS[(((heading / 90) % 4) + 4) % 4];
    point.style.setProperty('--at', heading);
    return point;
  }));
  const marks = new Map();

  function turnCompass(yaw, wanted = []) {
    const heading = ((((-yaw * deg) % 360) + 540) % 360) - 180;
    when('heading', Math.round(heading * 20) / 20, (at) => points.style.setProperty('--turn', -at));
    for (const [id, mark] of marks) {
      if (wanted.some((w) => w.id === id)) continue;
      mark.remove();
      marks.delete(id);
    }
    let name = '';
    let nearest = NAMED;
    for (const { id, label, bearing } of wanted) {
      if (!marks.has(id)) {
        const mark = Object.assign(document.createElement('i'), { className: 'mark' });
        marks.set(id, mark);
        parts.compass.append(mark);
      }
      const right = -turnBetween(yaw, bearing) * deg;
      const at = Math.max(-REACH, Math.min(REACH, right));
      when(`mark ${id}`, Math.round(at * 20) / 20, (x) => marks.get(id).style.setProperty('--at', x));
      marks.get(id).classList.toggle('beyond', at !== right);
      if (Math.abs(right) < nearest) [name, nearest] = [label, Math.abs(right)];
    }
    when('name', name, () => {
      const el = parts.compass.querySelector('.name');
      if (name) el.textContent = name;
      show(el, name);
    });
  }

  // Talking

  const answers = parts.talk.querySelector('.answers');
  const next = parts.talk.querySelector('.next');
  next.addEventListener('click', () => onNext());

  function talk(now) {
    show(parts.talk, now);
    if (!now) return last.delete('talk');
    when('talk', [now.name, now.text, now.next, ...now.answers].join('\n'), () => {
      parts.talk.querySelector('.who').textContent = now.name;
      parts.talk.querySelector('.words').textContent = now.text;
      answers.replaceChildren(...now.answers.map((text, i) => {
        const button = Object.assign(document.createElement('button'), { type: 'button' });
        button.append(Object.assign(document.createElement('kbd'), { textContent: i + 1 }), ` ${text}`);
        button.addEventListener('click', () => onAnswer(i + 1));
        const item = document.createElement('li');
        item.append(button);
        return item;
      }));
      next.querySelector('span').textContent = now.next ?? 'Go on';
      show(answers, now.answers.length);
      show(next, !now.answers.length);
    });
  }

  // Words that come one after the other, each for as long as it takes to read: what is said, and how to play

  function row(el, write, least = 0) {
    let waiting = []; // [{ text, who }]
    let left = 0; // seconds of the one that shows
    let pause = 0;
    return {
      add: (words) => waiting.push(words),
      /** Shows this now. What the same person still had to say is out of date. */
      cutIn(words) {
        waiting = [words, ...waiting.filter((w) => w.who !== words.who)];
        left = pause = 0;
      },
      drop() {
        waiting = [];
        left = 0;
      },
      pass(dt, quiet) {
        if (left > 0) {
          left -= dt;
          if (left <= 0) pause = 0.4;
        } else if (pause > 0) {
          pause -= dt;
        } else if (waiting.length && quiet) {
          const words = waiting.shift();
          write(words);
          left = Math.max(least, reading(words.text));
        }
        show(el, left > 0 && quiet);
      },
    };
  }
  const lines = row(parts.line, ({ text, who }) => {
    parts.line.querySelector('.who').textContent = who;
    parts.line.querySelector('.words').textContent = text;
  });
  const hints = row(parts.tip, ({ text }) => (parts.tip.textContent = text), HINT);

  // Things that show for a while: the name of a place, a new task, how many pocketstones, a warning

  const left = { title: 0, task: 0, pockets: 0, warmth: 0, blow: 0, warn: 0 }; // seconds

  function passTime(dt, quiet) {
    lines.pass(dt, quiet);
    hints.pass(dt, quiet);
    for (const name of ['title', 'task', 'pockets', 'warn']) {
      left[name] -= dt;
      show(parts[name], left[name] > 0);
    }
  }

  // Warmth

  function warm(dt, { warmth = 100, most = 100, danger = false }) {
    if (warmth < most || danger) left.warmth = 3;
    left.warmth -= dt;
    show(parts.warmth, left.warmth > 0);
    when('warmth', `${Math.ceil(warmth)} ${most}`, () => {
      parts.warmth.style.setProperty('--most', most);
      parts.warmth.style.setProperty('--left', Math.max(0, warmth / most));
    });
    const cold = Math.max(0, 1 - warmth / most / COLD_BELOW);
    when('cold', Math.round(50 * cold) / 50, (much) => {
      parts.cold.style.opacity = 0.9 * much;
      show(parts.cold, much);
    });
    left.blow -= dt;
    const flash = Math.max(0, left.blow / 0.7);
    when('blow', Math.round(20 * flash) / 20, (much) => {
      parts.blow.style.opacity = much;
      show(parts.blow, much);
    });
  }

  return {
    update(dt, state) {
      turnCompass(state.yaw, state.marks);
      talk(state.talk);
      when('prompt', state.talk ? null : state.prompt ?? null, (what) => {
        if (what) parts.prompt.querySelector('span').textContent = what;
        show(parts.prompt, what);
      });
      passTime(dt, !state.talk);
      warm(dt, state);
      when('dark', Math.round(50 * (state.dark ?? 0)) / 50, (much) => {
        parts.dark.style.opacity = much;
        show(parts.dark, much);
      });
      when('stones', state.stones ?? 0, (many) => {
        parts.carried.querySelectorAll('i').forEach((stone, i) => stone.classList.toggle('full', i < many));
        show(parts.carried, many);
      });
    },

    /**
     * Adds a line, which somebody may say. It shows when the ones before it have been read, and when nobody talks. An
     * `urgent` one makes sense only now, so it does not wait for the others.
     */
    say(line, who = '', { urgent = false } = {}) {
      (urgent ? lines.cutIn : lines.add)({ text: line, who });
    },

    /** Says how something is done. It has a place of its own, so that it can be read while somebody says something. */
    hint: (text) => hints.add({ text }),

    title(name, under = '') {
      parts.title.querySelector('.name').textContent = name;
      parts.title.querySelector('.under').textContent = under;
      left.title = under ? 2 + reading(under) : 3;
    },

    /** { title, text, parts: [{ text, done }] } */
    task(task) {
      writeTask(parts.task, task);
      left.task = 3 + reading(`${task.text} ${(task.parts ?? []).map((p) => p.text).join(' ')}`);
    },

    pockets(text) {
      parts.pockets.textContent = text;
      left.pockets = 4;
    },

    /** A blow that came from this side: 0 is ahead, and the left counts up. */
    blow(from) {
      parts.blow.style.backgroundImage = edge(from, '206 230 244', 0.75, 34);
      left.blow = 0.7;
    },

    /** A blow that is about to come from this side, where the player does not look, in so many seconds. */
    warn(from, seconds) {
      parts.warn.style.backgroundImage = edge(from, '245 158 46', 0.85, 24);
      left.warn = seconds;
    },

    /** Drops every line that waits, and whatever else would only make sense where the player was. */
    hush() {
      lines.drop();
      hints.drop();
      for (const name of Object.keys(left)) left[name] = 0;
    },
  };
}

/** A colour that comes in from one side, and is gone after so many hundredths of the way. */
const edge = (from, color, strong, far) => `linear-gradient(${Math.round((((180 - from * deg) % 360) + 360) % 360)}deg, rgb(${color} / ${strong}), rgb(${color} / 0) ${far}%)`;

/** Writes a task into an element: its title, its text, and its parts with a tick at those that are done. */
export function writeTask(el, { title, text, parts = [] }) {
  el.querySelector('.over').textContent = title;
  el.querySelector('.what').textContent = text;
  el.querySelector('ul').replaceChildren(...parts.map((part) => Object.assign(document.createElement('li'), { textContent: part.text, className: part.done ? 'done' : '' })));
}
