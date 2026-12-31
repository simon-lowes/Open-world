// Three make-believe players for the fights: clumsy, average, good. They see late, aim badly and click like people do, as
// far as one can guess: the numbers are guesses, not measurements of people. Not a test by itself.

import { bearing, turnBetween } from '../src/angles.js';
import { weak } from '../src/quest/fight.js';

const rad = Math.PI / 180;
const HALF_VIEW = 43 * rad; // half of what the screen shows from left to right at 16:9 and 55 degrees upright

export const PLAYERS = {
  // react: seconds from a sign to the hand, mean and spread. notices: chance that a raised arm in view is answered at all.
  // answer: what they do then. turn: degrees per second. aim: degrees that they are off. click: seconds between clicks when hacking.
  // misjudge: metres by which they get the distance wrong. lost: seconds until they turn to a foe they do not see.
  // opening: chance that they go for a foe that is open. retreat: chance to run when low. jump: spread of the timing of a jump.
  // steers: they walk on only while the foe is this near the middle of the view, in degrees; few beginners turn and walk at once.
  // over: how much they turn too far. eager: metres too early that they begin to swing.
  // holds: chance that they stop hacking once they have seen an arm go up.
  // lag: seconds by which their aim trails what moves. pick: seconds of looking about before they go for the next foe.
  clumsy: { react: [0.58, 0.15], notices: 0.5, answer: { guard: 0.55, away: 0.2, hack: 0.25 }, turn: 160, aim: 13, click: [0.36, 0.12], pause: 0.15, misjudge: 0.75, lost: 1.1, opening: 0.2, retreat: 0.25, jump: [0.4, 0.2], hold: 0.5, close: 0.9, lag: 0.26, pick: 0.7, learns: 0.3, steers: 18, over: 0.22, eager: 1, holds: 0.15 },
  average: { react: [0.43, 0.1], notices: 0.72, answer: { guard: 0.6, away: 0.25, hack: 0.15 }, turn: 260, aim: 8, click: [0.29, 0.08], pause: 0.07, misjudge: 0.45, lost: 0.6, opening: 0.6, retreat: 0.4, jump: [0.7, 0.12], hold: 0.25, close: 1.4, lag: 0.18, pick: 0.4, learns: 0.7, steers: 32, over: 0.12, eager: 0.6, holds: 0.5 },
  good: { react: [0.29, 0.05], notices: 0.95, answer: { timed: 0.6, guard: 0.12, away: 0.25, hack: 0.03 }, turn: 420, aim: 3.5, click: [0.22, 0.04], pause: 0, misjudge: 0.18, lost: 0.3, opening: 0.9, retreat: 0.7, jump: [0.92, 0.06], hold: 0.08, close: 1.8, lag: 0.1, pick: 0.15, learns: 1, steers: 80, over: 0.04, eager: 0, holds: 0.95, clever: true },
};

