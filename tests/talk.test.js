// Checks on how a talk runs: box after box, then the questions, until somebody leaves.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createTalk } from '../src/quest/talk.js';

const questions = () => [
  { id: 'you', ask: 'Why don’t you?', say: ['I did.', 'They sat on me.'] },
  { id: 'why', ask: 'Why did it go out?', say: ['It was late.'] },
  { id: 'off', ask: 'I’m off.', say: ['Mind how you go.'], last: true },
];

describe('a talk', () => {
  it('shows one box after the other, and is over after the last', () => {
    const talk = createTalk({ name: 'Tallow', boxes: ['One.', 'Two.'] });
    assert.deepEqual(talk.now, { name: 'Tallow', text: 'One.', answers: [] });
    talk.next();
    assert.equal(talk.now.text, 'Two.');
    talk.next();
    assert.equal(talk.now, null);
    talk.next();
    assert.equal(talk.now, null, 'nothing more happens');
  });

  it('shows the questions with the last box, and waits for an answer', () => {
    const talk = createTalk({ name: 'Tallow', boxes: ['Now.', 'I’d go myself.'], questions: questions() });
    assert.deepEqual(talk.now.answers, []);
    talk.answer(1);
    assert.equal(talk.now.text, 'Now.', 'there is nothing to answer yet');
    talk.next();
    assert.deepEqual(talk.now, { name: 'Tallow', text: 'I’d go myself.', answers: ['Why don’t you?', 'Why did it go out?', 'I’m off.'] });
    talk.next();
    assert.equal(talk.now.text, 'I’d go myself.', 'the key does not choose for the player');
    talk.answer(4);
    talk.answer(0);
    assert.equal(talk.now.text, 'I’d go myself.', 'there is no such answer');
  });

  it('answers a question, and then offers the ones that are left', () => {
    const asked = [];
    const talk = createTalk({ name: 'Tallow', boxes: ['I’d go myself.'], questions: questions(), onAsk: (id) => asked.push(id) });
    talk.answer(1);
    assert.deepEqual(talk.now, { name: 'Tallow', text: 'I did.', answers: [] });
    talk.next();
    assert.deepEqual(talk.now, { name: 'Tallow', text: 'They sat on me.', answers: ['Why did it go out?', 'I’m off.'] });
    talk.answer(1);
    assert.deepEqual(talk.now, { name: 'Tallow', text: 'It was late.', answers: ['I’m off.'] });
    assert.deepEqual(asked, ['you', 'why']);
  });

  it('is over after the answer to the one who leaves', () => {
    const talk = createTalk({ name: 'Tallow', boxes: ['I’d go myself.'], questions: questions() });
    talk.answer(3);
    assert.deepEqual(talk.now, { name: 'Tallow', text: 'Mind how you go.', answers: [] });
    talk.next();
    assert.equal(talk.now, null);
  });

  it('is over at once when nobody answers the one who leaves', () => {
    const talk = createTalk({ name: 'Tallow', boxes: ['Yes?'], questions: [{ id: 'off', ask: 'Nothing.', say: [], last: true }] });
    talk.answer(1);
    assert.equal(talk.now, null);
  });

  it('tells how far it has come, so that it can go on there after a break', () => {
    const talk = createTalk({ name: 'Tallow', boxes: ['One.', 'Two.', 'Three.'] });
    talk.next();
    const again = createTalk({ name: 'Tallow', boxes: ['One.', 'Two.', 'Three.'], from: talk.at });
    assert.equal(again.now.text, 'Two.');
  });
});
