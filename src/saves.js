// Keeps the player's saved game. It is written to this browser at once, and to the player's own place on claude.ai
// when the page runs there, so that it also comes back on another computer. Either one can be missing or fail. The
// game never waits for them and never notices.
//
// There is one saved game. When two are found, the one that is further along wins, so nobody loses progress to a
// game that was only just started somewhere else. Starting again counts `run` up, and that wins over everything.

const NAME = 'open-world:adventure';
const VERSION = 1;
const PATIENCE = 10000; // ms: how long the title may look for a saved game
const REST = 8000; // ms between two writes to claude.ai
const TRIES = 4; // failed writes in a row before giving up for this visit

/**
 * @param storage the browser's localStorage, or something like it
 * @param claude `window.claude`, which only exists on claude.ai
 * @returns { best, ready, save(game) }. A game is plain data with at least { run, steps }: which try this is, and how
 *   far the player got in it. `best` is the furthest one known, or null. `ready` gives it once every place was asked.
 */
export function createSaves({ storage, claude }) {
  let best = readHere();
  let place = null; // the player's document on claude.ai, once it has been read
  let sent = null; // the game that is known to be there
  let sending = false;

  const asked = ask().catch(() => {});

  function readHere() {
    try {
      return checked(JSON.parse(storage.getItem(NAME)));
    } catch {
      return null;
    }
  }

  function writeHere() {
    try {
      storage.setItem(NAME, JSON.stringify(best));
    } catch {}
  }

  async function ask() {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const id = await user.id();
    if (!id) return;
    const document = db.doc(`data/users/${id}/adventure`);
    const found = await document.get();
    if (!found.exists && found.metadata?.fromCache) return; // offline: there may be a game that cannot be seen
    const game = found.exists ? checked(found.data()) : null;
    if (game && !isFurther(best, game)) {
      best = sent = game;
      writeHere();
    }
    place = document;
    send();
  }

  async function send() {
    if (!place || sending) return;
    sending = true;
    for (let failed = 0; best !== sent && failed < TRIES; await rest(REST * (1 + failed))) {
      const game = best;
      try {
        await place.set(game);
        sent = game;
        failed = 0;
      } catch {
        if (++failed === TRIES) place = null;
      }
    }
    sending = false;
  }

  return {
    get best() {
      return best;
    },
    ready: Promise.race([asked, rest(PATIENCE)]).then(() => best),
    save(game) {
      const next = { ...game, version: VERSION, at: Math.max(Date.now(), (best?.at ?? 0) + 1) };
      if (!isFurther(next, best)) return;
      best = next;
      writeHere();
      send();
    },
  };
}

const rest = (ms) => new Promise((done) => setTimeout(done, ms));

const isFurther = (a, b) => Boolean(a) && (!b || (a.run - b.run || a.steps - b.steps || a.at - b.at) > 0);

const checked = (game) => (game?.version === VERSION && [game.run, game.steps, game.at].every(Number.isFinite) ? game : null);
