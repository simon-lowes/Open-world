// A thread of smoke: one tube with flat sides that waves, leans with the wind, widens and fades. It moves in the shader. Its
// edges are soft, and it is thin for whoever stands beside it, so that it looks neither like glass nor like a beam of light.

import * as THREE from '../../vendor/three/three.module.js';
import { withAir } from '../air.js';
import { lin } from '../config.js';
import { TIMES } from '../times.js';

const HIGH = 44; // metres
const THICK = 1.35;
const [RINGS, SIDES] = [44, 6];

const RISE = /* glsl */ `
float run = position.x * ${HIGH.toFixed(1)}; // metres up
float t = uTime * 0.55;
vec2 wander = vec2( sin( run * 0.42 - t * 2.1 ) + 0.6 * sin( run * 0.93 - t * 3.3 + 1.0 ), cos( run * 0.37 - t * 1.7 ) + 0.5 * sin( run * 0.8 - t * 2.9 ) );
vec2 curl = vec2( sin( run * 2.3 - t * 5.2 ), cos( run * 1.9 - t * 4.6 + 0.8 ) ) * 0.1 * min( 1.0, run ) * exp( - run * 0.12 );
float puffs = 0.72 + 0.4 * sin( run * 1.7 - t * 5.0 + 0.8 * sin( run * 0.6 ) ) * exp( - run * 0.05 ) + 0.25 * sin( run * 0.7 - t * 2.6 );
vec3 round = vec3( cos( position.y ), 0.0, sin( position.y ) );
vec3 transformed = vec3( 0.0, run, 0.0 ) + round * puffs * ${THICK.toFixed(2)} * ( 0.07 + 1.5 * pow( position.x, 0.8 ) );
transformed.xz += curl + wander * ( 0.75 * position.x + 0.12 * min( 1.0, run ) );
transformed.xz += vec2( 0.865, 0.502 ) * pow( position.x, 1.6 ) * ${(HIGH * 0.36).toFixed(1)}; // the wind
vec3 toEye = cameraPosition - ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
vSmoke = vec3( position.x, dot( round, normalize( vec3( toEye.x, 0.0, toEye.z ) ) ), length( toEye ) );
`;

/** How much light the smoke gets: from all sides, so that it does not matter which way it faces. Its colour is meant for the afternoon. */
const { uSunlight, uSkylight } = TIMES.afternoon.shown;
const FULL = uSunlight.map((v, c) => 0.5 * v + uSkylight[c]);

const FADE = /* glsl */ `
diffuseColor.rgb *= ( 0.5 * uSunlight + uSkylight ) / vec3( ${FULL.map((v) => v.toFixed(4)).join(', ')} );
diffuseColor.rgb += vec3( 0.9, 0.36, 0.1 ) * uDark * exp( - 26.0 * vSmoke.x ); // the fire below it
diffuseColor.a = 0.8 * smoothstep( 0.0, 0.85, vSmoke.y ) * mix( 0.2, 1.0, smoothstep( 6.0, 90.0, vSmoke.z ) );
diffuseColor.a *= smoothstep( 0.0, 0.02, vSmoke.x ) * pow( 1.0 - vSmoke.x, 1.15 ) * ( 1.0 - 0.6 * uPale );
#include <opaque_fragment>
`;

export function makeSmoke() {
  const position = []; // how far up, from 0 to 1, and the angle around it
  const corner = (k, i) => position.push((k / RINGS) ** 1.8, ((i + (k % 2) * 0.5) / SIDES) * Math.PI * 2, 0); // closer together near the fire
  for (let k = 0; k < RINGS; k++) {
    for (let i = 0; i < SIDES; i++) {
      const over = k % 2;
      for (const [ring, side] of [[k, i], [k + 1, i + over], [k, i + 1], [k, i + 1], [k + 1, i + over], [k + 1, i + 1 + over]]) corner(ring, side);
    }
  }
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(...lin(0xe6e2d9)).multiplyScalar(1.25), transparent: true, depthWrite: false });
  const varying = 'varying vec3 vSmoke; // how far up, how much it faces the eye, metres from the eye';
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;\n${varying}`).replace('#include <begin_vertex>', RISE);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform vec3 uSunlight;\nuniform vec3 uSkylight;\n${varying}`)
      .replace('#include <opaque_fragment>', FADE);
  };
  const mesh = new THREE.Mesh(geometry, withAir(material));
  mesh.frustumCulled = false; // its corners are nowhere near where they are drawn
  mesh.renderOrder = 5;
  return mesh;
}
