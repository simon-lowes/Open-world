// What flies about, drawn: all of it in one go, as small stones. Where each of them is comes from bits.js.

import * as THREE from '../../vendor/three/three.module.js';
import { stone } from '../folk/stones.js';
import { meshOf, shaded } from './drawing.js';

const EARTH = [0.3, 0.25, 0.18];

/** Small stones that fly about, `most` of them at once. show(list) with { x, y, z, size, turn, paint?, warm? } for each. */
export function makeFlying(most) {
  const { position, color } = stone({ size: [2, 1.7, 1.9], seed: 31, block: 1.5, cuts: 7 });
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const mesh = new THREE.InstancedMesh(meshOf({ position, color }, material).geometry, shaded(material, (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float warm;\nvarying float vWarm;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWarm = warm;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWarm;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vWarm * 2.2 * diffuseColor.rgb;\ndiffuseColor.rgb *= 1.0 - 0.85 * vWarm;');
  }), most);
  const warm = new THREE.InstancedBufferAttribute(new Float32Array(most), 1);
  mesh.geometry.setAttribute('warm', warm);
  mesh.setColorAt(0, new THREE.Color());
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  const [matrix, turned, place, paint, size, axis] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Color(), new THREE.Vector3(), new THREE.Vector3(0.48, 0.6, 0.64)];
  return {
    mesh,
    show(list) {
      mesh.count = Math.min(most, list.length);
      mesh.visible = mesh.count > 0;
      if (!mesh.visible) return;
      for (let i = 0; i < mesh.count; i++) {
        const bit = list[i];
        // The last fifth of their time they shrink.
        const share = bit.life ? Math.min(1, (5 * bit.left) / bit.life) : 1;
        matrix.compose(place.set(bit.x, bit.y, bit.z), turned.setFromAxisAngle(axis, bit.turn), size.setScalar(bit.size * share));
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, paint.setRGB(...(bit.paint ?? EARTH)));
        warm.setX(i, bit.warm ?? 0);
      }
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = warm.needsUpdate = true;
    },
  };
}