export function createBot(who, rand) {
  const p = PLAYERS[who];
  const normal = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
  const bot = { p, target: null, wobble: 0, off: 0, offFor: 0, click: 0, plans: new Map(), blind: 0, flee: 0, asked: false, stuck: 0, guardUntil: 0, moveUntil: 0, move: [0, 0], leap: -1, watch: null, circle: 1, busy: 0, past: [], rung: 0, patient: undefined, quiet: -1, backed: -9 };

  /** One tick: what the hands and feet do. Returns { yaw, input, hands }. */
  bot.step = (fight, player, dt) => {
    const now = fight.time;
    const input = { forward: 0, right: 0, sprint: false, walk: false, jump: false };
    const hands = { strike: false, guard: false };
    const alive = fight.foes.filter((f) => f.act !== 'heap' && fight.minds(f) && (!bot.only || bot.only(f)));
    if (!alive.length) return { yaw: player.yaw, input, hands };
    bot.past.push(fight.foes.map((f) => [f.x, f.z]));
    if (bot.past.length > Math.round(p.lag / dt) + 1) bot.past.shift();
    const where = (f) => { // as it was a moment ago
      const [x, z] = bot.past[0][f.n];
      const d = Math.hypot(x - player.x, z - player.z);
      const angle = bearing(player.x, player.z, x, z);
      return { f, d, gap: d - f.k.radius, angle, off: Math.abs(turnBetween(player.yaw, angle)) };
    };
    const list = alive.map(where).sort((a, b) => a.d - b.d);
    const inView = list.filter((w) => w.off < HALF_VIEW);

    // Who to look at.
    let aim = list.find((w) => w.f === bot.target);
    const nearest = inView[0];
    if (!aim || (nearest && nearest.d < aim.d - 0.8 && now > bot.guardUntil)) aim = nearest ?? null;
    if (!nearest) {
      bot.blind += dt;
      if (bot.blind > p.lost) aim = list[0];
    } else bot.blind = 0;
    const open = inView.find((w) => weak(w.f) && w.d < 5 && w.f.t > p.react[0] * 0.8);
    if (open && bot.opened !== open.f.n + ':' + open.f.count) {
      bot.opened = open.f.n + ':' + open.f.count;
      if (rand() < p.opening) aim = open;
    }

    // Raised arms: each one is noticed or not, and answered after a while.
    for (const w of list) {
      const { f } = w;
      const key = f.n + ':' + f.count;
      if (f.act === 'up' && !bot.plans.has(key)) {
        const seen = w.off < HALF_VIEW;
        const chance = f.long >= 1 ? 1 - (1 - p.notices) ** 1.5 : p.notices; // slow, big signs are easier to see
        const noticed = rand() < chance * (seen ? 1 : 0.6);
        const after = Math.max(0.12, p.react[0] + p.react[1] * normal()) + (seen ? 0 : 0.2);
        bot.plans.set(key, noticed ? { f, at: now + after, answer: choose(p.answer, rand()), holds: rand() < p.holds, jumpErr: p.jump[1] * normal(), jumps: rand() < p.jump[0] } : { f, at: Infinity });
      }
      const plan = bot.plans.get(key);
      if (!plan || plan.done || now < plan.at) continue;
      if (f.act !== 'up' && f.act !== 'strike') { if (!f.move?.wave || !fight.waves.length) { plan.done = true; continue; } }
      const lands = f.long - (f.act === 'up' ? f.t : f.long) + (f.move?.far ? Math.max(0.02, (w.d - 1) / 9) : 0.1); // seconds until it lands
      if (w.d > (f.move?.from ?? 3) + 2.5) continue;
      if (plan.holds && plan.answer !== 'hack' && lands < 0.65 && w.d < (f.move?.from ?? 3) + 0.3) bot.quiet = now + 0.05; // no new blow now
      if (f.move?.wave) {
        if (!plan.jumps) { bot.guardUntil = now + 0.4 + (f.move.echo ?? 0); plan.done = true; continue; }
        const [r0, , v] = f.move.wave;
        plan.when ??= now + Math.max(0, lands + (w.d - r0) / v - 0.3 + plan.jumpErr);
        if (!plan.leapt && now >= plan.when) {
          bot.leap = now + 0.12;
          plan.leapt = true;
          if (!f.move.echo) plan.done = true;
        }
        if (plan.leapt && f.move.echo && now >= plan.when + f.move.echo + 0.15) {
          bot.guardUntil = now + (p.clever ? 0.24 : 0.4);
          plan.done = true;
        }
        continue;
      }
      if (plan.answer === 'hack') { plan.done = true; continue; }
      if (plan.answer === 'timed') {
        plan.early ??= 0.15 + 0.06 * normal(); // seconds before it lands
        aim = w;
        if (lands <= plan.early) { bot.guardUntil = now + 0.45; bot.watch = f; plan.done = true; }
        continue;
      }
      if (plan.answer === 'guard') {
        bot.guardUntil = now + Math.max(0.2, lands) + 0.12 + p.hold * rand();
        bot.watch = f;
        plan.done = true;
        continue;
      }
      // Out of the way: back off, or aside at the last moment.
      const aside = rand() < (p.clever ? 0.9 : 0.4);
      const wait = p.clever && aside ? Math.max(0, lands - 0.38) : 0;
      plan.go ??= now + wait;
      if (now < plan.go) continue;
      bot.moveUntil = now + Math.max(0.35, Math.min(lands + 0.1, 0.8));
      bot.move = aside ? [-0.2, rand() < 0.5 ? 1 : -1] : [-1, 0];
      plan.done = true;
    }

    if (bot.watch && (bot.watch.act === 'up' || bot.watch.act === 'strike') && now < bot.guardUntil) aim = list.find((w) => w.f === bot.watch) ?? aim;
    if (aim && aim.f !== bot.target) bot.busy = p.pick * (0.6 + 0.8 * rand());
    bot.busy -= dt;
    bot.target = aim?.f ?? null;

    // Turning, with a hand that is never quite steady.
    bot.wobble += -bot.wobble * dt * 1.6 + p.aim * rad * normal() * Math.sqrt(2 * 1.6 * dt);
    bot.offFor -= dt;
    if (bot.offFor <= 0) { bot.offFor = 0.8; bot.off = p.misjudge * normal(); }
    let yaw = player.yaw;
    if (aim) {
      const want = turnBetween(yaw, aim.angle + bot.wobble);
      const step = Math.max(-p.turn * rad * dt, Math.min(p.turn * rad * dt, want * Math.min(1, 9 * dt)));
      yaw += step;
      bot.wobble += p.over * step; // a fast turn goes too far
    }

    // Low: some run until they feel better.
    const { me } = fight;
    if (me.hp < 32 && bot.flee <= 0 && !bot.fled) { bot.fled = true; if (rand() < p.retreat) bot.flee = 5 + 2 * rand(); }
    if (me.hp > 60) bot.fled = false;
    if (bot.refuge && bot.flee > 0) { // into the water, where nobody follows, until it feels better
      const { x, z, r } = bot.refuge;
      const d = Math.hypot(x - player.x, z - player.z);
      bot.flee = me.hp > 90 ? 0 : 1;
      if (d > r - 2.5) {
        const want = turnBetween(player.yaw, bearing(player.x, player.z, x, z));
        input.forward = Math.abs(want) < 0.9 ? 1 : 0;
        input.sprint = true;
        return { yaw: player.yaw + Math.max(-p.turn * rad * dt, Math.min(p.turn * rad * dt, want)), input, hands };
      }
      return { yaw, input, hands };
    }
    if (bot.flee > 0) {
      bot.flee -= dt;
      hands.guard = false;
      input.forward = -1; // backwards, eyes on them
      input.right = 0.3;
      return { yaw, input, hands };
    }

    if (now < bot.leap) input.jump = true;
    hands.guard = now < bot.guardUntil;
    if (now < bot.moveUntil) {
      [input.forward, input.right] = bot.move;
      return { yaw, input, hands };
    }
    if (hands.guard || !aim) return { yaw, input, hands };

    // Go there, and hack away.
    const seenGap = aim.gap + bot.off;
    if (aim.off < p.steers * rad) {
      if (seenGap > p.close && bot.busy <= 0.1) input.forward = 1;
      if (aim.d > 9) input.sprint = true;
    }
    if (p.clever && list.some((w) => w.d < 3.2 && w.off > HALF_VIEW) && now > bot.backed + 2.5) bot.backed = now;
    if (now < bot.backed + 0.5) input.forward = -1; // a step back, to have them all in view
    if (p.clever && aim.f.k.firm && !weak(aim.f) && aim.f.act !== 'kneel') { // waits for the big one's mistakes
      const far = aim.gap;
      input.forward = far < 2.4 ? -1 : far > 3 ? 1 : 0;
      input.right = bot.circle * 0.6;
      if (rand() < dt * 0.4) bot.circle *= -1;
      return { yaw, input, hands };
    }
    // Blows that ring off teach some of them to wait for a weak moment.
    for (const e of fight.events) if (e.what === 'hit' && !e.soft && ++bot.rung >= 4 && bot.patient === undefined) bot.patient = rand() < p.learns;
    if (bot.patient && aim.f.k.hard && !weak(aim.f)) {
      input.forward = aim.gap < 2.2 ? -0.6 : aim.gap > 2.8 ? 1 : 0;
      return { yaw, input, hands };
    }
    if (p.clever && aim.f.k.slab && !weak(aim.f)) input.right = bot.circle * 0.7;
    bot.click -= dt;
    if (bot.click <= 0 && bot.busy <= 0 && now > bot.quiet && seenGap < 2.45 + p.eager && aim.off < Math.max(30, Math.min(45, p.steers + 10)) * rad) {
      hands.strike = true;
      bot.click = Math.max(0.12, p.click[0] + p.click[1] * normal()) + (rand() < p.pause ? 0.6 * rand() : 0);
    }
    return { yaw, input, hands };
  };
  return bot;
}

function choose(answers, dice) {
  for (const [what, chance] of Object.entries(answers)) if ((dice -= chance) < 0) return what;
  return 'hack';
}
