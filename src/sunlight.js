// Hands the baked sunlight to the graphics card, where src/air.js looks it up.

import * as THREE from '../vendor/three/three.module.js';
import { airUniforms } from './air.js';

/** @param sunlight what bakeSunlight() returned */
export function useSunlight({ height, ground }, renderer) {
  const { x0, z0, step, nx, nz, data } = height;
  // Half-size floats, because every graphics card can blend between those.
  const halves = new Uint16Array(data.length);
  for (let i = 0; i < data.length; i++) halves[i] = THREE.DataUtils.toHalfFloat(data[i]);
  const heights = new THREE.DataTexture(halves, nx, nz, THREE.RedFormat, THREE.HalfFloatType);
  heights.minFilter = heights.magFilter = THREE.LinearFilter;
  heights.needsUpdate = true;

  const lit = new THREE.DataTexture(ground, nx, nz, THREE.RGFormat, THREE.UnsignedByteType);
  lit.unpackAlignment = 1;
  lit.magFilter = THREE.LinearFilter;
  lit.minFilter = THREE.LinearMipmapLinearFilter;
  lit.generateMipmaps = true;
  lit.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  lit.needsUpdate = true;

  airUniforms.uSunHeight.value = heights;
  airUniforms.uSunGround.value = lit;
  // Texture edges lie half a step outside the first and last points of the grid.
  airUniforms.uSunBox.value.set(x0 - step / 2, z0 - step / 2, 1 / (nx * step), 1 / (nz * step));
}
