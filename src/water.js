// The river, the streams, the lake and the falls.

import * as THREE from '../vendor/three/three.module.js';
import { airUniforms } from './air.js';
import { buildFalls } from './water/falls.js';
import { bakeMirror } from './water/mirror.js';
import { createPortrait } from './water/portrait.js';
import { fallFragment, fallVertex, surfaceFragment, surfaceVertex } from './water/shaders.js';
import { buildSurface } from './water/surface.js';

/** Build all the water of the valley. Returns { object, update(dt, time, camera, renderer), setTime(time) }, for src/times.js. */
export function buildWater(world) {
  const object = new THREE.Group();
  object.name = 'water';

  const { level, outline } = world.water.lakes[0];
  const middle = [0, 1].map((c) => outline.reduce((sum, p) => sum + p[c], 0) / outline.length);
  const mirror = bakeMirror(world, middle);
  const picture = new THREE.DataTexture(new Uint16Array(mirror.data.length), mirror.size, mirror.size, THREE.RGBAFormat, THREE.HalfFloatType);
  picture.magFilter = picture.minFilter = THREE.LinearFilter;
  const portrait = createPortrait(world.castles?.find((c) => c.id === 'lake'), level);

  const surface = new THREE.Mesh(
    geometry(buildSurface(world), { position: 3, flow: 4, water: 4, layer: 1 }),
    new THREE.ShaderMaterial({
      uniforms: { ...airUniforms, ...portrait.uniforms, uMirror: { value: picture }, uMirrorCentre: { value: new THREE.Vector2(...mirror.centre) } },
      vertexShader: surfaceVertex,
      fragmentShader: surfaceFragment,
      transparent: true,
    }),
  );
  surface.name = 'surface';
  object.add(surface);

  const falls = new THREE.Mesh(
    geometry(buildFalls(world), { position: 3, side: 2, water: 4, mist: 1 }),
    new THREE.ShaderMaterial({ uniforms: airUniforms, vertexShader: fallVertex, fragmentShader: fallFragment, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  );
  falls.name = 'falls';
  falls.renderOrder = 1; // after the surface they fall into
  falls.frustumCulled = false; // the shader moves the corners
  object.add(falls);

  return {
    object,
    // The portrait is drawn before the frame begins: many graphics cards slow down when they have to stop halfway for it.
    update: (dt, time, camera, renderer) => portrait.draw(renderer, camera.position),
    setTime(time) {
      mirror.light(time);
      mirror.data.forEach((v, i) => (picture.image.data[i] = THREE.DataUtils.toHalfFloat(v)));
      picture.needsUpdate = true;
    },
  };
}

function geometry(sheet, sizes) {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of Object.entries(sizes)) g.setAttribute(name, new THREE.Float32BufferAttribute(sheet[name], size));
  g.setIndex(sheet.index);
  return g;
}
