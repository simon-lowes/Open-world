// The great lamp, drawn: its table under rime, and the summerstones in its cups. Its flame is one of src/flames.js.

import * as THREE from '../../vendor/three/three.module.js';
import { meshOf, shaded } from './drawing.js';
import { CUPS, tableShape } from './lamp.js';
import { makeSummerstone } from './warm.js';

/**
 * The great lamp. show(frost, set): how much rime is left on it, from 0 to 1, and whether the summerstones stand in it.
 */
export function makeLamp() {
  const object = new THREE.Group();
  const stones = new THREE.Group();
  stones.name = 'in the lamp';
  const uFrost = { value: 1 };
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true });
  const table = meshOf(tableShape(), shaded(material, (shader) => {
    shader.uniforms.uFrost = uFrost;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float frost;\nvarying float vFrost;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFrost = frost;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uFrost;\nvarying float vFrost;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.5, 0.57, 0.59 ), 0.75 * uFrost * vFrost );');
  }));
  CUPS.forEach(([x, y, z], i) => {
    const mesh = makeSummerstone(i);
    mesh.scale.setScalar(0.85);
    mesh.position.set(x, y, z);
    mesh.rotation.y = i * 2;
    stones.add(mesh);
  });
  object.add(table, stones);
  return {
    object,
    show(frost, set) {
      uFrost.value = frost;
      stones.visible = set;
    },
  };
}
