// The fleet of cumulus clouds: where each one stands, and how they are lit and drift.
// The opening view looks north, so the grand ones stand there, behind the far mountains.

import * as THREE from '../../vendor/three/three.module.js';
import { airUniforms } from '../air.js';
import { buildCloud } from './cloudshape.js';
import { SKY_GLSL } from './dome.js';

const DRIFT = 1.5; // metres per second, towards the west like the cloud shadows on the land
const SPAN = 16000; // a cloud that drifts this far west comes back in the east

/**
 * at: [x, z] of the middle. base: height of the underside.
 * Shape (see buildCloud): row or tuft as [width, height], or towers placed by hand for the ones that matter most.
 * seed: picks the billows. Each was chosen by eye, and any change of seed, size or distance gives a different cloud.
 */
const FLEET = [
  // North. The giant to the right of the hero peak, a long bank to its left, small ones between for depth.
  {
    at: [4420, -9500], base: 1750, seed: 1,
    towers: [[-2100, 100, 520, 600], [-1250, 0, 1150, 800], [-250, 0, 2480, 880], [770, 150, 1900, 740], [1650, -100, 980, 680], [2450, 100, 420, 480]],
  },
  {
    at: [-6400, -8100], base: 1700, seed: 4,
    towers: [[-2000, 0, 620, 650], [-1000, 200, 1450, 850], [0, -100, 1050, 750], [900, 100, 760, 620], [1900, 0, 420, 480]],
  },
  { at: [650, -11400], base: 1900, seed: 2, row: [1800, 850] },
  { at: [-2700, -4700], base: 2050, seed: 6, row: [1700, 420] },
  { at: [1750, -7600], base: 1950, seed: 20, tuft: [700, 230] },
  { at: [7700, -6000], base: 1800, seed: 9, row: [3000, 1500] },
  // East, where the low sun falls full on them.
  { at: [11800, -7400], base: 1750, seed: 5, row: [4200, 1900] },
  { at: [9200, 1800], base: 1850, seed: 2, row: [2000, 700] },
  { at: [8600, 6200], base: 1750, seed: 7, row: [3400, 1700] },
  // South, behind the ledge.
  { at: [3600, 9800], base: 1750, seed: 10, row: [3300, 1850] },
  { at: [-3900, 11000], base: 1700, seed: 3, row: [3600, 1200] },
  // West, under the sun.
  { at: [-9400, 6600], base: 1700, seed: 5, row: [3300, 1150] },
  { at: [-10500, -2900], base: 1850, seed: 2, row: [2300, 850] },
  // Overhead, small and few.
  { at: [-1200, -900], base: 2250, seed: 3, tuft: [620, 190] },
  { at: [2300, -1700], base: 2100, seed: 17, tuft: [950, 270] },
  { at: [3300, -900], base: 2150, seed: 22, tuft: [420, 130] },
  { at: [1100, 3100], base: 2150, seed: 25, tuft: [760, 230] },
  { at: [-4300, 900], base: 2050, seed: 8, tuft: [980, 300] },
];

const vertexShader = /* glsl */ `
${SKY_GLSL}
uniform vec3 uCloudLow;
uniform vec3 uCloudHigh;
uniform vec3 uCloudSun;
attribute vec3 aLight; // how much sun and open sky a facet sees, and its own slight shade
attribute float aHome; // where the middle of the cloud stood at the start
varying vec3 vColor;
varying vec3 vWorld;
varying vec4 vMelt; // the sky behind, and how far the cloud has melted into it
void main() {
  float middle = mod( aHome - uTime * ${DRIFT.toFixed(1)} + ${SPAN.toFixed(1)}, ${(SPAN * 2).toFixed(1)} ) - ${SPAN.toFixed(1)};
  vec3 p = vec3( position.x * modelMatrix[ 0 ][ 0 ] + middle, position.yz ); // in the morning the cloud is turned over
  vWorld = p;
  vec3 shade = mix( uCloudLow, uCloudHigh, aLight.y );
  vColor = shade + uCloudSun * pow( vec3( aLight.x ), vec3( 1.2, 1.05, 0.9 ) ); // dim light is less golden
  vColor *= 0.95 + 0.1 * aLight.z;
  // The feet of far clouds sink into the haze, and a cloud is gone before it jumps from the west to the east. In the rain
  // there is hardly anything left of them.
  vec3 view = p - cameraPosition;
  float far = length( view );
  float feet = 0.6 * ( 1.0 - smoothstep( 0.04, 0.2, view.y / far ) ) * smoothstep( 4000.0, 11000.0, far );
  vMelt = vec4( skyColor( view / far ), max( max( feet, 0.8 * uRain ), smoothstep( 0.76, 0.98, abs( middle ) / ${SPAN.toFixed(1)} ) ) );
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
}
`;

const fragmentShader = /* glsl */ `
${SKY_GLSL}
varying vec3 vColor;
varying vec3 vWorld;
varying vec4 vMelt;
void main() {
  vec3 rd = normalize( vWorld - cameraPosition );
  vec3 c = mix( inHaze( vColor, vWorld ), vMelt.rgb, vMelt.a ) * rainClouds( rd );
  if ( uMist.x > 0.0 ) c = skyInMist( c, cameraPosition, rd );
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** The corners of the space the player can look from, measured from the cloud, wherever it has drifted to. */
function seenFrom({ at: [, z], base }) {
  const corners = [];
  for (const x of [-SPAN, SPAN]) for (const y of [80, 600]) for (const v of [-1700, 1600]) corners.push([x, y - base, v - z]);
  return corners;
}

export function buildClouds() {
  const shapes = FLEET.map((cloud) => {
    const distance = Math.hypot(...cloud.at, cloud.base);
    const cell = cloud.tuft ? cloud.tuft[0] / 23 : 8 + distance * 0.0096;
    return buildCloud({ ...cloud, cell, seenFrom: seenFrom(cloud) });
  });
  const corners = shapes.reduce((sum, s) => sum + s.position.length / 3, 0);
  const position = new Float32Array(corners * 3);
  const light = new Uint8Array(corners * 3);
  const home = new Float32Array(corners);
  let at = 0;
  shapes.forEach((shape, i) => {
    const { at: [x, z], base } = FLEET[i];
    const n = shape.position.length / 3;
    position.set(shape.position, at * 3);
    light.set(shape.light, at * 3);
    home.fill(x, at, at + n);
    for (let c = at; c < at + n; c++) {
      position[c * 3 + 1] += base;
      position[c * 3 + 2] += z;
    }
    at += n;
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('aLight', new THREE.BufferAttribute(light, 3, true));
  geometry.setAttribute('aHome', new THREE.BufferAttribute(home, 1));
  const clouds = new THREE.Mesh(geometry, new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: airUniforms }));
  clouds.name = 'clouds';
  clouds.frustumCulled = false;
  clouds.renderOrder = 9; // after the land, just before the sky, so what a mountain hides costs nothing
  return clouds;
}
