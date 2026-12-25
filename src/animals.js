// The animals of the valley.

import * as THREE from '../vendor/three/three.module.js';
import { createDrawing } from './animals/drawing.js';
import { createHerd } from './animals/herd.js';
import { HERDS } from './layout.js';

const AWAY = 780; // metres from the player at which a herd stands still, because nobody can see it
const JUMP = 20; // metres in one frame that no walker can do

export function buildAnimals(world) {
  const object = new THREE.Group();
  const herds = HERDS.map((place, i) => createHerd(world, place, 100 + i));
  const kinds = [...new Set(HERDS.map((h) => h.kind))].map((kind) => {
    const animals = herds.filter((h) => h.kind === kind).flatMap((h) => h.animals);
    const drawing = createDrawing(kind, animals.length);
    object.add(drawing.mesh);
    return { animals, drawing };
  });

  const player = { x: Infinity, z: 0, speed: 0 };
  const forward = new THREE.Vector3();
  return {
    object,
    herds,

    update(dt, time, camera) {
      const { x, z } = camera.position;
      const went = Math.hypot(x - player.x, z - player.z);
      const speed = went > JUMP || dt <= 0 ? 0 : went / dt;
      player.speed += (speed - player.speed) * Math.min(1, dt * 6); // evened out over a few frames
      player.x = x;
      player.z = z;
      for (const herd of herds) if (Math.hypot(herd.middle.x - x, herd.middle.z - z) < AWAY) herd.step(dt, player);
      camera.getWorldDirection(forward);
      for (const { animals, drawing } of kinds) drawing.show(animals, camera.position, forward);
    },
  };
}
