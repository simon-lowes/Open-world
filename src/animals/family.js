// Swans and ducks. A family drifts about on the water, feeds with its head under, and paddles off when the player comes
// near. The young follow the second bird in a line. Nothing here needs a browser.

import { clamp, lerp, random, smooth } from '../world/noise.js';
import { ahead, facing, FULL_TURN, gapTo, turnBetween } from './ground.js';

/**
 * paddle, hurry: metres per second, at ease and away from the player. room: metres between neighbours.
 * shy: how near a running player may come, in metres; one who walks slowly or stands gets much closer.
 * home: how far they wander from its middle. rest: seconds before they move on, at least and at most.
 * long: metres from breast to tail. draught: metres of water they need. shore: metres they keep from land.
 * feed: how far neck and head go down to feed. tips: radians they tip over to reach the bottom, tail in the air.
 * young: how large the young are, next to a grown one, and how light.
 */
export const PADDLERS = {
  swan: { long: 1.2, paddle: 0.6, hurry: 2.1, room: 2.3, shy: 14, home: 20, rest: [14, 45], draught: 0.9, shore: 3, feed: [2.05, -0.75], tips: 0, young: [0.42, 0.62] },
  duck: { long: 0.6, paddle: 0.5, hurry: 1.9, room: 1.15, shy: 10, home: 12, rest: [10, 35], draught: 0.35, shore: 1, feed: [0.8, 0.3], tips: 1.25, young: [0.42, 1.15] },
};

/** Can a bird with these habits swim here? */
export function isAfloat(world, { draught, shore }, x, z) {
  const deep = (px, pz) => world.waterAt(px, pz) - world.heightAt(px, pz);
  if (!(deep(x, z) > draught)) return false;
  for (const [dx, dz] of [[shore, 0], [-shore, 0], [0, shore], [0, -shore]]) if (!(deep(x + dx, z + dz) > 0.3 * draught)) return false;
  const overhead = world.waterAt(x, z) + 1; // they pass under anything higher, such as an arch
  return world.collidersNear(x, z).every((c) => c.y0 > overhead || gapTo(c, x, z) > 0.8);
}

/**
 * @param place a line of FAMILIES in src/layout.js
 * @param ring called with (x, y, z, metres across, strength) where a bird stirs the water
 */
