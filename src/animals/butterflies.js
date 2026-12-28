// Butterflies that flutter from flower to flower around the player, and fly up when one comes close. Where few flowers
// grow there are few of them, where there are none they stay away, and in the rain they hide. Nothing here needs a browser.

import { clamp, lerp, random, smooth } from '../world/noise.js';
import { ahead, facing, FULL_TURN, passes, turnBetween } from './ground.js';

const MOST = 26; // butterflies at the same time, where flowers stand thickest
const THICK = 0.011; // the share of plants that are flowers there
const SHY = 1.6; // metres from a walking player at which one flies up
const APPEARS = 5; // metres from the player, or more, where one turns up
const SEEN = [19, 27]; // metres between which they fade from view
const REST = [2, 9]; // seconds on a flower
const HOP = 10; // metres to the next flower, at most
const PACE = [1.3, 2.6]; // metres per second on the wing, at ease and away from the player
const LOOKS = 260; // plants looked at in search of the next flower
const UPRIGHT = 1.45; // radians: the angle of closed wings

/**
 * @param flowers the flowers around the player, as src/plants/flowers.js finds them
 * @returns {{ butterflies: object[], step(dt: number, time: number, player: { x: number, y: number, z: number, speed: number }, rain?: number): void }}
 */
export function createButterflies(world, flowers, seed) {
  const rand = random(seed);
  const between = ([from, to]) => lerp(from, to, rand());
  let thickness = 0; // how many of the plants around the player are flowers, as far as the butterflies have seen

  const butterflies = Array.from({ length: MOST }, () => ({
    x: 0, y: 0, z: 0, yaw: rand() * FULL_TURN, pitch: 0, wings: 0, size: 0, // what is drawn. Size 0 is not there.
    grown: 0.85 + 0.35 * rand(), mood: 10 * rand(), shows: 0, flower: null, flight: null, left: 2 * rand(),
  }));

  function search(looks, player, accept) {
    for (let i = 0; i < looks; i++) {
      const flower = flowers.look(rand, player);
      thickness += ((flower ? 1 : 0) - thickness) * 0.0004;
      if (flower && accept(flower)) return flower;
    }
    return null;
  }

  /** Off to a flower, or without one just up and away. */
  function takeOff(b, flower, player, scared) {
    const to = { x: b.x, y: b.y, z: b.z };
    if (!flower) {
      const [x, z] = ahead(b.x, b.z, facing(player.x, player.z, b.x, b.z) + rand() - 0.5, 4);
      Object.assign(to, { x, y: b.y + 2, z });
    }
    const far = Math.hypot((flower ?? to).x - b.x, (flower ?? to).z - b.z);
    b.flower = flower;
    b.flight = {
      from: { x: b.x, y: b.y, z: b.z }, to, time: 0, takes: 0.7 + far / PACE[scared ? 1 : 0],
      high: 0.2 + 0.7 * rand() ** 2 + (scared ? 0.5 : 0) + 0.04 * far, bow: (rand() - 0.5) * Math.min(3, 0.6 * far), turns: 1 + 1.6 * rand(),
    };
  }

  function fly(b, dt, time, player) {
    const { flight } = b;
    flight.time += dt;
    // The flower sways, and it may be gone before the butterfly gets there.
    if (b.flower && !flowers.topAt(b.flower, player, time, flight.to)) b.flower = null;
    const { from, to } = flight;
    const t = Math.min(1, flight.time / flight.takes);
    const along = (t + smooth(0, 1, t)) / 2;
    const mid = Math.sin(Math.PI * t);
    const loose = Math.min(1, 3 * mid); // how freely it tumbles about: not at all where it leaves and lands
    const aside = mid * flight.bow * Math.sin(Math.PI * flight.turns * t) + loose * (0.1 * Math.sin(6.7 * time + b.mood) + 0.05 * Math.sin(12.1 * time + 3 * b.mood));
    const [sx, sz] = ahead(0, 0, facing(from.x, from.z, to.x, to.z) + Math.PI / 2, aside);
    let x = lerp(from.x, to.x, along) + sx;
    let y = lerp(from.y, to.y, along) + mid * flight.high + loose * (0.08 * Math.sin(8.3 * time + 2 * b.mood) + 0.04 * Math.sin(14.9 * time));
    let z = lerp(from.z, to.z, along) + sz;
    y = Math.max(y, world.heightAt(x, z) + 0.25 * loose); // over the bumps of the land
    // Never right into the player's face.
    const near = Math.hypot(x - player.x, y - player.y, z - player.z);
    if (near < 1 && near > 0) [x, y, z] = [[x, player.x], [y, player.y], [z, player.z]].map(([mine, theirs]) => theirs + (mine - theirs) / near);

    const went = Math.hypot(x - b.x, z - b.z);
    if (went > 1e-4) b.yaw += clamp(turnBetween(b.yaw, facing(b.x, b.z, x, z)), -9 * dt, 9 * dt);
    b.pitch += (0.3 - b.pitch) * Math.min(1, 6 * dt);
    // Quick beats, and now and then a short glide.
    const glide = smooth(0.7, 0.95, Math.sin(3.3 * time + b.mood));
    b.wings = lerp(0.4 + 0.95 * Math.sin(FULL_TURN * 8.5 * time + b.mood), 0.35, glide);
    Object.assign(b, { x, y, z });
    if (t < 1) return;
    b.flight = null;
    b.left = between(REST);
  }

  function sit(b, dt, time, player, welcome) {
    const there = flowers.topAt(b.flower, player, time, b);
    const scared = Math.hypot(b.x - player.x, b.z - player.z) < SHY * (0.4 + 0.6 * Math.min(1, player.speed / 1.8));
    b.left -= dt;
    b.wings += (UPRIGHT * (0.56 + 0.44 * Math.sin((1.1 + 0.08 * b.mood) * time + b.mood)) - b.wings) * Math.min(1, 7 * dt);
    b.pitch += (0.12 * Math.sin(b.mood) - b.pitch) * Math.min(1, 6 * dt);
    if (there && !scared && b.left > 0) return;
    const next = welcome && search(LOOKS, player, (f) =>
      f.x !== b.flower.x && Math.hypot(f.x - b.x, f.z - b.z) < HOP && (scared ? Math.hypot(f.x - player.x, f.z - player.z) > 3 : passes(b.x, b.z, f.x, f.z, player) > SHY + 0.4));
    if (next || scared || !there || !welcome) takeOff(b, next || null, player, scared);
    else b.left = 1 + rand();
  }

  return {
    butterflies,
    step(dt, time, player, rain = 0) {
      const welcome = MOST * smooth(0, THICK, thickness) * (1 - Math.min(1, 2 * rain));
      butterflies.forEach((b, i) => {
        const far = Math.hypot(b.x - player.x, b.z - player.z);
        if ((b.flower || b.flight) && far > SEEN[1]) Object.assign(b, { flower: null, flight: null }); // left behind
        if (b.flight) fly(b, dt, time, player);
        else if (b.flower) sit(b, dt, time, player, i < welcome + (rain ? 0 : 2));
        else {
          b.shows = b.size = 0;
          b.left -= dt;
          if (b.left > 0) return;
          b.left = 0.6 + 0.6 * rand();
          const flower = search(LOOKS / 2, player, (f) => i < welcome && Math.hypot(f.x - player.x, f.z - player.z) > APPEARS);
          if (!flower) return;
          Object.assign(b, { flower, left: between(REST) * rand(), yaw: rand() * FULL_TURN });
          flowers.topAt(flower, player, time, b);
        }
        b.shows = clamp(b.shows + (b.flower ? 1.5 : -1) * dt, 0, 1);
        // Those further off are drawn a little too large, or they would be lost in the grass.
        b.size = b.grown * b.shows * (1 + 0.6 * smooth(5, 20, far)) * (1 - smooth(...SEEN, far));
      });
    },
  };
}
