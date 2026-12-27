// Keeps the player's saved games. They are written to this browser at once, and to the player's own place on claude.ai when
// the page runs there, so that they also come back on another computer. Either one can be missing or fail. The game never
// waits for them and never notices.
//
// Two games are kept: the one that was played last and the one before it, so starting again throws nothing away. Every save
// counts `n` up, across all games, and so the highest one is always the newest, whatever the clocks say. When the player
// has got further in the same game somewhere else, the two are kept as two games from then on.

const NAME = 'open-world:adventure';
const VERSION = 1;
const KEPT = 2;
const PATIENCE = 10000; // ms: how long the title may look for a saved game
const REST = 8000; // ms between two writes to claude.ai
const TRIES = 4; // failed writes in a row before giving up for this visit

/**
 * @param storage the browser's localStorage, or something like it
 * @param claude `window.claude`, which only exists on claude.ai
 * @param read gets the state of a saved game and returns what can be believed of it, or null
 * @param onFound is called when claude.ai knew of a newer game
 * @returns { last, other, ready, play(game), save(state) }. A game is { began, n, state }.
 */
export function createSaves({ storage, claude, read, onFound = () => {} }) {
  let games = readHere(); // the newest first
  let playing = { began: null, n: 0, state: null };
  let place = null; // the player's document on claude.ai, once it has been read
  let sent = null; // what is known to be written there
  let sending = false;

  const asked = ask().catch(() => {});

  /** The games in this text, or null when it is not one of ours. */
  function unpack(text) {
    let book;
    try {
      book = JSON.parse(text);
    } catch {
      return null;
    }
    if (book?.version !== VERSION || !Array.isArray(book.games)) return null;
    const good = [];
    for (const game of book.games) {
      if (!Number.isSafeInteger(game?.began) || !Number.isSafeInteger(game.n)) continue;
      const state = read(game.state);
      if (state) good.push({ began: game.began, n: game.n, state });
    }
    return good.length || !book.games.length ? merge(good) : null;
  }

  function readHere() {
    try {
      const text = storage.getItem(NAME);
      if (text === null) return [];
      const found = unpack(text);
      if (!found) storage.setItem(`${NAME}:unreadable`, text);
      return found ?? [];
    } catch {
      return [];
    }
  }

  function writeHere() {
    try {
      storage.setItem(NAME, pack(games));
    } catch {}
  }

  /** Games that another window or another computer has saved. */
  function takeIn(found) {
    const same = found.find((game) => game.began === playing.began);
    games = merge(games, found);
    if (same && same.n > playing.n) playing.began = null;
    if (playing.state && games[0].began !== playing.began) keep(playing.state);
  }

  function keep(state) {
    playing.began ??= Math.max(Date.now(), ...games.map((game) => game.began + 1));
    playing.n = 1 + Math.max(0, ...games.map((game) => game.n));
    playing.state = state;
    games = merge([{ began: playing.began, n: playing.n, state }], games);
  }

  async function ask() {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
    const id = await user.id();
    if (!id) return;
    const document = db.doc(`data/users/${id}/adventure`);
    if (!(await look(document))) return;
    place = document;
    send(true);
  }

  /** Reads what is on claude.ai. Returns false when that must be left alone. */
  async function look(document) {
    const found = await document.get();
    if (!found.exists && found.metadata?.fromCache) throw new Error('offline: there may be a game that cannot be seen');
    const theirs = found.exists ? unpack(found.data()?.text) : [];
    if (!theirs) return false; // from a newer version of this page
    sent = pack(theirs);
    const before = pack(games);
    takeIn(theirs);
    if (pack(games) !== before) {
      writeHere();
      onFound();
    }
    return true;
  }

  async function send(seen = false) {
    if (!place || sending) return;
    sending = true;
    for (let failed = 0; place && pack(games) !== sent; await rest(REST * (1 + failed))) {
      try {
        if (!seen && !(await look(place))) break;
        seen = false;
        const text = pack(games);
        if (text === sent) break;
        await place.set({ text });
        sent = text;
        failed = 0;
      } catch {
        if (++failed === TRIES) place = null;
      }
    }
    sending = false;
  }

  return {
    /** The game that was played last, or null. */
    get last() {
      return games[0] ?? null;
    },
    /** The newest saved game that is not being played now, or null. */
    get other() {
      return games.find((game) => game.began !== playing.began) ?? null;
    },
    /** Gives the last game, once every place was asked. */
    ready: Promise.race([asked, rest(PATIENCE)]).then(() => games[0] ?? null),
    /** This one is played from now on; with null, a new one. */
    play(game) {
      playing = { began: game?.began ?? null, n: game?.n ?? 0, state: null };
    },
    /** Keep this state of the game that is being played. */
    save(state) {
      takeIn(readHere());
      keep(state);
      writeHere();
      send();
    },
  };
}

const rest = (ms) => new Promise((done) => setTimeout(done, ms));
const pack = (games) => JSON.stringify({ version: VERSION, games });

/** The newest of all these games. Of the same game, the one that was saved last counts. */
function merge(...lists) {
  const all = new Map();
  for (const game of lists.flat()) if (!(all.get(game.began)?.n >= game.n)) all.set(game.began, game);
  return [...all.values()].sort((a, b) => b.n - a.n).slice(0, KEPT);
}
