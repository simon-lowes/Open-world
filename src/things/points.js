// Points of light that can be seen from far away: the glint of the pebbles, and the burning lamp as a star over the valley.

import * as THREE from '../../vendor/three/three.module.js';
import { airUniforms } from '../air.js';

/** The size of the picture in pixels, for points that keep their size on it. */
const drawn = new THREE.Vector2();
function pointed(material, geometry, order) {
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.renderOrder = order;
  points.onBeforeRender = (renderer) => {
    material.uniforms.uTall.value = renderer.getDrawingBufferSize(drawn).y;
  };
  return points;
}

const STAR = /* glsl */ `
vec2 q = abs( gl_PointCoord * 2.0 - 1.0 );
`;

/**
 * The glint of the pebbles, like a low sun on a window far away: once in 3.4 seconds, for a third of a second, from 14 to 90
 * metres. One draw for all of them. show(points) with a list of { x, y, z }.
 */
export function makeGlints(most) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(most * 3), 3));
  geometry.setAttribute('phase', new THREE.Float32BufferAttribute(Array.from({ length: most }, (_, i) => (i * 0.618) % 1), 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: airUniforms.uTime, uTall: { value: 900 } },
    vertexShader: /* glsl */ `
      attribute float phase;
      uniform float uTime;
      uniform float uTall;
      varying float vShine;
      void main() {
        vec4 p = modelViewMatrix * vec4( position, 1.0 );
        float t = fract( uTime / 3.4 + phase );
        vShine = smoothstep( 0.0, 0.04, t ) * ( 1.0 - smoothstep( 0.05, 0.12, t ) ) * smoothstep( 10.0, 18.0, - p.z ) * ( 1.0 - smoothstep( 70.0, 95.0, - p.z ) );
        gl_Position = projectionMatrix * p;
        gl_Position.z -= 0.0006 * gl_Position.w; // in front of the pebble
        gl_PointSize = uTall * 0.034;
      }`,
    fragmentShader: /* glsl */ `
      varying float vShine;
      void main() {
        ${STAR}
        float star = max( 0.0, 1.0 - ( q.x + q.y ) - 5.0 * q.x * q.y );
        gl_FragColor = vec4( vec3( 1.0, 0.76, 0.4 ) * ( smoothstep( 0.55, 0.9, star ) + 0.35 * star * star ) * vShine, 1.0 );
      }`,
  });
  const points = pointed(material, geometry, 8);
  return {
    points,
    show(list) {
      list.forEach(({ x, y, z }, i) => geometry.attributes.position.setXYZ(i, x, y + 0.06, z));
      geometry.attributes.position.needsUpdate = true;
      geometry.setDrawRange(0, list.length);
    },
  };
}

/** From afar the burning lamp is a golden point that never gets smaller than a few pixels. `material.uniforms.uBright` from 0 to 1. */
export function makeStar() {
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: airUniforms.uTime, uTall: { value: 900 }, uBright: { value: 0 } },
    vertexShader: /* glsl */ `
      uniform float uTall;
      varying float vFar;
      void main() {
        vec4 p = modelViewMatrix * vec4( position, 1.0 );
        vFar = smoothstep( 60.0, 400.0, - p.z );
        gl_Position = projectionMatrix * p;
        gl_Position.z -= 0.0005 * gl_Position.w;
        gl_PointSize = uTall * 0.034;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uBright;
      varying float vFar;
      void main() {
        ${STAR}
        float core = 1.0 - smoothstep( 0.14, 0.24, q.x + q.y );
        float halo = pow( max( 0.0, 1.0 - ( q.x + q.y ) ), 2.5 );
        gl_FragColor = vec4( vec3( 1.0, 0.72, 0.3 ) * ( core + 0.4 * halo ) * ( 0.92 + 0.08 * sin( uTime * 2.3 ) ) * vFar * uBright, 1.0 );
      }`,
  });
  return pointed(material, geometry, 9);
}
