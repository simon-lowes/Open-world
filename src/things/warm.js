// Things that hold the summer: the three summerstones and the pebbles for the pocket. They glow like alabaster with a flame
// behind it, brighter where one looks straight into them. What their light does to things around them is in src/air.js.

import * as THREE from '../../vendor/three/three.module.js';
import { withAir } from '../air.js';
import { lin } from '../config.js';
import { stone } from '../folk/stones.js';
import { meshOf, shaded } from './drawing.js';

const GLOW = /* glsl */ `
float into = pow( abs( dot( normal, normalize( vViewPosition ) ) ), 1.6 );
float pulse = 0.9 + 0.1 * sin( uTime * 1.57 );
totalEmissiveRadiance += mix( vec3( 0.7, 0.21, 0.035 ), vec3( 1.7, 0.78, 0.2 ), into ) * pulse * vColor.r;
diffuseColor.rgb *= 0.16; // its own light is brighter than what falls on it
`;

function makeAmber() {
  const material = new THREE.MeshLambertMaterial({ color: new THREE.Color(...lin(0xd9a45b)), flatShading: true, vertexColors: true });
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', GLOW);
  };
  return withAir(material);
}
const amber = makeAmber();

/** A stone that stands on 0. */
function standing(is, up) {
  const { position, color } = stone(is);
  return { position: position.map((v, i) => (i % 3 === 1 ? v + up : v)), color };
}

function warm(shape) {
  const mesh = meshOf(shape, amber);
  mesh.castShadow = false; // it is a light itself
  return mesh;
}

/** The size of a loaf of bread. `i` says which of the three. */
export const makeSummerstone = (i) => warm(standing({ size: [0.32, 0.24, 0.27], seed: 5 + 4 * i, block: 1.5, cuts: 13 }, 0.11));

/** All the pebbles in one mesh. show(ids) with those that nobody has taken yet; `pebbles` is a list of { id, x, y, z }. */
export function makePebbles(pebbles) {
  const { geometry } = warm(standing({ size: [0.12, 0.09, 0.1], seed: 12, block: 1.6, cuts: 10 }, 0.04));
  const mesh = new THREE.InstancedMesh(geometry, amber, pebbles.length);
  mesh.receiveShadow = true;
  const matrix = new THREE.Matrix4();
  return {
    mesh,
    show(ids) {
      const left = pebbles.filter((p) => ids.includes(p.id));
      left.forEach(({ x, y, z }, i) => mesh.setMatrixAt(i, matrix.makeRotationY(i * 2.4).setPosition(x, y, z)));
      mesh.count = left.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    },
  };
}

/** The shelf of rock behind the falling water, with room for one summerstone. Its top is at 0. */
export function makeShelf() {
  const { position, color } = stone({ size: [0.85, 0.3, 0.7], seed: 23, block: 1.6, cuts: 10 });
  const rock = lin(0x9c8f83);
  return meshOf(
    { position: position.map((v, i) => (i % 3 === 1 ? v - 0.15 : v)), color: color.map((v, i) => v * rock[i % 3]) },
    shaded(new THREE.MeshLambertMaterial({ vertexColors: true })),
  );
}
