// Small birds that feed in the grass. They burst up together when the player comes near and settle again further on.
// Nothing here needs a browser. A few flocks are enough for the whole valley: one that is left behind moves ahead of the player.

import { GROUND } from '../config.js';
import { clamp, lerp, random, smooth } from '../world/noise.js';
import { ahead, facing, FULL_TURN, isOpen, turnBetween } from './ground.js';

const COUNT = 12; // birds in a flock
const SHY = 14; // metres from a running player at which they go up. One who creeps gets much closer.
const PACE = 9; // metres per second in the air
const FLIGHT = [48, 85]; // metres they fly
const HEIGHT = [6, 10]; // metres they rise
const LEFT_BEHIND = 140; // metres from the player at which a flock moves on, out of sight
const AHEAD = [70, 115]; // metres from the player at which it settles then
const FOLDED = [-1.35, 2.6]; // the angles of a wing that is closed

const SOFT = [GROUND.grass, GROUND.meadow, GROUND.forest, GROUND.path];
const PLACE = { steepest: 0.6, deepest: -0.2, girth: 1.2 };
const ground = {};
const canFeed = (world, x, z) => isOpen(world, PLACE, x, z) && SOFT.includes(world.groundAt(x, z, ground).kind);

export function createFlock(world, seed) {
  const rand = random(seed);
  const between = ([from, to]) => lerp(from, to, rand());
  const home = { x: Infinity, z: 0 }; // where it feeds, or where it is going to land
  let flight = null;

  const birds = Array.from({ length: COUNT }, (_, i) => ({
    x: 0, y: 0, z: 0, yaw: rand() * FULL_TURN, pitch: 0, roll: 0, inner: FOLDED[0], outer: FOLDED[1], size: 0.95 + 0.2 * rand(),
    // Its place in the flock, on the ground and in the air.
    spot: ahead(0, 0, i * 2.4, 0.9 * Math.sqrt(i + 0.5)), round: rand() * FULL_TURN, wide: 0.8 + 2 * rand(), mood: rand() * 10, hop: rand() * 3, airborne: false,
  }));

  function settle(x, z) {
    Object.assign(home, { x, z });
    flight = null;
    for (const b of birds) {
      b.x = x + b.spot[0];
      b.z = z + b.spot[1];
      sit(b);
    }
  }

  function sit(b) {
    b.airborne = false;
    b.y = world.heightAt(b.x, b.z) + 0.05;
    b.roll = 0;
    [b.inner, b.outer] = FOLDED;
  }

  /** Look for open ground at this distance from (x, z), roughly in one direction. */
  function findPlace(x, z, way, wide, distance, tries) {
    for (let i = 0; i < tries; i++) {
      const [nx, nz] = ahead(x, z, way + (rand() - 0.5) * 2 * wide * (0.5 + i / tries), between(distance));
      if (canFeed(world, nx, nz)) return [nx, nz];
    }
    return null;
  }

  function takeOff(player) {
    const away = facing(player.x, player.z, home.x, home.z);
    const to = findPlace(home.x, home.z, away, 1.1, FLIGHT, 14) ?? [home.x, home.z];
    const distance = Math.max(30, Math.hypot(to[0] - home.x, to[1] - home.z));
    flight = {
      from: { ...home }, to, time: 0, takes: distance / PACE + 1.2, high: between(HEIGHT),
      bow: (rand() < 0.5 ? -1 : 1) * distance * (0.15 + 0.2 * rand()), // metres by which the way swings out to one side
      way: facing(home.x, home.z, ...to),
    };
    [home.x, home.z] = to;
    for (const b of birds) {
      b.start = [b.x, b.z];
      b.waits = Math.hypot(b.x - player.x, b.z - player.z) / 40 + 0.35 * rand();
      b.speed = 1;
    }
  }

  function fly(b, dt) {
    const t = clamp((flight.time - b.waits) / flight.takes, 0, 1);
    if (t === 0) return feed(b, dt);
    if (t === 1) {
      if (b.airborne) sit(b);
      return;
    }
    b.airborne = true;
    const { to, high, bow, way } = flight;
    // Off with a leap, and a slow glide in to land.
    const along = t * (1.18 - 0.18 * t * t);
    const mid = Math.sin(Math.PI * along);
    const [sx, sz] = ahead(0, 0, way + Math.PI / 2, bow * mid);
    const turn = b.round + 0.9 * flight.time;
    const x = lerp(b.start[0], to[0] + b.spot[0], along) + sx + Math.cos(turn) * b.wide * mid;
    const z = lerp(b.start[1], to[1] + b.spot[1], along) + sz + Math.sin(turn) * b.wide * mid;
    const rise = high * smooth(0, 0.3, t) * smooth(0.95, 0.55, t) + 1.1 * Math.sin(2.1 * flight.time + b.mood) * mid;
    const land = world.heightAt(x, z) + 0.05;
    const y = Math.max(land, lerp(b.y, land + Math.max(0, rise), 1 - Math.exp(-(t > 0.9 ? 20 : 7) * dt))); // glides over the bumps of the land
    const went = Math.hypot(x - b.x, z - b.z);
    if (went > 1e-5) {
      const heading = facing(b.x, b.z, x, z);
      const turned = clamp(turnBetween(b.yaw, heading), -9 * dt, 9 * dt);
      b.yaw += turned;
      b.roll += (clamp((turned / dt) * 0.7, -1, 1) - b.roll) * Math.min(1, 6 * dt);
      b.pitch += (clamp(Math.atan2(y - b.y, went), -0.5, 0.8) - b.pitch) * Math.min(1, 8 * dt);
    }
    Object.assign(b, { x, y, z });
    // A burst of beats, then a moment with closed wings, as small birds do.
    const beat = 44 * flight.time + b.mood * 9;
    const closed = t < 0.15 || t > 0.85 ? 0 : smooth(0.45, 0.75, Math.sin(7.5 * flight.time + b.mood));
    b.inner = lerp(0.2 + 0.85 * Math.sin(beat), FOLDED[0] * 0.8, closed);
    b.outer = lerp(-0.15 + 0.5 * Math.sin(beat - 1.1), FOLDED[1] * 0.8, closed);
  }

  /** Peck about, and hop to the next seed. */
  function feed(b, dt) {
    b.hop -= dt;
    if (b.hop < -0.22) {
      b.hop = 0.6 + 2.6 * rand();
      b.yaw += (rand() - 0.5) * 2.4;
    }
    const hops = b.hop < 0;
    if (hops) {
      const [x, z] = ahead(b.x, b.z, b.yaw, 1.3 * dt);
      if (Math.hypot(x - home.x, z - home.z) < 5) Object.assign(b, { x, z });
      else b.yaw = facing(b.x, b.z, home.x, home.z);
    }
    b.y = world.heightAt(b.x, b.z) + 0.05 + (hops ? 0.09 * Math.sin((-b.hop / 0.22) * Math.PI) : 0);
    b.pitch = hops ? 0.15 : -0.45 * smooth(0.2, 0.6, Math.sin(5 * b.hop + b.mood));
  }

  return {
    home,
    birds,
    /** @param player { x, z, speed, way } with the speed in metres per second and the way it walks as an angle */
    step(dt, player) {
      if (flight) {
        flight.time += dt;
        for (const b of birds) fly(b, dt);
        if (flight.time > flight.takes + 1.2) flight = null;
        return;
      }
      const far = Math.hypot(home.x - player.x, home.z - player.z);
      if (far > LEFT_BEHIND) {
        const place = findPlace(player.x, player.z, player.way, 0.7, AHEAD, 4);
        if (place) settle(...place);
        return;
      }
      const shy = SHY * lerp(0.4, 1, smooth(0.8, 4.8, player.speed));
      if (far < shy + 3 && birds.some((b) => Math.hypot(b.x - player.x, b.z - player.z) < shy)) takeOff(player);
      else for (const b of birds) feed(b, dt);
    },
  };
}
