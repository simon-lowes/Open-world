// Checks on every word of the adventure: plain data, short enough for the box, and in one voice.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import * as words from '../src/quest/words.js';

const LONGEST = 150; // characters that fit on two lines of the box

/** Every text with its place: [['MEETING.before.0', 'I keep the light ...'], ...]. */
const all = [];
const collect = (value, path) => {
  if (typeof value === 'string') all.push([path, value]);
  else if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) collect(v, `${path}.${k}`);
  else assert.fail(`${path} is no text: ${value}`);
};
for (const [name, value] of Object.entries(words)) collect(value, name);

const without = (pattern, why) => {
  for (const [path, text] of all) assert.ok(!pattern.test(text), `${why} in ${path}: ${text}`);
};

describe('the words of the adventure', () => {
  it('fit into the box', () => {
    assert.ok(all.length > 150, `only ${all.length} texts`);
    for (const [path, text] of all) assert.ok(text.length <= LONGEST, `${path} has ${text.length} characters`);
  });

  it('are set properly', () => {
    without(/[—–]/, 'a dash');
    without(/['"]/, 'a straight quote');
    without(/\s{2,}|^\s|\s$/, 'a stray space');
  });

  it('say nothing about what the keeper is, and keep to the plain way everybody talks here', () => {
    without(/\b(he|she|him|her|his|hers|himself|herself|man|woman|boy|girl|sir|lady|lad|lass)\b/i, 'a word for a man or a woman');
    without(/!/, 'an exclamation mark');
    without(/\b(thee|thou|thy|ye|hath|doth|aye|nay|m’lord|traveller|traveler|hero|chosen|destiny|quest|adventurer)\b/i, 'an old-timey word');
  });

  it('are true in any weather', () => {
    without(/\b(moon|stars?|sky|clouds?|shadows?)\b/i, 'something that nobody sees in the rain');
    without(/you can see it from here\./i, 'something that mist may hide');
  });

  it('keep away from the names of other games', () => {
    without(/\b(scrolls?|elder|skyrim|beacon|bonfire|kindle|ember|hollowed|sunstone|hearthstone|dawn|dragon)\b/i, 'a name');
    without(/keeper of the light/i, 'a name');
  });

  it('have a line for every stone, whichever is taken first', () => {
    const { CARRIED, QUEST, RETURN, TAKEN } = words;
    for (const id of ['bridge', 'ruins', 'waterfall']) {
      assert.ok(TAKEN[id].line && TAKEN[id].stirs && QUEST.stones[id] && RETURN.questions.where.say[id].length, id);
    }
    assert.equal(CARRIED.length, 3);
    for (const many of ['none', 'one', 'two', 'three']) assert.ok(RETURN[many].first.length && RETURN[many].again.length, many);
  });

  it('have lines for every deep hollow', () => {
    const { DEEP } = words;
    for (const id of ['hollow', 'gorge', 'crags']) {
      assert.ok(DEEP.where.say[id] && DEEP.settled[id] && DEEP.places[id] && DEEP.marks[id], id);
    }
  });

  it('do not say how many stand on the bridge or which stone comes first, because that can differ', () => {
    for (const [path, text] of all) {
      if (/^(TAKEN|CARRIED|FALL)/.test(path)) assert.ok(!/\b(two|three|four|five) (heads|of them)\b/i.test(text), `${path}: ${text}`);
    }
  });

  it('let nobody read for more than a minute before the sword is offered', () => {
    const { MEETING } = words;
    for (const open of Object.values(MEETING.open)) {
      const count = [open, ...MEETING.before].join(' ').split(/\s+/).length;
      assert.ok(count < 160, `${count} words`);
    }
  });
});
