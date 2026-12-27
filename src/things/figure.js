// Draws the old keeper, with the blade in the right hand until the player has it, and the people in the lake castle.

import * as THREE from '../../vendor/three/three.module.js';
import { meshOf, shaded } from './drawing.js';
import { JOINTS, keeperShape, PART } from './keeper.js';
import { neckOf, personShape } from './person.js';
import { swordShape } from './sword.js';

const rad = Math.PI / 180;
const GRIP = [0.155, 0.665, -0.41]; // where the right hand holds the blade ...
const EMBERS = [0.02, 0.13, -1.28]; // ... and where its point is, in the fire

const cloth = () => shaded(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));

/** A figure of several parts, each of which turns about its joint. `shape.part` says which part a corner belongs to. */
function jointed(shape, joints, material) {
  const object = new THREE.Group();
  const parts = joints.map((joint, part) => {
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
  return { object, parts };
}

export function makeKeeper() {
  const material = cloth();
  const { object, parts } = jointed(keeperShape(), JOINTS, material);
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

/** One of the people in the lake castle (src/castles/people.js). Pip can be had without the `hat`. */
export function makePerson(person, options) {
  const { object, parts: [body, head] } = jointed(personShape(person.id, options), [[0, 0, 0], neckOf(person)], cloth());
  head.name = 'head';
  return {
    object,
    /** Where the head looks, in degrees, and the time in seconds, for the breath. */
    pose({ yaw, pitch }, time) {
      const breath = Math.sin(time * 1.5);
      head.rotation.set(pitch * rad + breath * 0.01, yaw * rad, 0);
      body.scale.y = 1 + breath * 0.003;
    },
  };
}
