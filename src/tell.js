// Tells the player what happens in the adventure: with sounds, with signs on the screen, and with a jolt of the view.
// adventure.js says what has happened, and this file says how one notices it. Runs in Node.

import { bearing, turnBetween } from './angles.js';
import { FOLK } from './hearing.js';

const SIDE = (42 * Math.PI) / 180; // further from the middle than this, the player does not see it

/**
 * `onSave()`, `onWake({ yaw, pitch })` when the player comes round somewhere else, and `onKick(from)`: a blow from this
 * side, where 0 is ahead and the left counts up. Returns tell(events, player, adventure).
 */
export function createTell({ sounds, hud, onSave = () => {}, onWake = () => {}, onKick = () => {} }) {
  const play = (name, more) => sounds.play(name, more);
  /** A sound of one of the stone folk, from where it is. */
  const stony = (name, more = {}) => ({ foe, x, z }, _, folk) => {
    const pitch = (FOLK[folk.all.find((f) => f.id === foe)?.k.size]?.pitch ?? 1) * (more.pitch ?? 1);
    play(name, { x, z, ...more, pitch });
  };

  const heard = {
    // The sword
    sword: () => play('parry', { loud: 0.5, pitch: 0.75 }),
    swing: ({ blow }) => play(blow === 2 ? 'heavy' : 'swing'),
    hit({ soft, bite, x, z }) {
      if (soft) play('hit', { x, z, loud: 0.8 + 0.12 * bite });
      else play('block', { x, z, loud: 0.45, pitch: 0.6 }); // as on a rock
    },
    touch: ({ x, z }) => play('hit', { x, z, loud: 0.5 }),
    stopped: () => play('block'),
    timed: () => play('parry'),
    hurt({ from, lost }, { yaw }) {
      play('hurt', { loud: 0.6 + lost / 50 });
      hud.blow(from - yaw);
      onKick(from - yaw);
    },

    // The stone folk
    wake: stony('rise'),
    notice: stony('step', { loud: 0.7, pitch: 1.25 }),
    up(event, player, folk) {
      stony('raise')(event, player, folk);
      const from = turnBetween(player.yaw, bearing(player.x, player.z, event.x, event.z));
      if (Math.abs(from) > SIDE) hud.warn(from, event.long);
    },
    lands: stony('step', { loud: 1.5, pitch: 0.8 }),
    crumble: stony('crumble'),
    breaks: stony('crumble', { loud: 0.7, pitch: 1.3 }),
    sinks({ x, z }) {
      play('splash', { x, z, loud: 1.6, pitch: 0.6 });
    },

    // Things
    stone: () => play('stone'),
    pebble: () => play('pebble'),
    fire: ({ x, z }) => play('flare', { x, z }),
    gate: ({ x, z }) => play('gate', { x, z }),
    soup: () => play('heal'),
    set: () => play('stone', { pitch: 0.75 }),
    kindled: () => play('flare', { pitch: 1.3 }),
    lamp: () => play('lamp'),

    // Resting, and going cold
    rests() {
      play('heal');
      hud.hush();
    },
    falls() {
      play('fall');
      hud.hush();
    },
    wakes({ yaw, pitch }) {
      play('heal');
      onWake({ yaw, pitch });
    },

    // Words
    say: ({ line, who, hint, urgent }) => (hint ? hud.hint(line) : hud.say(line, who, { urgent })),
    title: ({ name, under }) => hud.title(name, under),
    pockets: ({ text }) => hud.pockets(text),
    task({ task }) {
      play('note');
      hud.task(task);
    },
    save: () => onSave(),
  };

  return (events, player, { folk }) => {
    for (const event of events) heard[event.what]?.(event, player, folk);
  };
}
