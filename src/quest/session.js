// The game that is being played: it goes on with a saved one or begins a new one, it is kept every now and then, and the
// player can change to the other saved one. Runs in Node.

import { LATER } from '../layout.js';
import { createPlayer, stepPlayer } from '../player.js';
import { createAdventure } from './adventure.js';
import { isLit } from './state.js';
import { OTHER } from './words.js';

const EVERY = 20; // seconds from one save to the next while nothing happens

/** How far a saved game has come, in words. */
const howFar = ({ stage, stones }) => (stage === 'peace' ? OTHER.peace : stage === 'deep' ? OTHER.deep : isLit({ stage }) ? OTHER.lit : OTHER.stones[stones.length]);

/**
 * `saves` is what createSaves() returns, and `places` what placesIn() returns. `onLook({ yaw, pitch })` is called when the
 * player has been put somewhere and looks another way, and `onBegin()` when another game is being played.
 */
export function createSession({ world, places, saves, player, onLook = () => {}, onBegin = () => {} }) {
  let adventure;
  let started = false; // the player has chosen a game in this visit, and nothing takes it from them any more
  let changed = false; // there is something to keep
  let since = 0; // seconds since it was kept

  function put(at) {
    Object.assign(player, createPlayer(world, at));
    if (at.y !== undefined) Object.assign(player, { x: at.x, y: at.y, z: at.z }); // on a floor
    onLook(at);
  }

  /** Goes on with a saved game, or begins a new one if it is null. */
  function begin(game) {
    saves.play(game);
    adventure = createAdventure(world, game?.state ?? null, { places, seed: 1 + (game?.n ?? 0) });
    changed = false;
    since = 0;
    put(adventure.start ?? world.places[0]);
    onBegin();
  }

  /** Writes the game down, if there is anything new to keep. */
  function keep() {
    if (!changed) return;
    changed = false;
    since = 0;
    const state = adventure.save(player);
    if (state) saves.save(state);
  }

  begin(saves.last);

  return {
    get adventure() {
      return adventure;
    },
    keep,

    /** Goes on by `dt` seconds. Returns what happened in the adventure. */
    step(dt, input) {
      started = changed = true;
      stepPlayer(player, adventure.feet(input), dt, world);
      const events = adventure.step(dt, player, input);
      since += dt;
      if (since > EVERY && !adventure.signs.danger) keep();
      return events;
    },

    /** Begins again from the ledge. */
    restart() {
      keep();
      started = true;
      begin(null);
    },

    /** Changes to the other saved game. */
    change() {
      keep();
      started = true;
      begin(saves.other);
    },

    /** How far the other saved game has come, in words, or null if there is none. */
    get other() {
      return saves.other && howFar(saves.other.state);
    },

    /** There is a newer game than the one that was the last. Goes on with that one if the player has not started, and says so. */
    found() {
      if (!started) begin(saves.last);
      return !started;
    },

    /** Everywhere the menu leads to: { id, label, x, z, yaw, pitch }. */
    get places() {
      const [ledge, ...rest] = world.places;
      return [ledge, ...LATER.filter((p) => adventure.things.places.includes(p.id)), ...rest];
    },

    /** Puts the player there. Nobody follows. */
    goTo(place) {
      adventure.jumped();
      put(place);
      changed = true;
    },
  };
}
