// The light of the time of day, for everything that is drawn: the sun or the moon, the light of the sky, the numbers of
// src/times.js for the shaders, and the shadows that are worked into the land. And what mist and rain make of it.

import * as THREE from '../vendor/three/three.module.js';
import { airUniforms } from './air.js';
import { covered, START, TIMES } from './times.js';
import { falling, mistAt } from './weather.js';

const JUMP = 20; // metres up or down in one frame that no walker can do
const mix = (a, b, share) => a * (1 - share) + b * share; // exactly a and exactly b at both ends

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
 * may have a setTime(time) for what the shaders cannot do by themselves, and a setRain(falling), from 0 to 1.
 * Returns { sun, sky, show(id), weather(dt, { mist, rain }, eye) }: call show() as often as you like, nothing happens until the
 * time is another one. And call weather() in every frame, after show(); `eye` is how high the player's eyes are.
 */
export function createDaylight({ scene, sunlight, renderer, parts = [] }) {
  const sun = new THREE.DirectionalLight();
  const sky = new THREE.HemisphereLight();
  scene.fog = new THREE.Fog(0xffffff, 1, 2); // only a switch: the real haze is in the shaders of src/air.js
  scene.add(sun, sun.target, sky);
  const usePictures = createSunPictures(renderer);
  const haze = airUniforms.uAirHaze.value.toArray(); // in clear weather
  let shown;
  let grey; // the present time of day under rain clouds
  let wet = 0; // how much of that is to be seen
  let height; // of the eyes. When the player walks down into the mist, this follows slowly

  /** From one light of the sky to another. */
  function lightSky(dry, rainy, rain) {
    sky.color.setRGB(...dry.above.map((v, i) => mix(v, rainy.above[i], rain)));
    sky.groundColor.setRGB(...dry.below.map((v, i) => mix(v, rainy.below[i], rain)));
    sky.intensity = mix(dry.strength, rainy.strength, rain);
  }

  /** The light of the present time of day, while it rains this hard. */
  function cover(rain) {
    wet = rain;
    const time = TIMES[shown];
    const clear = { uCover: 0, uAirHaze: haze, uMistMore: time.mist, ...time.shown };
    airUniforms.uRain.value = rain;
    for (const [name, value] of Object.entries(grey.shown)) {
      if (typeof value === 'number') airUniforms[name].value = mix(clear[name], value, rain);
      else airUniforms[name].value.fromArray(value.map((v, i) => mix(clear[name][i], v, rain)));
    }
    lightSky(time.sky, grey.sky, rain);
  }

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
    grey = covered(time);
    cover(wet);
    if (sunlight) usePictures(sunlight.from(time.from));
    for (const part of parts) part.setTime?.(time);
  }
  show(START);

  function weather(dt, { mist, rain }, eye) {
    height = Math.abs(eye - height) < JUMP ? mix(height, eye, Math.min(1, dt)) : eye;
    airUniforms.uMist.value.x = mist * mistAt(height);
    if (rain === wet) return;
    cover(rain);
    airUniforms.uFalling.value = falling(rain);
    for (const part of parts) part.setRain?.(falling(rain));
  }
  return { sun, sky, show, weather };
}
