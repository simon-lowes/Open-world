// What the drawn things of the adventure have in common.

import * as THREE from '../../vendor/three/three.module.js';
import { withAir } from '../air.js';

/** Puts a material into the world's air. As on rocks and animals, its shady side is never as dark as a wall. `more(shader)` can change more. */
export function shaded(material, more = () => {}) {
  material.onBeforeCompile = (shader) => {
    more(shader);
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', /* glsl */ `
#include <lights_fragment_end>
reflectedLight.indirectDiffuse *= 2.1 + 0.8 * dot( normal, ( viewMatrix * vec4( uSunDir, 0.0 ) ).xyz );`);
  };
  return withAir(material);
}

/** A mesh from plain lists of numbers: three of each for every corner. Without `normal` it has flat facets. */
export function meshOf({ position, normal, color, ...more }, material) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries({ position, normal, color })) if (list) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, 3));
  for (const [name, list] of Object.entries(more)) geometry.setAttribute(name, new THREE.Float32BufferAttribute(list, list.length / (position.length / 3)));
  if (!normal) geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
