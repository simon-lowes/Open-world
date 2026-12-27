// How a talk runs. The words come from elsewhere: a list of boxes, and then perhaps questions that the player can ask.

/**
 * `boxes` show one after the other. The questions show with the last of them, and again with the last box of every answer,
 * without the ones that have been asked. Each is { id, ask, say: boxes, last }, and after a `last` one the talk is over.
 * `from` starts at a later box. onAsk(id) hears which question was asked.
 */
export function createTalk({ name, boxes, questions = [], from = 0, onAsk = () => {} }) {
  let say = boxes;
  let at = Math.min(from, boxes.length - 1);
  let left = questions;
  let over = !boxes.length;

  const choosing = () => !over && at === say.length - 1 && left.length > 0;

  return {
    /** What to show: { name, text, answers }, or null when it is over. */
    get now() {
      return over ? null : { name, text: say[at], answers: choosing() ? left.map((q) => q.ask) : [] };
    },
    get at() {
      return at;
    },
    next() {
      if (over || choosing()) return;
      if (at < say.length - 1) at++;
      else over = true;
    },
    /** The player says answer number `n`, counted from 1. */
    answer(n) {
      const asked = choosing() ? left[n - 1] : null;
      if (!asked) return;
      left = asked.last ? [] : left.filter((q) => q !== asked);
      say = asked.say;
      at = 0;
      over = !say.length;
      onAsk(asked.id);
    },
  };
}
