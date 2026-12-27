// The light of the time of day, for everything that is drawn: the sun or the moon, the light of the sky, the numbers of
// src/times.js for the shaders, and the shadows that are worked into the land.

import * as THREE from '../vendor/three/three.module.js';
import { airUniforms } from './air.js';
import { START, TIMES } from './times.js';

/** The shadows of the valley as two pictures on the graphics card, which src/air.js looks up. */
function createSunPictures(renderer) {
  let heights;
  let lit;
  return ({ height, ground }) => {
    const { x0, z0, step, nx, nz, data } = height;
    // Half-size floats, because every graphics card can blend between those.
    const halves = heights?.image.data ?? new Uint16Array(data.length);
    for (let i = 0; i < data.length; i++) halves[i] = THREE.DataUtils.toHalfFloat(data[i]);
    if (!heights) {
      heights = new THREE.DataTexture(halves, nx, nz, THREE.RedFormat, THREE.HalfFloatType);
      heights.minFilter = heights.magFilter = THREE.LinearFilter;
      lit = new THREE.DataTexture(new Uint8Array(ground.length), nx, nz, THREE.RGFormat, THREE.UnsignedByteType);
      lit.unpackAlignment = 1;
      lit.magFilter = THREE.LinearFilter;
      lit.minFilter = THREE.LinearMipmapLinearFilter;
      lit.generateMipmaps = true;
      lit.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
      airUniforms.uSunHeight.value = heights;
      airUniforms.uSunGround.value = lit;
      // Texture edges lie half a step outside the first and last points of the grid.
      airUniforms.uSunBox.value.set(x0 - step / 2, z0 - step / 2, 1 / (nx * step), 1 / (nz * step));
    }
    lit.image.data.set(ground);
    heights.needsUpdate = lit.needsUpdate = true;
  };
}

/**
 * Puts the light into the scene. `sunlight` as from createSunlight(); without it everything is in full sun. Each of `parts`
 * may have a setTime(time) for what the shaders cannot do by themselves.
 * Returns { sun, sky, show(id) }: call show() as often as you like, nothing happens until the time is another one.
 */
export function createDaylight({ scene, sunlight, renderer, parts = [] }) {
  const sun = new THREE.DirectionalLight();
  const sky = new THREE.HemisphereLight();
  scene.fog = new THREE.Fog(0xffffff, 1, 2); // only a switch: the real haze is in the shaders of src/air.js
  scene.add(sun, sun.target, sky);
  const usePictures = createSunPictures(renderer);
  let shown;

  function show(id) {
    const name = Object.hasOwn(TIMES, id) ? id : START;
    if (name === shown) return;
    shown = name;
    const time = TIMES[name];
    for (const [uniform, value] of Object.entries(time.shown)) {
      if (typeof value === 'number') airUniforms[uniform].value = value;
      else airUniforms[uniform].value.fromArray(value);
    }
    airUniforms.uSunDir.value.fromArray(time.from);
    airUniforms.uSunPick.value.fromArray(Object.keys(TIMES).map((other) => (other === name ? 1 : 0)));
    sun.color.setRGB(...time.sun.color);
    sun.intensity = time.sun.strength;
    sun.position.set(...time.from).multiplyScalar(300);
    sky.color.setRGB(...time.sky.above);
    sky.groundColor.setRGB(...time.sky.below);
    sky.intensity = time.sky.strength;
    if (sunlight) usePictures(sunlight.from(time.from));
    for (const part of parts) part.setTime?.(time);
  }
  show(START);
  return { sun, sky, show };
}
