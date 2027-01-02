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

  const centreOf = ({ outline }) => [0, 1].map((c) => outline.reduce((sum, p) => sum + p[c], 0) / outline.length);
  const lakeEntries = world.water.lakes.slice(0, 2).map((lake) => {
    const middle = centreOf(lake);
    const mirror = bakeMirror(world, middle);
    const picture = new THREE.DataTexture(new Uint16Array(mirror.data.length), mirror.size, mirror.size, THREE.RGBAFormat, THREE.HalfFloatType);
    picture.magFilter = picture.minFilter = THREE.LinearFilter;
    let castle = null;
    let best = 650;
    for (const c of world.castles ?? []) {
      const d = Math.hypot(c.x - middle[0], c.z - middle[1]);
      if (d < best) {
        best = d;
        castle = c;
      }
    }
    return { level: lake.level, lakeMiddle: middle, mirror, picture, castle };
  });
  const south = lakeEntries[0];
  const north = lakeEntries[1] ?? south;
  const portrait = createPortrait(lakeEntries);

  const surface = new THREE.Mesh(
    geometry(buildSurface(world), { position: 3, flow: 4, water: 4, layer: 1 }),
    new THREE.ShaderMaterial({
      uniforms: {
        ...airUniforms,
        ...portrait.uniforms,
        uMirror: { value: south.picture },
        uMirrorCentre: { value: new THREE.Vector2(...south.mirror.centre) },
        uMirrorNorth: { value: north.picture },
        uMirrorNorthCentre: { value: new THREE.Vector2(...north.mirror.centre) },
      },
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
    update: (dt, time, camera, renderer) => portrait.draw(renderer, camera.position, airUniforms.uEffects.value),
    setTime(time) {
      for (const { mirror, picture } of lakeEntries) {
        mirror.light(time);
        mirror.data.forEach((v, i) => (picture.image.data[i] = THREE.DataUtils.toHalfFloat(v)));
        picture.needsUpdate = true;
      }
    },
  };
}

function geometry(sheet, sizes) {
  const g = new THREE.BufferGeometry();
  for (const [name, size] of Object.entries(sizes)) g.setAttribute(name, new THREE.Float32BufferAttribute(sheet[name], size));
  g.setIndex(sheet.index);
  return g;
}
