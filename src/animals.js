// The animals of the valley. Birds that never land are part of the sky, in src/sky/birds.js.

import * as THREE from '../vendor/three/three.module.js';
import { createDrawing, REACH } from './animals/drawing.js';
import { createFlock } from './animals/flock.js';
import { createHerd } from './animals/herd.js';
import { HERDS } from './layout.js';
import { createFlight } from './sky/plumage.js';

const BEYOND = 80; // metres further than an animal can be seen, its herd stands still
const JUMP = 20; // metres in one frame that no walker can do
const FLOCKS = 4; // flocks of small birds, always somewhere around the player
const IN_GRASS = 45; // metres from which a small bird on the ground can be seen

/** Follows where the player goes and how fast. */
function watchPlayer(camera) {
  const player = { x: Infinity, z: 0, speed: 0, way: 0 };
  const forward = new THREE.Vector3();
  return {
    player,
    forward,
    update(dt) {
      const { x, z } = camera.position;
      const [dx, dz] = [x - player.x, z - player.z];
      const went = Math.hypot(dx, dz);
      const jumped = !(went < JUMP) || dt <= 0;
      player.speed += ((jumped ? 0 : went / dt) - player.speed) * Math.min(1, dt * 6); // evened out over a few frames
      camera.getWorldDirection(forward);
      if (!jumped && went > 0.4 * dt) player.way = Math.atan2(-dx, -dz);
      else if (jumped) player.way = Math.atan2(-forward.x, -forward.z);
      player.x = x;
      player.z = z;
    },
  };
}

/** Flocks of small birds that feed in the grass around the player. */
function buildFlocks(world) {
  const flocks = Array.from({ length: FLOCKS }, (_, i) => createFlock(world, 300 + i));
  const flight = createFlight('finch', FLOCKS * flocks[0].birds.length);
  const place = new THREE.Matrix4();
  const at = new THREE.Vector3();
  const turn = new THREE.Euler(0, 0, 0, 'YXZ');
  const spin = new THREE.Quaternion();
  const scale = new THREE.Vector3();
  return {
    flocks,
    mesh: flight.mesh,
    update(dt, player) {
      let shown = 0;
      for (const flock of flocks) {
        flock.step(dt, player);
        for (const b of flock.birds) {
          const far = Math.hypot(b.x - player.x, b.z - player.z);
          if (!b.airborne && !(far < IN_GRASS)) continue;
          const size = b.size * (1 + 0.6 * Math.min(1, Math.max(0, far - 30) / 90)); // far ones a little too large, or they would be lost
          place.compose(at.set(b.x, b.y, b.z), spin.setFromEuler(turn.set(b.pitch, b.yaw, b.roll)), scale.setScalar(size));
          flight.place(shown++, place, b.inner, b.outer);
        }
      }
      flight.done(shown);
    },
  };
}

export function buildAnimals(world) {
  const object = new THREE.Group();
  const herds = HERDS.map((place, i) => createHerd(world, place, 100 + i));
  const kinds = [...new Set(HERDS.map((h) => h.kind))].map((kind) => {
    const animals = herds.filter((h) => h.kind === kind).flatMap((h) => h.animals);
    const drawing = createDrawing(kind, animals.length);
    object.add(drawing.mesh);
    return { animals, drawing };
  });
  const small = buildFlocks(world);
  object.add(small.mesh);

  let watch = null;
  return {
    object,
    herds,
    flocks: small.flocks,

    update(dt, time, camera) {
      watch ??= watchPlayer(camera);
      watch.update(dt);
      const { player, forward } = watch;
      for (const herd of herds) if (Math.hypot(herd.middle.x - player.x, herd.middle.z - player.z) < REACH[herd.kind] + BEYOND) herd.step(dt, player);
      for (const { animals, drawing } of kinds) drawing.show(animals, camera.position, forward);
      small.update(dt, player);
    },
  };
}
