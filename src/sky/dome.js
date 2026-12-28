// The sky behind everything: blue that deepens with height, the sun or the moon, high thin streaks of ice cloud, and at night
// the Milky Way.
// It is a ball around the camera, drawn after the solid world so that hidden sky costs nothing.

import * as THREE from '../../vendor/three/three.module.js';
import { AIR_GLSL, airUniforms } from '../air.js';

/** The Milky Way runs across the sky at right angles to this direction: from the north-east over the player to the south-west. */
export const MILKY_WAY = [0.72, 0.34, 0.6];

/** AIR_GLSL plus skyColor(rd), the clear sky without sun disc or streaks, and rainClouds(rd), by which it is lighter or darker in the rain. */
export const SKY_GLSL = /* glsl */ `
${AIR_GLSL}
uniform vec3 uSkyHigh;
uniform vec3 uSkyLow;
uniform vec3 uSkyBand;
uniform vec3 uSkyGlow;
uniform vec3 uSkyCore;

// At and below the horizon this is exactly the air, so hazy mountains melt into it.
// Above it a golden band, then red fades first and green next, which carries gold to blue through pale aqua.
vec3 skyColor( vec3 rd ) {
  float up = max( rd.y, 0.0 );
  float toSun = max( dot( rd, uSunDir ), 0.0 );
  vec3 blue = mix( uSkyLow, uSkyHigh, smoothstep( 0.15, 0.9, up ) );
  vec3 clear = 1.0 - exp( - up * up * vec3( 24.0, 11.0, 8.0 ) );
  vec3 gold = uSkyBand * ( 0.85 + 0.5 * toSun ) * exp( - up * up * vec3( 36.0, 25.0, 13.0 ) ) * smoothstep( 0.0, 0.14, up );
  vec3 c = mix( airColor( rd ), blue, clear ) + gold;
  // Around the sun the same trick: white gold, cream, pale aqua, blue. Mixing straight to blue would go grey.
  c += clear * uSkyGlow * pow( vec3( toSun ), vec3( 16.0, 8.0, 6.0 ) );
  c.b *= 1.0 - 0.55 * ( 1.0 - uRain ) * pow( toSun, 60.0 );
  return c + uSkyCore * pow( toSun, 80.0 );
}

// Rain clouds are a low ceiling, thinner here and thicker there, that drifts past.
float rainClouds( vec3 rd ) {
  if ( uRain <= 0.0 ) return 1.0;
  vec2 p = rd.xz / ( max( rd.y, 0.0 ) + 0.16 ) + uTime * vec2( -0.012, 0.005 );
  float broad = texture2D( uCloudTex, p * vec2( 0.055, 0.075 ) + 0.13 ).r;
  float fine = texture2D( uCloudTex, p * 0.19 + 0.4 ).g;
  float thin = smoothstep( 0.34, 0.68, broad + 0.35 * ( fine - 0.5 ) );
  return 1.0 + uRain * smoothstep( 0.02, 0.3, rd.y ) * ( 0.62 * thin - 0.3 );
}
`;

const vertexShader = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 );
}
`;

const fragmentShader = /* glsl */ `
#include <common>
#include <dithering_pars_fragment>
${SKY_GLSL}
uniform vec3 uStreaks;
uniform vec3 uHalo;
uniform vec3 uDisc;
uniform vec2 uDiscSize;
uniform float uStars;
varying vec3 vDir;

