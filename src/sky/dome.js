// The sky behind everything: blue that deepens with height, the sun, and high thin streaks of ice cloud.
// It is a ball around the camera, drawn after the solid world so that hidden sky costs nothing.

import * as THREE from '../../vendor/three/three.module.js';
import { AIR_GLSL, airUniforms } from '../air.js';

/** AIR_GLSL plus skyColor(rd), the clear sky without sun disc or streaks. */
export const SKY_GLSL = /* glsl */ `
${AIR_GLSL}
// At and below the horizon this is exactly the air, so hazy mountains melt into it.
// Above it a golden band, then red fades first and green next, which carries gold to blue through pale aqua.
vec3 skyColor( vec3 rd ) {
  float up = max( rd.y, 0.0 );
  float toSun = max( dot( rd, uSunDir ), 0.0 );
  vec3 blue = mix( vec3( 0.08, 0.31, 0.82 ), vec3( 0.035, 0.14, 0.48 ), smoothstep( 0.15, 0.9, up ) );
  vec3 clear = 1.0 - exp( - up * up * vec3( 24.0, 11.0, 8.0 ) );
  vec3 gold = vec3( 1.9, 0.85, 0.0 ) * ( 0.85 + 0.5 * toSun ) * exp( - up * up * vec3( 36.0, 25.0, 13.0 ) ) * smoothstep( 0.0, 0.14, up );
  vec3 c = mix( airColor( rd ), blue, clear ) + gold;
  // Around the sun the same trick: white gold, cream, pale aqua, blue. Mixing straight to blue would go grey.
  c += clear * vec3( 0.4, 0.5, 0.26 ) * pow( vec3( toSun ), vec3( 16.0, 8.0, 6.0 ) );
  c.b *= 1.0 - 0.55 * pow( toSun, 60.0 );
  return c + vec3( 3.2, 1.2, 0.1 ) * pow( toSun, 80.0 );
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

void main() {
  vec3 rd = normalize( vDir );
  float toSun = max( dot( rd, uSunDir ), 0.0 );
  vec3 c = skyColor( rd );
  c += vec3( 1.1, 0.85, 0.5 ) * pow( vec3( streaks( rd ) ), vec3( 1.6, 1.15, 1.0 ) );
  c += vec3( 3.0, 1.4, 0.3 ) * pow( toSun, 1200.0 );
  c = mix( c, vec3( 18.0, 14.0, 9.0 ), smoothstep( 0.99984, 0.99991, toSun ) );
  if ( uGloom > 0.0 ) c = inGloom( c, 7000.0 + 5000.0 * rd.y ); // the sky lights up last, from the horizon up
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
