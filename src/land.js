// Turns the finished land into meshes, cut into blocks so the graphics card can skip what is out of view.

import * as THREE from '../vendor/three/three.module.js';
import { withAir } from './air.js';

const BLOCK = 640; // metres, inside the two valleys
const VALLEY = 1500;
const NORTH = -2650;
const SOUTH = 1800;

/** Which block a triangle belongs to: a square in either valley, a slice of the ring outside them. */
function blockOf(x, z) {
  if (Math.abs(x) < VALLEY && z > NORTH && z < SOUTH) {
    return Math.floor((x + VALLEY) / BLOCK) + 10 * Math.floor((z - NORTH) / BLOCK);
  }
  const slice = Math.floor(((Math.atan2(z, x) + Math.PI) / (2 * Math.PI)) * 11.999);
  return 1000 + slice + (Math.hypot(x, z) > 5000 ? 100 : 0);
}

export function buildLandMeshes(world) {
  const { land } = world;
  const { x, z, height, triangles, normals, colors, count } = land;
  const blocks = new Map();
  const home = new Int32Array(count);
  for (let t = 0; t < count; t++) {
    const [a, b, c] = [triangles[t * 3], triangles[t * 3 + 1], triangles[t * 3 + 2]];
    home[t] = blockOf((x[a] + x[b] + x[c]) / 3, (z[a] + z[b] + z[c]) / 3);
    blocks.set(home[t], (blocks.get(home[t]) ?? 0) + 1);
  }
  const parts = new Map();
  for (const [id, size] of blocks) {
    parts.set(id, {
      at: 0,
      position: new Float32Array(size * 9),
      normal: new Int8Array(size * 12),
      color: new Uint16Array(size * 12),
      sun: new Uint8Array(size * 12),
    });
  }
  for (let t = 0; t < count; t++) {
    const p = parts.get(home[t]);
    const n = t * 3;
    for (let k = 0; k < 3; k++) {
      const corner = triangles[n + k];
      const at = p.at++;
      p.position[at * 3] = x[corner];
      p.position[at * 3 + 1] = height[corner];
      p.position[at * 3 + 2] = z[corner];
      for (let c = 0; c < 3; c++) {
        p.normal[at * 4 + c] = Math.round(normals[n + c] * 127);
        p.color[at * 4 + c] = Math.round(Math.min(1, colors[n + c]) * 65535);
      }
      p.color[at * 4 + 3] = 65535;
      for (let c = 0; c < 4; c++) p.sun[at * 4 + c] = land.suns ? land.suns[t * 4 + c] : 255;
    }
  }

  const material = withAir(new THREE.MeshLambertMaterial({ vertexColors: true }), { land: true });
  const object = new THREE.Group();
  for (const [id, p] of parts) {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(p.position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(p.normal, 4, true));
    geometry.setAttribute('color', new THREE.BufferAttribute(p.color, 4, true));
    geometry.setAttribute('aSun', new THREE.BufferAttribute(p.sun, 4, true));
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, material);
    mesh.receiveShadow = true;
    mesh.castShadow = id < 1000;
    mesh.matrixAutoUpdate = false;
    object.add(mesh);
  }
  return object;
}
