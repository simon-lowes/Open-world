// How animals live: they graze, look up, wander about their home, and run from the player.
// Nothing here needs a browser, so tests can walk up to a herd and see what it does.

import { clamp, lerp, random, smooth } from '../world/noise.js';
import { ahead, facing, FULL_TURN, isOpen, passes, turnBetween } from './ground.js';

/**
 * walk, run: metres per second. stride: metres covered in one, walking and running. legs: metres from hip to ground.
 * shy: how near a running player may come before they flee, in metres; one who walks slowly or stands gets three times closer.
 * safe: how far they run. home: how far they wander from its middle. rest: seconds before they move on, at least and at
 * most. room: metres between neighbours.
 * steepest, deepest, girth: which ground is open to them; see ground.js. climbs: steeper ground that they pass over but do
 * not stay on.
 * nimble: how fast they turn. graze: how far neck and head go down to feed. tail: how far it goes up when they run.
 * hops: they bound even when they are slow. rears: radians they sit up to look about. hides: they run for a few seconds
 * and go to ground, and come out again when the player has gone.
 */
export const HABITS = {
  deer: {
    walk: 1.1, run: 11.5, stride: [1.25, 4.6], legs: 0.87, shy: 32, safe: 105, home: 30, rest: [30, 90], room: 4.5,
    steepest: 0.62, deepest: 0.45, girth: 0.6, nimble: 1, graze: [1.75, -0.35], tail: 1.5,
  },
  goat: {
    walk: 0.9, run: 10, stride: [0.95, 3.5], legs: 0.62, shy: 30, safe: 65, home: 16, rest: [30, 90], room: 3.2,
    steepest: 1, climbs: 1.7, deepest: 0.2, girth: 0.5, nimble: 1.3, graze: [1.5, -0.15], tail: 0.4,
  },
  fox: {
    walk: 1.9, run: 10.5, stride: [0.85, 2.4], legs: 0.33, shy: 28, safe: 90, home: 45, rest: [6, 20], room: 3,
    steepest: 0.7, deepest: 0.12, girth: 0.35, nimble: 1.6, graze: [1.05, 0.1], tail: -0.05,
  },
  rabbit: {
    walk: 0.8, run: 10, stride: [0.42, 1.8], legs: 0.12, shy: 11, safe: 20, home: 4, rest: [15, 40], room: 1.9,
    steepest: 0.55, deepest: 0, girth: 0.25, nimble: 2.2, graze: [0.7, 0.25], tail: 0.5, hops: true, rears: 0.75, hides: true,
  },
};

/**
 * Who belongs to a herd: the size of each, whether it is young, and whether it is a male with antlers or long horns.
 * Small animals are a little larger than life, or they would be lost in the grass.
 */
const FAMILY = {
  deer: (i) => (i === 0 ? { size: 1.28, male: 1 } : i === 7 ? { size: 1.14, male: 1 } : i > 1 && i % 4 === 2 ? { size: 0.72, young: true } : { size: 1.08 }),
  goat: (i) => (i % 5 === 0 ? { size: 1.18, male: 1 } : i % 3 === 2 ? { size: 0.62, young: true } : { size: 1 }),
  fox: () => ({ size: 1.35 }),
  rabbit: (i) => (i % 4 === 3 ? { size: 0.72, young: true } : { size: 1.12 }),
};

/** The same habits for ground that an animal only passes over. It may be too steep to stay on. */
export const onTheWay = (habits) => ({ ...habits, steepest: habits.climbs ?? habits.steepest });

/** How far the way is clear in one direction, up to `most` metres. */
function clearance(world, passing, x, z, angle, most, step) {
  for (let d = step; d <= most; d += step) {
    if (!isOpen(world, passing, ...ahead(x, z, angle, d))) return d - step;
  }
  return most;
}

/** Turns to try, nearest first, when the straight way is blocked. */
const DODGES = [0, 0.3, -0.3, 0.6, -0.6, 0.95, -0.95, 1.4, -1.4, 1.9, -1.9, 2.5, -2.5, Math.PI];

/**
 * One herd. `middle` is where it grazes now.
 * @param {{ kind: string, x: number, z: number, count: number }} place a line of HERDS in src/layout.js
 */
