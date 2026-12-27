// Everything above the land: the sky, the stars, the clouds and the birds.

import * as THREE from '../vendor/three/three.module.js';
import { buildBirds } from './sky/birds.js';
import { buildClouds } from './sky/clouds.js';
import { buildDome } from './sky/dome.js';
import { buildStars } from './sky/stars.js';

/**
 * Add `object` to the scene once, and call `update` every frame with the seconds since the last one and since the start.
 * setTime() takes one of the times of day from src/times.js.
 */
export function buildSky() {
  const birds = buildBirds();
  const flying = new THREE.Group().add(...birds.meshes);
  const clouds = buildClouds();
  const stars = buildStars();
  const object = new THREE.Group();
  object.add(buildDome(), stars, clouds, flying);
  return {
    object,
    update(dt, time, camera) {
      if (flying.visible) birds.update(time, camera.position);
    },
    setTime({ from, shown, asleep }) {
      clouds.scale.x = from[0] > 0 ? -1 : 1; // the light on them is worked out for a sun in the west
      stars.visible = shown.uStars > 0;
      flying.visible = !asleep;
    },
  };
}
