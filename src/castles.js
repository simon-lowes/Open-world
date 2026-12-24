// Turns the shapes from src/castles/ into things to look at: one mesh per castle, and flags that wave.

import * as THREE from '../vendor/three/three.module.js';
import { withAir } from './air.js';

export function makeCastles(castles) {
  const object = new THREE.Group();
  const material = withAir(new THREE.MeshLambertMaterial({ vertexColors: true }));
  for (const castle of castles) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(castle.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(castle.normals, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(castle.colors, 3));
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    object.add(mesh);
  }
  return { object, update() {} };
}