export function createFamily(world, place, seed, ring = () => {}) {
  const habits = PADDLERS[place.kind];
  const rand = random(seed);
  const home = place.home ?? habits.home;
  const young = place.young ?? 0;
  const middle = { x: place.x, z: place.z };
  const open = (x, z) => isAfloat(world, habits, x, z);
  let restless = habits.rest[0] * rand(); // seconds until they move on
  let hurry = 0; // seconds for which they still make haste
  let clock = 0;

  const animals = Array.from({ length: place.count + young }, (_, i) => {
    const small = i >= place.count;
    const [x, z] = ahead(place.x, place.z, i * 2.4, habits.room * Math.sqrt(i));
    const yaw = rand() * FULL_TURN;
    const size = (small ? habits.young[0] : 1.1) * (0.96 + 0.08 * rand());
    return {
      // Where it is and how it holds itself; src/animals/drawing.js shows these.
      x: open(x, z) ? x : place.x, y: 0, z: open(x, z) ? z : place.z, yaw, pitch: 0, lift: 0, size, long: size * habits.long,
      male: small || i % 2 ? 0 : 1, tone: (small ? habits.young[1] : 1) * (0.96 + 0.08 * rand()),
      phase: rand(), swing: 0, run: 0, neck: 0, head: 0, look: 0, tail: 0,
      // What it is up to, and for how many more seconds.
      doing: 'rest', left: 6 * rand(), speed: 0, heading: yaw, glance: 0, mood: rand() * 10, stirs: rand(), young: small, think: 0.3 * rand(),
      follows: small ? (i === place.count ? 1 : i - 1) : -1,
      spot: ahead(0, 0, i * 2.4 + rand(), habits.room * Math.sqrt(i) * (0.9 + 0.3 * rand())),
    };
  });
  for (const b of animals) b.y = world.waterAt(b.x, b.z);

  /** How far the water is open in one direction, up to `most` metres. */
  function clear(x, z, angle, most) {
    for (let d = 3; d <= most; d += 3) if (!open(...ahead(x, z, angle, d))) return d - 3;
    return most;
  }

  function moveOn() {
    restless = lerp(...habits.rest, rand());
    for (let tries = 0; tries < 8; tries++) {
      const [x, z] = ahead(place.x, place.z, rand() * FULL_TURN, home * Math.sqrt(rand()));
      const far = Math.hypot(x - middle.x, z - middle.z);
      if (far > 4 && clear(middle.x, middle.z, facing(middle.x, middle.z, x, z), far) >= far - 3 && open(x, z)) return Object.assign(middle, { x, z });
    }
    return middle;
  }

  /** Off to open water, away from the player. */
  function makeOff(player) {
    hurry = 4 + 2 * rand();
    restless = lerp(...habits.rest, rand());
    const [first] = animals;
    const away = facing(player.x, player.z, first.x, first.z);
    let best = -1;
    for (let i = 0; i < 9; i++) {
      const angle = away + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.35;
      const far = clear(first.x, first.z, angle, 18);
      const worth = far * (0.4 + Math.cos(angle - away));
      if (worth > best) {
        best = worth;
        const [x, z] = ahead(first.x, first.z, angle, far);
        Object.assign(middle, { x, z });
      }
    }
  }

  /** Something to do while it rests. */
  function decide(b) {
    const dice = rand();
    if (b.doing !== 'rest' || dice < 0.35) Object.assign(b, { doing: 'rest', left: 1.5 + 5 * rand(), glance: rand() < 0.4 ? (rand() - 0.5) * 1.6 : 0 });
    else if (dice < 0.85 && !(b.young && habits.tips)) Object.assign(b, { doing: 'feed', left: 2 + 3 * rand(), glance: 0 });
    else Object.assign(b, { doing: 'preen', left: 2.5 + 3 * rand(), glance: rand() < 0.5 ? -2.3 : 2.3 });
  }

  function swim(b, dt) {
    // Where to: its place in the family, or just behind the one it follows.
    const leader = animals[b.follows];
    const gap = leader ? 0.55 * habits.room * (leader.young ? 0.5 : 0.85) : 0.3 * habits.room;
    const [tx, tz] = leader ? [leader.x, leader.z] : [middle.x + b.spot[0], middle.z + b.spot[1]];
    const far = Math.hypot(tx - b.x, tz - b.z);
    let pace = clamp((far - gap) * 0.7, 0, hurry > 0 ? habits.hurry : habits.paddle * (leader ? 1.35 : 1));
    if (pace < 0.12) pace = 0;
    if (pace > 0 && (b.think -= dt) < 0) {
      b.think = 0.25;
      const straight = facing(b.x, b.z, tx, tz);
      b.heading = [0, 0.5, -0.5, 1, -1, 1.6, -1.6].map((a) => straight + a).find((a) => open(...ahead(b.x, b.z, a, 1.2 + b.speed))) ?? null;
    }
    if (b.heading === null) pace = 0;
    else b.yaw += clamp(turnBetween(b.yaw, b.heading), -1.3 * dt, 1.3 * dt) * (pace > 0 ? 1 : 0) * (hurry > 0 ? 2 : 1);
    b.speed += (pace * Math.max(0.15, Math.cos(turnBetween(b.yaw, b.heading ?? b.yaw))) - b.speed) * Math.min(1, 1.8 * dt);
    const [x, z] = ahead(b.x, b.z, b.yaw, b.speed * dt);
    if (open(x, z)) Object.assign(b, { x, z });
    else b.speed *= 0.5;

    // Nobody swims into another: the closer they are, the faster they part.
    for (const other of animals) {
      const d = Math.hypot(b.x - other.x, b.z - other.z);
      const least = 0.42 * habits.room * (b.young || other.young ? 0.45 : 1);
      if (other === b || d >= least || d < 1e-6) continue;
      const push = Math.min(least - d, (2.2 - (1.8 * d) / least) * dt);
      const [px, pz] = [b.x + ((b.x - other.x) / d) * push, b.z + ((b.z - other.z) / d) * push];
      if (open(px, pz)) Object.assign(b, { x: px, z: pz });
    }
  }

  /** Neck, head and tail, for what it is doing. */
  function hold(b, dt) {
    const gently = (now, to, rate) => now + (to - now) * (1 - Math.exp(-rate * dt));
    const under = b.doing === 'feed' ? 1 : 0;
    const tips = b.young ? 0 : habits.tips * under;
    b.neck = gently(b.neck, under ? habits.feed[0] : b.doing === 'preen' ? 0.35 : hurry > 0 ? 0.12 : 0, under ? 2.6 : 3.4);
    b.head = gently(b.head, under ? habits.feed[1] : b.doing === 'preen' ? 0.5 : 0, 3);
    b.look = gently(b.look, b.glance + (b.doing === 'preen' ? 0.15 * Math.sin(9 * clock + b.mood) : 0), 3);
    b.pitch = gently(b.pitch, -tips + (under && tips ? 0.07 * Math.sin(7 * clock + b.mood) : 0.02 * Math.sin(1.3 * clock + b.mood)), 3.5);
    b.tail = gently(b.tail, tips ? 0.5 * Math.sin(11 * clock + b.mood) : 0.25 * smooth(0.93, 1, Math.sin(0.7 * clock + 3 * b.mood)) * Math.sin(16 * clock), 12);
    b.phase = (b.phase + dt * (0.35 + 0.9 * b.speed)) % 1;
    b.swing = 0.45 * Math.min(1, b.speed / habits.paddle);
    b.lift = b.size * (0.012 * Math.sin(1.7 * clock + b.mood) - 0.04 * Math.min(1, tips * Math.max(0, -b.pitch)));
    b.y = world.waterAt(b.x, b.z);
    // Whatever goes under or comes up leaves rings.
    b.stirs -= dt * (under ? 1 : 0.12);
    if (b.stirs < 0) {
      b.stirs = 0.9 + 0.8 * rand();
      const [x, z] = under ? ahead(b.x, b.z, b.yaw, (habits.tips ? 0.1 : 0.75) * b.size) : [b.x, b.z];
      ring(x, b.y, z, (under ? 1.5 : 1.1) * b.size, under ? 0.8 : 0.35);
    }
  }

  return {
    kind: place.kind,
    middle,
    animals,
    /** @param player { x, z, speed } with the speed in metres per second */
    step(dt, player) {
      clock += dt;
      hurry -= dt;
      restless -= dt;
      const shy = habits.shy * lerp(0.4, 1, smooth(0.8, 4.8, player.speed));
      if (hurry < 2 && animals.some((b) => Math.hypot(b.x - player.x, b.z - player.z) < shy)) makeOff(player);
      else if (restless < 0) moveOn();
      for (const b of animals) {
        swim(b, dt);
        b.left -= dt;
        if (b.speed > 0.2 || hurry > 0) Object.assign(b, { doing: 'rest', left: Math.max(b.left, 1 + rand()), glance: 0 });
        else if (b.left < 0) decide(b);
        hold(b, dt);
      }
    },
  };
}