// Ice cloud combed out by the wind into long soft strokes. They run from south-west to north-east,
// so the opening view sees them slant down behind the peaks.
float streaks( vec3 rd ) {
  vec2 p = rd.xz / ( max( rd.y, 0.0 ) + 0.18 );
  p = vec2( 0.616 * p.x + 0.788 * p.y, 0.788 * p.x - 0.616 * p.y ); // x across the wind, y along it
  float across = p.x + 4.0 * ( texture2D( uCloudTex, p * vec2( 0.05, 0.02 ) ).r - 0.5 );
  float broad = texture2D( uCloudTex, vec2( across * 0.14 + 0.09, p.y * 0.03 + 0.24 ) ).r;
  float fine = texture2D( uCloudTex, vec2( across * 0.5, p.y * 0.04 ) ).g;
  float strength = smoothstep( 0.1, 0.4, rd.y ) * ( 0.36 - 0.25 * smoothstep( 0.35, 0.75, rd.y ) ); // fewer overhead
  strength *= 1.0 - 0.85 * smoothstep( 0.5, 1.9, abs( p.y ) ); // or they would bunch together where they meet the horizon
  return strength * smoothstep( 0.5, 0.74, broad ) * smoothstep( 0.3, 0.75, fine );
}

// A band of light too faint to make out its stars, with clouds of dust in front of it.
vec3 milkyWay( vec3 rd ) {
  const vec3 POLE = normalize( vec3( ${MILKY_WAY.map((v) => v.toFixed(2)).join(', ')} ) );
  float off = dot( rd, POLE );
  vec2 p = vec2( rd.x - rd.z, 1.6 * rd.y ) * 0.35 + off * vec2( 0.6, -0.5 );
  float broad = texture2D( uCloudTex, p ).r;
  float fine = texture2D( uCloudTex, p * 1.7 + 0.3 ).g;
  float band = exp( - off * off * 22.0 ) * smoothstep( 0.25, 0.75, broad );
  float dust = exp( - pow( off + 0.12 * ( fine - 0.5 ), 2.0 ) * 500.0 ) * smoothstep( 0.35, 0.6, fine );
  return vec3( 0.036, 0.042, 0.062 ) * band * ( 0.6 + 0.8 * fine ) * ( 1.0 - 0.75 * dust ) * smoothstep( 0.05, 0.45, rd.y );
}

// The seas of the moon, and one side of it that is not quite lit. q runs from -1 to 1 across it.
float moonFace( vec2 q ) {
  float seas = smoothstep( 0.47, 0.6, texture2D( uCloudTex, q * vec2( 0.13, 0.11 ) + vec2( 0.31, 0.62 ) ).r );
  float edge = smoothstep( -0.95, -0.7, q.x + 0.25 * q.y + 0.12 * q.y * q.y );
  return ( 1.0 - 0.36 * seas ) * mix( 0.12, 1.0, edge );
}

void main() {
  vec3 rd = normalize( vDir );
  float toSun = max( dot( rd, uSunDir ), 0.0 );
  vec3 c = skyColor( rd );
  c *= rainClouds( rd );
  c += uStreaks * pow( vec3( streaks( rd ) ), vec3( 1.6, 1.15, 1.0 ) );
  c += uHalo * pow( toSun, 1200.0 );
  vec3 disc = uDisc;
  if ( uPale > 0.5 ) {
    c += milkyWay( rd ) * uStars;
    vec3 side = normalize( cross( uSunDir, vec3( 0.0, 1.0, 0.0 ) ) );
    disc *= moonFace( vec2( dot( rd, side ), dot( rd, cross( side, uSunDir ) ) ) / sqrt( 1.0 - uDiscSize.x * uDiscSize.x ) );
  }
  c = mix( c, disc, smoothstep( uDiscSize.x, uDiscSize.y, toSun ) * ( 1.0 - uRain ) );
  if ( uGloom > 0.0 ) c = inGloom( c, 7000.0 + 5000.0 * rd.y ); // the sky lights up last, from the horizon up
  if ( uMist.x > 0.0 ) c = skyInMist( c, cameraPosition, rd );
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <dithering_fragment>
}
`;

export function buildDome() {
  const dome = new THREE.Mesh(
    new THREE.IcosahedronGeometry(24500, 4),
    new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: airUniforms, side: THREE.BackSide, depthWrite: false, dithering: true }),
  );
  dome.name = 'sky';
  dome.frustumCulled = false;
  dome.renderOrder = 10;
  return dome;
}
