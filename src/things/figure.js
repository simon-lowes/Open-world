// Draws the old keeper: four parts that turn about their joints, and the blade in the right hand until the player has it.

import * as THREE from '../../vendor/three/three.module.js';
import { meshOf, shaded } from './drawing.js';
import { JOINTS, keeperShape, PART } from './keeper.js';
import { swordShape } from './sword.js';

const rad = Math.PI / 180;
const GRIP = [0.155, 0.665, -0.41]; // where the right hand holds the blade ...
const EMBERS = [0.02, 0.13, -1.28]; // ... and where its point is, in the fire

export function makeKeeper() {
  const shape = keeperShape();
  const object = new THREE.Group();
  const material = shaded(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  const parts = JOINTS.map((joint, part) => {
    const own = { position: [], normal: [], color: [] };
    shape.part.forEach((p, i) => {
      if (p !== part) return;
      own.position.push(...joint.map((v, k) => shape.position[i * 3 + k] - v));
      for (const name of ['normal', 'color']) own[name].push(...shape[name].slice(i * 3, i * 3 + 3));
    });
    const mesh = meshOf(own, material);
    mesh.position.set(...joint);
    mesh.rotation.order = 'YXZ';
    object.add(mesh);
    return mesh;
  });
  const blade = meshOf(swordShape(), material);
  const [grip, embers] = [GRIP, EMBERS].map((v) => new THREE.Vector3(...v));
  const along = embers.sub(grip).normalize();
  blade.position.copy(grip).addScaledVector(along, 0.04).sub(parts[PART.armR].position); // held near its end
  blade.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), along);
  parts[PART.armR].add(blade);
  return {
    object,
    blade,
    /** Where the head looks, in degrees, how far the left hand is lifted, and the time in seconds, for the breath. */
    pose({ yaw, pitch }, lift, time) {
      const breath = Math.sin(time * 1.6);
      parts[PART.head].rotation.set(pitch * rad + breath * 0.012, yaw * rad, 0);
      parts[PART.body].scale.y = 1 + breath * 0.004;
      parts[PART.armL].rotation.set(lift * rad, lift * 0.35 * rad, 0);
      parts[PART.armR].rotation.x = breath * 0.01;
    },
  };
}