export function createHerd(world, place, seed) {
  const habits = HABITS[place.kind];
  const passing = onTheWay(habits);
  const rand = random(seed);
  const home = place.home ?? habits.home;
  const middle = { x: place.x, z: place.z };
  let restless = lerp(0.5, 1.8, rand()) * habits.rest[0]; // seconds until the herd moves on

  /** Free spots around the middle of the herd, one for each animal, with room between them. */
  function findSpots() {
    const spots = [];
    for (let i = 0; i < place.count; i++) {
      let spot = null;
      for (let tries = 0; tries < 16 && !spot; tries++) {
        const angle = i * 2.4 + (rand() - 0.5) * 1.2 + tries;
        const [x, z] = ahead(middle.x, middle.z, angle, habits.room * Math.sqrt(i + 0.3 + tries / 4) * (0.8 + 0.4 * rand()));
        if (isOpen(world, habits, x, z) && spots.every((s) => Math.hypot(s.x - x, s.z - z) > 0.6 * habits.room)) spot = { x, z };
      }
      spots.push(spot ?? { ...middle });
    }
    return spots;
  }

  const spots = findSpots();
  const animals = Array.from({ length: place.count }, (_, i) => {
    const { size, young = false, male = 0 } = FAMILY[place.kind](i);
    const spot = spots[i];
    const yaw = rand() * FULL_TURN;
    return {
      // Where it is and how it holds itself; src/animals/drawing.js shows these.
      x: spot.x, y: world.heightAt(spot.x, spot.z), z: spot.z, yaw, pitch: 0,
      size: size * (0.96 + 0.08 * rand()), male,
      tone: (young ? 1.1 : 1) * (0.9 + 0.2 * rand()),
      phase: rand(), swing: 0, run: 0, neck: habits.graze[0], head: habits.graze[1], look: 0, tail: 0, rear: 0, lift: 0, gone: 0,
      // What it is up to, and for how many more seconds.
      doing: 'graze', left: 2 + 10 * rand(), speed: 0, zest: 0.92 + 0.12 * rand(), heading: yaw, spot, startled: Infinity, think: rand() * 0.2, far: Infinity,
    };
  });

  const start = (a, doing, seconds) => Object.assign(a, { doing, left: seconds });

  /** One animal takes fright, and then the others, those near it first. */
  function alarm(first) {
    for (const a of animals) {
      if (a.doing === 'run') continue;
      a.startled = Math.min(a.startled, Math.hypot(a.x - first.x, a.z - first.z) / 45 + (a === first ? 0 : 0.1 + 0.3 * rand()));
    }
  }

  /** The best way out: away from the player and well clear of them, open for a long way, and where the others are going. */
  function escape(a, player) {
    const away = facing(player.x, player.z, a.x, a.z);
    let [sx, sz, n] = [0, 0, 0];
    for (const b of animals) {
      if (b === a || b.doing !== 'run') continue;
      sx += Math.sin(b.heading);
      sz += Math.cos(b.heading);
      n++;
    }
    let best = away;
    let most = -Infinity;
    for (let i = 0; i < 16; i++) {
      const angle = away + (i * FULL_TURN) / 16;
      const open = clearance(world, passing, a.x, a.z, angle, 48, 2.4);
      const together = n ? (sx * Math.sin(angle) + sz * Math.cos(angle)) / n : 0;
      const berth = smooth(0.1 * habits.shy, 0.35 * habits.shy, passes(a.x, a.z, ...ahead(a.x, a.z, angle, open), player)); // how well it keeps clear of the player
      const onward = a.doing === 'run' ? Math.cos(angle - a.heading) : 0; // no dithering
      const score = Math.cos(angle - away) + 1.5 * (open / 48) + 0.6 * together + 0.8 * onward + 3 * berth - (open < 7 ? 3 : 0);
      if (score > most) [best, most] = [angle, score];
    }
    return best;
  }

  /** Turn `wish` into a way that is clear for the next stretch. Returns null when there is none. */
  function steer(a, wish) {
    const reach = 1.6 + a.speed * 0.55;
    for (const dodge of DODGES) {
      if (clearance(world, passing, a.x, a.z, wish + dodge, reach, 0.8) >= reach - 0.8) return wish + dodge;
    }
    return null;
  }

  /** Keep a little room between neighbours. */
  function keepApart(a, wish, near) {
    let x = -Math.sin(wish);
    let z = -Math.cos(wish);
    for (const b of animals) {
      const [dx, dz] = [a.x - b.x, a.z - b.z];
      const d = Math.hypot(dx, dz);
      if (b === a || d > near || d < 1e-6) continue;
      x += (dx / d) * (1 - d / near) * 1.4;
      z += (dz / d) * (1 - d / near) * 1.4;
    }
    return Math.atan2(-x, -z);
  }

  /** The herd moves on to fresh grass, never far from home. */
  function moveOn() {
    restless = lerp(...habits.rest, rand());
    const away = Math.hypot(middle.x - place.x, middle.z - place.z);
    const homewards = facing(middle.x, middle.z, place.x, place.z);
    for (let tries = 0; tries < 10; tries++) {
      const angle = away > home ? homewards + (rand() - 0.5) * (1 + tries * 0.4) : rand() * FULL_TURN;
      const distance = away > home ? Math.min(away, 45) : (0.3 + 0.5 * rand()) * home;
      const [x, z] = ahead(middle.x, middle.z, angle, distance);
      if (!isOpen(world, habits, x, z)) continue;
      Object.assign(middle, { x, z });
      findSpots().forEach((spot, i) => {
        animals[i].spot = spot;
        if (animals[i].doing !== 'run' && animals[i].doing !== 'hide') animals[i].moving = 6 * rand(); // seconds until it follows
      });
      return;
    }
  }

  /** Choose what to do next. */
  function decide(a, player) {
    if (a.doing === 'run') return habits.hides ? start(a, 'hide', 10 + 14 * rand()) : start(a, 'look', 3 + 4 * rand());
    if (Math.hypot(a.x - a.spot.x, a.z - a.spot.z) > habits.room * 2.5) return start(a, 'walk', 40);
    const dice = rand();
    if (dice < 0.3) {
      a.glance = (rand() - 0.5) * 2.2;
      return start(a, 'look', 2 + 3 * rand());
    }
    if (dice < 0.55 && a.doing === 'graze') {
      const way = a.yaw + (rand() - 0.5) * 1.6;
      const [x, z] = ahead(a.x, a.z, way, 1.6 * habits.legs);
      if (animals.every((b) => b === a || Math.hypot(b.x - x, b.z - z) > 0.5 * habits.room)) {
        a.heading = way;
        return start(a, 'nibble', 1.5 + 2 * rand());
      }
    }
    return start(a, 'graze', 4 + 9 * rand());
  }

  /** It has gone to ground. Once the player is well away it comes out where it lives. */
  function hide(a, dt, player) {
    a.gone = Math.min(1, a.gone + 4 * dt);
    a.left -= dt;
    a.speed = 0;
    if (a.left > 0 || Math.hypot(a.spot.x - player.x, a.spot.z - player.z) < 1.8 * habits.shy) return;
    Object.assign(a, { x: a.spot.x, y: world.heightAt(a.spot.x, a.spot.z), z: a.spot.z, yaw: rand() * FULL_TURN, glance: 0, startled: Infinity });
    a.heading = a.yaw;
    start(a, 'look', 2 + 3 * rand());
  }

  function live(a, dt, player, shy) {
    if (a.doing === 'hide') return hide(a, dt, player);
    a.gone = Math.max(0, a.gone - 1.5 * dt);
    a.far = Math.hypot(a.x - player.x, a.z - player.z);
    if (a.doing !== 'run') {
      if (a.far < shy) alarm(a);
      a.startled -= dt;
      if (a.startled <= 0) {
        start(a, 'run', habits.hides ? 3 + 2 * rand() : 30);
        a.heading = escape(a, player);
      } else if (a.far < 1.7 * shy && a.doing !== 'look') {
        start(a, 'look', 2 + 2 * rand());
        a.glance = null; // at the player
      }
    }
    if (a.doing === 'run') a.startled = Infinity;
    if (a.moving !== undefined && (a.moving -= dt) < 0) {
      a.moving = undefined;
      if (a.doing !== 'run') start(a, 'walk', 40);
    }
    a.left -= dt;
    if (a.left <= 0 || (a.doing === 'run' && a.far > habits.safe)) decide(a, player);

    // Where to, and how fast.
    let pace = 0;
    a.think -= dt;
    const thinks = a.think < 0;
    if (thinks) a.think += a.doing === 'run' ? 0.12 : 0.3;
    if (a.doing === 'run') {
      pace = habits.run * a.zest * lerp(0.35, 1, smooth(habits.safe, habits.safe * 0.8, a.far));
      if (thinks) {
        if (rand() < 0.25) a.way = escape(a, player);
        a.heading = steer(a, keepApart(a, a.way ?? a.heading, 3)) ?? a.heading;
      }
    } else if (a.doing === 'walk') {
      const left = Math.hypot(a.x - a.spot.x, a.z - a.spot.z);
      if (left < 0.22 * habits.room) start(a, 'graze', 3 + 8 * rand());
      else {
        pace = habits.walk * smooth(0, 2.5, left + 0.6);
        if (thinks) a.heading = steer(a, keepApart(a, facing(a.x, a.z, a.spot.x, a.spot.z), 1.8)) ?? a.heading;
      }
    } else if (a.doing === 'nibble') {
      pace = 0.42 * habits.walk;
      if (thinks && steer(a, a.heading) !== a.heading) start(a, 'graze', 3);
    }

    // Turn, then go where the nose points.
    const off = turnBetween(a.yaw, a.heading);
    if (a.doing !== 'graze' && a.doing !== 'look') {
      const quick = (a.doing === 'run' ? 4.2 : 1.6) * habits.nimble;
      a.yaw += clamp(off, -quick * dt, quick * dt);
      pace *= Math.max(0.25, Math.cos(Math.min(Math.abs(off), 1.5)));
    }
    a.speed += clamp(pace - a.speed, -(a.doing === 'run' ? 14 : 6) * dt, (a.doing === 'run' ? 16 : 1.6) * dt);
    if (a.speed > 0.01) {
      // Straight on, or else along the edge of what is in the way.
      const step = (aside) => ahead(a.x, a.z, a.yaw + aside, a.speed * Math.cos(a.slope ?? 0) * Math.cos(aside) * dt);
      const aside = DODGES.find((dodge) => Math.abs(dodge) < 1.5 && isOpen(world, passing, ...step(dodge)));
      if (aside !== undefined) {
        const [x, z] = step(aside);
        Object.assign(a, { x, z, y: world.heightAt(x, z) });
        if (aside) a.heading = a.yaw + aside;
      } else if (habits.hides && a.doing === 'run') {
        start(a, 'hide', 10 + 14 * rand());
      } else {
        a.speed = 0;
        a.heading = steer(a, a.heading + (rand() - 0.5)) ?? a.heading + 2 * (rand() - 0.5);
      }
    }
    hold(a, dt, player);
  }

  /** Legs, neck, head and tail, for what it is doing. */
  function hold(a, dt, player) {
    const gently = (now, to, rate) => now + (to - now) * (1 - Math.exp(-rate * dt));
    const haste = smooth(habits.walk * 1.6, habits.walk * 1.6 + 4, a.speed);
    a.run = habits.hops ? smooth(0, 0.35, a.speed) : haste;
    const stride = lerp(habits.stride[0] * (0.55 + 0.45 * Math.min(1, a.speed / habits.walk)), habits.stride[1], haste) * a.size;
    a.phase = (a.phase + (a.speed * dt) / stride) % 1;
    a.swing = lerp(Math.atan((0.31 * stride) / (habits.legs * a.size)), 0.62, a.run) * smooth(0, 0.3, a.speed);
    const feeding = a.doing === 'graze' || a.doing === 'nibble';
    const running = a.doing === 'run';
    a.neck = gently(a.neck, feeding ? habits.graze[0] : running ? 0.35 : a.doing === 'walk' ? 0.25 : 0.8 * a.rear, running ? 8 : 2.6);
    a.head = gently(a.head, feeding ? habits.graze[1] : running ? 0.15 : 0, 3);
    const at = a.doing === 'look' ? (a.glance ?? turnBetween(a.yaw, facing(a.x, a.z, player.x, player.z))) : 0;
    a.look = gently(a.look, clamp(at, -1.35, 1.35), 3.5);
    a.tail = gently(a.tail, running ? habits.tail : 0, 7);
    // Along the slope, and upright on the hind legs when it sits up.
    const reach = 0.7 * habits.legs;
    const [fx, fz] = ahead(a.x, a.z, a.yaw, reach);
    const [bx, bz] = ahead(a.x, a.z, a.yaw, -reach);
    a.slope = gently(a.slope ?? 0, Math.atan2(world.heightAt(fx, fz) - world.heightAt(bx, bz), 2 * reach), 9);
    if (habits.rears) a.rear = gently(a.rear, a.doing === 'look' && a.speed < 0.1 ? habits.rears : 0, 7);
    a.pitch = a.slope + a.rear;
    a.lift = Math.sin(a.rear) * habits.legs * a.size;
  }

  return {
    kind: place.kind,
    middle,
    animals,
    /** @param player { x, z, speed } with the speed in metres per second */
    step(dt, player) {
      // Someone who creeps up slowly gets much closer than someone who runs.
      const shy = habits.shy * lerp(0.3, 1, smooth(1.6, 4.8, player.speed)) * lerp(1, 1.25, smooth(5, 8, player.speed));
      for (const a of animals) live(a, dt, player, shy);
      if (animals.some((a) => a.doing === 'run')) {
        middle.fled = true;
      } else if (middle.fled) {
        // They settle where they came to a stop, and drift home later.
        middle.fled = false;
        if (habits.hides) return;
        middle.x = animals.reduce((sum, a) => sum + a.x, 0) / animals.length;
        middle.z = animals.reduce((sum, a) => sum + a.z, 0) / animals.length;
        findSpots().forEach((spot, i) => (animals[i].spot = spot));
        restless = 20 + 20 * rand();
      }
      restless -= dt;
      if (restless < 0) moveOn();
    },
  };
}
