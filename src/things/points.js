// Points of light that can be seen from far away: the glint of the pebbles, and the burning lamp as a star over the valley.

import * as THREE from '../../vendor/three/three.module.js';
import { AIR_GLSL, airUniforms } from '../air.js';

/** The size of the picture in pixels, for points that keep their size on it. */
const drawn = new THREE.Vector2();
export function pointed(material, geometry, order) {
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
    uniforms: { ...airUniforms, uTall: { value: 900 } },
    vertexShader: /* glsl */ `
      ${AIR_GLSL}
      attribute float phase;
      uniform float uTall;
      varying float vShine;
      void main() {
        vec4 p = modelViewMatrix * vec4( position, 1.0 );
        float t = fract( uTime / 3.4 + phase );
        vShine = smoothstep( 0.0, 0.04, t ) * ( 1.0 - smoothstep( 0.05, 0.12, t ) ) * smoothstep( 10.0, 18.0, - p.z ) * ( 1.0 - smoothstep( 70.0, 95.0, - p.z ) );
        vShine *= glowThrough( position );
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

/**
 * From afar the burning lamp is a golden point that never gets smaller than a few pixels, and after dark a great star.
 * `material.uniforms.uBright` from 0 to 1.
 */
export function makeStar() {
  const geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0], 3));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { ...airUniforms, uTall: { value: 900 }, uBright: { value: 0 } },
    vertexShader: /* glsl */ `
      ${AIR_GLSL}
      uniform float uTall;
      varying float vFar;
      void main() {
        vec4 p = modelViewMatrix * vec4( position, 1.0 );
        vFar = smoothstep( 60.0, 400.0, - p.z ) * glowThrough( ( modelMatrix * vec4( position, 1.0 ) ).xyz );
        gl_Position = projectionMatrix * p;
        gl_Position.z -= 0.0005 * gl_Position.w;
        gl_PointSize = uTall * 0.038 * ( 1.0 + 2.35 * uDark );
      }`,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uDark;
      uniform float uBright;
      varying float vFar;
      void main() {
        ${STAR}
        vec2 c = gl_PointCoord * 2.0 - 1.0;
        float core = 1.0 - smoothstep( 0.14 - 0.06 * uDark, 0.24 - 0.08 * uDark, q.x + q.y );
        float halo = pow( max( 0.0, 1.0 - ( q.x + q.y ) ), 2.5 );
        float aura = exp( - 3.4 * dot( c, c ) );
        float rays = max( 0.0, 1.0 - ( q.x + q.y ) - 9.0 * q.x * q.y );
        gl_FragColor = vec4( vec3( 1.0, 0.72, 0.3 ) * ( core + ( 0.4 + 0.1 * uDark ) * halo + 0.26 * uDark * aura + 0.8 * uDark * rays * rays ) * ( 0.92 + 0.08 * sin( uTime * 2.3 ) ) * vFar * uBright, 1.0 );
      }`,
  });
  return pointed(material, geometry, 9);
}

const HALO = 5.5; // metres: how wide the glow is around a flame one metre high

/**
 * The glow in the air around fires after dark. From far away it is all that can be seen of them, so there it stays a few pixels
 * wide and gets brighter. One draw for all of them. show(list) with { x, y, z, size }, and a size of 0 for a fire that is out.
 */
export function makeHalos(most) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(most * 3), 3));
  geometry.setAttribute('size', new THREE.BufferAttribute(new Float32Array(most), 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...airUniforms, uTall: { value: 900 } },
    vertexShader: /* glsl */ `
      ${AIR_GLSL}
      attribute float size;
      uniform float uTall;
      varying float vShine;
      varying float vFar;
      void main() {
        vec4 p = modelViewMatrix * vec4( position, 1.0 );
        float wide = ${HALO.toFixed(1)} * size;
        float least = uTall * 0.0125;
        float seen = 0.5 * uTall * projectionMatrix[ 1 ][ 1 ] * wide / max( - p.z, 0.1 );
        vFar = 1.0 - smoothstep( least, 5.0 * least, seen );
        vShine = uDark * ( 0.94 + 0.06 * sin( uTime * 8.3 + position.x * 5.0 ) );
        vShine *= smoothstep( 0.5 * wide, 1.8 * wide, - p.z ) * exp( - length( p.xyz ) * 0.00016 ); // whoever stands in it does not see it
        vShine *= glowThrough( position );
        gl_Position = projectionMatrix * p;
        gl_Position.z -= 0.0005 * gl_Position.w;
        gl_PointSize = size > 0.0 ? clamp( seen, least, 500.0 ) : 0.0;
      }`,
    fragmentShader: /* glsl */ `
      varying float vShine;
      varying float vFar;
      void main() {
        float off = max( 0.0, 1.0 - length( gl_PointCoord * 2.0 - 1.0 ) );
        float skirt = 0.22 * pow( off, 3.5 );
        vec3 near = vec3( 0.34, 0.135, 0.03 ) * ( off * off + skirt );
        vec3 far = vec3( 1.0, 0.5, 0.16 ) * ( 0.55 * off * off + skirt + smoothstep( 0.55, 0.8, off ) );
        gl_FragColor = vec4( mix( near, far, vFar ) * vShine, 1.0 );
      }`,
  });
  const points = pointed(material, geometry, 8);
  return {
    points,
    show(list) {
      const { position, size } = geometry.attributes;
      list.forEach((fire, i) => {
        position.setXYZ(i, fire.x, fire.y + 0.4 * fire.size, fire.z);
        size.setX(i, fire.size);
      });
      position.needsUpdate = size.needsUpdate = true;
      geometry.setDrawRange(0, list.length);
    },
  };
}
