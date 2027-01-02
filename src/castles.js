// Turns the shapes from src/castles/ and src/finds/ into things to look at: one mesh per building, one for all their flags,
// and one for all their fires.

import * as THREE from '../vendor/three/three.module.js';
import { withAir } from './air.js';
import { WINDOW_GLSL } from './castles/windows.js';
import { makeFlames } from './flames.js';

const WIND = [0.865, 0.502]; // where it blows to, in x and z: the same way as in src/plants/material.js
const FOLDS = 6; // flat pieces along the length of a flag

const WAVE_INPUT = /* glsl */ `
#include <common>
uniform float uTime;
attribute vec3 cloth; // how far from the pole, from 0 to 1; length of the flag; its place in the rhythm
`;

// Waves run from the pole to the tail and grow on the way. Between gusts the flag hangs lower.
const WAVE = /* glsl */ `
vec3 transformed = position;
float gust = 0.5 + 0.5 * sin( uTime * 0.55 + cloth.z );
float wave = sin( uTime * 4.4 - cloth.x * 8.0 + cloth.z * 3.0 ) * ( 0.05 + 0.05 * gust ) + 0.12 * sin( uTime * 0.7 + cloth.z * 2.0 );
transformed.xz += vec2( ${-WIND[1]}, ${WIND[0]} ) * wave * cloth.x * cloth.y;
transformed.y -= cloth.x * cloth.x * cloth.y * ( 0.34 - 0.24 * gust );
`;

function geometryOf(attributes) {
  const geometry = new THREE.BufferGeometry();
  for (const [name, values] of Object.entries(attributes)) {
    geometry.setAttribute(name, values instanceof Float32Array ? new THREE.BufferAttribute(values, 3) : new THREE.Float32BufferAttribute(values, 3));
  }
  return geometry;
}

/** All flags in one piece: each one narrows towards its tail and ends in two points. */
function flagGeometry(flags) {
  const position = [];
  const color = [];
  const cloth = [];
  flags.forEach((flag, i) => {
    const corner = ([fold, row], shade) => {
      const far = fold / FOLDS;
      const [top, bottom] = [-0.1 * far * flag.width, (-1 + 0.3 * far) * flag.width];
      position.push(flag.x + WIND[0] * far * flag.length, flag.y + top + ((bottom - top) * row) / 2, flag.z + WIND[1] * far * flag.length);
      color.push(...flag.color.map((c) => c * shade));
      cloth.push(far, flag.length, i * 1.7);
    };
    const triangle = (...corners) => {
      const shade = 0.94 + 0.12 * ((corners[0][0] * 5 + corners[1][1] * 3) % 4) / 3;
      for (const c of corners) corner(c, shade);
    };
    for (let k = 0; k + 1 < FOLDS; k++) {
      for (const row of [0, 1]) {
        triangle([k, row], [k, row + 1], [k + 1, row]);
        triangle([k + 1, row], [k, row + 1], [k + 1, row + 1]);
      }
    }
    triangle([FOLDS - 1, 0], [FOLDS - 1, 1], [FOLDS, 0]);
    triangle([FOLDS - 1, 1], [FOLDS - 1, 2], [FOLDS, 2]);
  });
  const geometry = geometryOf({ position, color, cloth });
  geometry.computeVertexNormals();
  return geometry;
}

/** `buildings` is a list of what buildCastle() and buildFinds() returned. */
export function makeBuildings(buildings) {
  const object = new THREE.Group();
  const stone = new THREE.MeshLambertMaterial({ vertexColors: true });
  stone.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 pane;\nvarying vec2 vPane;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPane = pane;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `varying vec2 vPane;\n${WINDOW_GLSL}\nvoid main() {`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += windowLight( vPane );');
  };
  withAir(stone, { walls: true });
  const casters = [];
  for (const { positions, normals, colors, panes } of buildings) {
    const geometry = geometryOf({ position: positions, normal: normals, color: colors });
    geometry.setAttribute('pane', new THREE.BufferAttribute(panes, 2, true));
    geometry.computeBoundingSphere();
    const mesh = new THREE.Mesh(geometry, stone);
    mesh.castShadow = mesh.receiveShadow = true;
    object.add(mesh);
    const { center, radius } = geometry.boundingSphere;
    casters.push({ mesh, center, reach: radius + 130 });
  }

  const cloth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true });
  cloth.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', WAVE_INPUT).replace('#include <begin_vertex>', WAVE);
  };
  const flags = new THREE.Mesh(flagGeometry(buildings.flatMap((b) => b.flags)), withAir(cloth));
  flags.geometry.computeBoundingSphere();
  flags.receiveShadow = true;
  object.add(flags, makeFlames(buildings.flatMap((b) => b.fires)));

  return {
    object,
    update(dt, time, camera) {
      if (!camera) return;
      for (const caster of casters) caster.mesh.castShadow = camera.position.distanceTo(caster.center) < caster.reach;
    },
  }; // flags and flames follow the clock that everything in the air shares
}
