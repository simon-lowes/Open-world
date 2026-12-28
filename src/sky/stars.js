// The stars: points on the inside of the sky, in one draw. Mountains and clouds hide them, and near the horizon the haze does.

import * as THREE from '../../vendor/three/three.module.js';
import { AIR_GLSL, airUniforms } from '../air.js';
import { pointed } from '../things/points.js';
import { lerp, random } from '../world/noise.js';
import { MILKY_WAY } from './dome.js';

const FAR = 24000; // metres
const [SCATTERED, IN_THE_BAND] = [1500, 900];
const TINTS = [[1, 0.98, 0.95], [0.75, 0.85, 1], [0.86, 0.92, 1], [1, 0.85, 0.66], [0.93, 0.95, 1]];

const vertexShader = /* glsl */ `
${AIR_GLSL}
uniform float uStars;
uniform float uTall;
attribute vec3 tint;
attribute vec2 star; // how bright it is, from 0 to 1, and its place in the rhythm
varying vec3 vColor;
void main() {
  float up = position.y / ${FAR.toFixed(1)};
  float twinkle = 1.0 - ( 0.35 - 0.25 * up ) * ( 0.5 + 0.5 * sin( uTime * ( 2.0 + 3.0 * star.y ) + star.y * 70.0 ) );
  vColor = tint * uStars * twinkle * ( 0.3 + 0.9 * star.x ) * smoothstep( 0.02, 0.24, up );
  if ( uMist.x > 0.0 ) vColor *= skyThroughMist( cameraPosition, normalize( position ) );
  gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 );
  gl_PointSize = uTall / 720.0 * mix( 1.7, 5.2, star.x );
}
`;

const fragmentShader = /* glsl */ `
varying vec3 vColor;
void main() {
  float off = length( gl_PointCoord * 2.0 - 1.0 );
  gl_FragColor = vec4( vColor * ( 1.0 - smoothstep( 0.35, 1.0, off ) ), 1.0 );
}
`;

export function buildStars() {
  const rand = random(4711);
  const pole = new THREE.Vector3(...MILKY_WAY).normalize();
  const at = new THREE.Vector3();
  const position = [];
  const tint = [];
  const star = [];
  while (star.length / 2 < SCATTERED + IN_THE_BAND) {
    const band = star.length / 2 >= SCATTERED;
    const turn = rand() * Math.PI * 2;
    const y = rand();
    at.set(Math.cos(turn) * Math.sqrt(1 - y * y), y, Math.sin(turn) * Math.sqrt(1 - y * y));
    if (band) {
      // Drawn in towards the middle of the band
      const off = at.dot(pole);
      at.addScaledVector(pole, off * lerp(-1, -0.7, rand())).normalize();
    }
    if (at.y < 0.02) continue;
    position.push(at.x * FAR, at.y * FAR, at.z * FAR);
    tint.push(...TINTS[Math.floor(rand() * TINTS.length)]);
    star.push(band ? 0.3 * rand() ** 3 : rand() ** 4, rand()); // many are faint, few are bright
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
  geometry.setAttribute('star', new THREE.Float32BufferAttribute(star, 2));
  const material = new THREE.ShaderMaterial({
    vertexShader, fragmentShader, uniforms: { ...airUniforms, uTall: { value: 720 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const stars = pointed(material, geometry, 11); // after the sky
  stars.name = 'stars';
  return stars;
}
