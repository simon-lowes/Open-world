// Everything above the land: the sky, the clouds and the birds.

import * as THREE from '../vendor/three/three.module.js';
import { buildBirds } from './sky/birds.js';
import { buildClouds } from './sky/clouds.js';
import { buildDome } from './sky/dome.js';

/** Add `object` to the scene once, and call `update` every frame with the seconds since the last one and since the start. */
export function buildSky() {
  const birds = buildBirds();
  const object = new THREE.Group();
  object.add(buildDome(), buildClouds(), ...birds.meshes);
  return { object, update: (dt, time, camera) => birds.update(time, camera.position) };
}
