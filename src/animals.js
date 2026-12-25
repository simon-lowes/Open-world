// The animals of the valley. Birds that never land are part of the sky, in src/sky/birds.js.

import * as THREE from '../vendor/three/three.module.js';
import { createDrawing, REACH } from './animals/drawing.js';
import { createFamily } from './animals/family.js';
import { createLeaps } from './animals/fish.js';
import { createFlock } from './animals/flock.js';
import { createHerd } from './animals/herd.js';
import { createReflection, createRipples } from './animals/ripples.js';
import { FAMILIES, HERDS } from './layout.js';
import { createFlight } from './sky/plumage.js';

const BEYOND = 80; // metres further than an animal can be seen, its herd or family stands still
const JUMP = 20; // metres in one frame that no walker can do
const FLOCKS = 4; // flocks of small birds, always somewhere around the player
const IN_GRASS = 45; // metres from which a small bird on the ground can be seen

/** Follows where the player goes and how fast. */
function watchPlayer(camera) {
  const player = { x: Infinity, z: 0, speed: 0, way: 0, gaze: 0 }; // metres per second, and the angles it walks and looks at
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
      player.gaze = Math.atan2(-forward.x, -forward.z);
      if (!jumped && went > 0.4 * dt) player.way = Math.atan2(-dx, -dz);
      else if (jumped) player.way = player.gaze;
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
  const ripples = createRipples();
  const herds = HERDS.map((place, i) => createHerd(world, place, 100 + i));
  const families = FAMILIES.map((place, i) => createFamily(world, place, 500 + i, ripples.ring));
  const leaps = createLeaps(world, 700, ripples.splash);

  const groups = [...herds, ...families];
  const kinds = [...new Set(groups.map((g) => g.kind))].map((kind) => {
    const animals = groups.filter((g) => g.kind === kind).flatMap((g) => g.animals);
    return { animals, drawing: createDrawing(kind, animals.length) };
  });
  kinds.push({ animals: leaps.fish, drawing: createDrawing('fish', leaps.fish.length) });
  const reflections = kinds.filter(({ animals }) => families.some((f) => f.animals.includes(animals[0]))).map(({ drawing }) => createReflection(drawing));
  const swimmers = families.flatMap((f) => f.animals);
  const small = buildFlocks(world);
  object.add(...kinds.map((k) => k.drawing.mesh), ...reflections.map((r) => r.mesh), ripples.mesh, small.mesh);

  let watch = null;
  return {
    object,
    herds,
    families,
    fish: leaps.fish,
    flocks: small.flocks,

    update(dt, time, camera) {
      watch ??= watchPlayer(camera);
      watch.update(dt);
      const { player, forward } = watch;
      for (const g of groups) if (Math.hypot(g.middle.x - player.x, g.middle.z - player.z) < REACH[g.kind] + BEYOND) g.step(dt, player);
      leaps.step(dt, player);
      for (const { animals, drawing } of kinds) drawing.show(animals, camera.position, forward);
      for (const image of reflections) image.update();
      ripples.update(dt, camera.position, swimmers);
      small.update(dt, player);
    },
  };
}
