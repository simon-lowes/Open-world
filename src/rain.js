// The falling rain: thin streaks all around the player, and small splashes on the ground. It ends at the highest thing below
// it, so it is dry under a roof. While nothing falls, nothing is drawn.
//
// Every drop has its place in a box of its own size, which goes with the player: what leaves it on one side comes in on the
// other. In the small boxes are the thin streaks close by, in the large ones those further away.

import * as THREE from '../vendor/three/three.module.js';
import { AIR_GLSL, airUniforms } from './air.js';
import { random } from './world/noise.js';

const DROPS = 3600;
const BOXES = [8, 45]; // metres: the smallest and the largest
const FALL = [1.75, -9, 1]; // metres per second. It drifts with the wind, as the clouds do
const SPLASHES = 900; // at the same time
const AROUND = 26; // metres: the box in which they are
const LASTS = 0.38; // seconds

const RAIN_GLSL = /* glsl */ `
${AIR_GLSL}
uniform highp sampler2D uTops;
uniform vec3 uAhead;
uniform float uTall;

// The height of the highest thing at a spot, on the grid of src/world/bake.js, and how uneven it is around there.
vec2 topAt( vec2 spot ) {
  ivec2 last = textureSize( uTops, 0 ) - 1;
  vec2 p = ( spot - uSunBox.xy ) * uSunBox.zw * vec2( last + 1 ) - 0.5;
  ivec2 a = clamp( ivec2( floor( p ) ), ivec2( 0 ), last );
  ivec2 b = min( a + 1, last );
  vec2 f = clamp( p - vec2( a ), 0.0, 1.0 );
  vec4 h = vec4( texelFetch( uTops, a, 0 ).r, texelFetch( uTops, ivec2( b.x, a.y ), 0 ).r, texelFetch( uTops, ivec2( a.x, b.y ), 0 ).r, texelFetch( uTops, b, 0 ).r );
  vec2 row = mix( h.xz, h.yw, f.x );
  return vec2( mix( row.x, row.y, f.y ), max( max( h.x, h.y ), max( h.z, h.w ) ) - min( min( h.x, h.y ), min( h.z, h.w ) ) );
}

// The light in a drop: that of the sky, and close to a fire the glow of that.
vec3 inDrop( vec3 rd, vec3 spot ) {
  vec3 glow = lampGlow( spot );
  return airColor( rd ) * ( 1.35 + 0.8 * uPale ) + glow * min( 0.25, 0.045 * glow.r );
}

const vec4 NOWHERE = vec4( 0.0, 0.0, 2.0, 1.0 );
`;

const dropVertex = /* glsl */ `
${RAIN_GLSL}
attribute vec4 home; // where in its box, from 0 to 1, and how large that is
varying vec2 vAt;
varying vec4 vLight;

const vec3 FALL = vec3( ${FALL.map((v) => v.toFixed(2)).join(', ')} );

void main() {
  float box = home.w;
  vec3 middle = cameraPosition + uAhead * 0.4 * box; // most of the box lies where the player looks
  vec3 off = mod( home.xyz * box + FALL * uTime - middle + 0.5 * box, box ) - 0.5 * box;
  vec3 spot = middle + off;
  vec3 way = spot - cameraPosition;
  float far = length( way );
  vec3 rim = abs( off ) / box;
  float seen = ( 1.0 - smoothstep( 0.38, 0.5, max( rim.x, max( rim.y, rim.z ) ) ) ) * smoothstep( 0.1, 0.22, far / box );
  if ( topAt( spot.xz ).x > spot.y ) seen = 0.0;

  float wide = 0.0011 * box;
  float pixel = 2.0 * far / ( projectionMatrix[ 1 ][ 1 ] * uTall );
  float drawn = max( wide, 1.3 * pixel );
  float high = 0.25 + 0.016 * box;
  vAt = position.xy;
  vLight = vec4( inDrop( way / far, spot ), 0.45 * seen * wide / drawn );
  vec3 down = normalize( FALL );
  vec3 aside = normalize( cross( down, way ) );
  spot += 0.5 * ( position.x * drawn * aside + position.y * high * down );
  gl_Position = seen > 0.0 ? projectionMatrix * viewMatrix * vec4( spot, 1.0 ) : NOWHERE;
}
`;

const dropFragment = /* glsl */ `
varying vec2 vAt;
varying vec4 vLight;
void main() {
  gl_FragColor = vec4( vLight.rgb, vLight.a * ( 1.0 - vAt.x * vAt.x ) * smoothstep( 1.0, 0.3, abs( vAt.y ) ) );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const splashVertex = /* glsl */ `
${RAIN_GLSL}
attribute vec4 home; // where in the box and when, from 0 to 1, and how large it is
varying vec3 vAt; // the third is its age
varying vec4 vLight;
void main() {
  float when = uTime / ${LASTS.toFixed(2)} + home.z;
  vec2 place = fract( home.xy + floor( when ) * vec2( 0.618034, 0.754878 ) ) * ${AROUND.toFixed(1)};
  vec2 middle = cameraPosition.xz + uAhead.xz * ${(0.4 * AROUND).toFixed(1)};
  vec2 off = mod( place - middle + ${(AROUND / 2).toFixed(1)}, ${AROUND.toFixed(1)} ) - ${(AROUND / 2).toFixed(1)};
  vec2 top = topAt( middle + off );
  vec3 spot = vec3( middle.x + off.x, top.x, middle.y + off.y );
  vec3 way = spot - cameraPosition;
  float far = length( way );
  vAt = vec3( position.x, 0.5 + 0.5 * position.y, fract( when ) );
  vec2 rim = abs( off ) / ${AROUND.toFixed(1)};
  float seen = 1.0 - smoothstep( 0.36, 0.5, max( rim.x, rim.y ) );
  if ( top.y > 0.8 ) seen = 0.0; // the edge of a wall or a roof, which the grid does not know exactly
  vLight = vec4( inDrop( way / far, spot ), 0.6 * seen );
  vec3 aside = normalize( vec3( - way.z, 0.0, way.x ) );
  spot += home.w * ( position.x * aside + vec3( 0.0, 1.1 * vAt.y, 0.0 ) );
  gl_Position = seen > 0.0 ? projectionMatrix * viewMatrix * vec4( spot, 1.0 ) : NOWHERE;
}
`;

const splashFragment = /* glsl */ `
varying vec3 vAt;
varying vec4 vLight;

// One thin spray of water that flies up and outwards.
float spray( vec2 way ) {
  float along = dot( vAt.xy, way );
  float off = abs( vAt.x * way.y - vAt.y * way.x );
  float from = 0.6 * vAt.z;
  return smoothstep( 0.11, 0.03, off ) * smoothstep( from - 0.05, from + 0.1, along ) * smoothstep( from + 0.45, from + 0.2, along );
}
void main() {
  float a = max( spray( vec2( -0.77, 0.64 ) ), max( spray( vec2( -0.1, 0.99 ) ), spray( vec2( 0.64, 0.77 ) ) ) );
  gl_FragColor = vec4( vLight.rgb, vLight.a * a * ( 1.0 - vAt.z ) );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** `world.tops` as a picture on the graphics card. Without it, it rains everywhere. */
function pictureOf(tops) {
  const [data, across, down] = tops ? [tops.data, tops.nx, tops.nz] : [new Float32Array([-1e4]), 1, 1];
  const picture = new THREE.DataTexture(data, across, down, THREE.RedFormat, THREE.FloatType);
  picture.needsUpdate = true;
  return picture;
}

/** So many small quads, each with a `home` of four numbers: three between 0 and 1, and what size(chance) says. */
function quads(count, chance, size) {
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const home = new Float32Array(4 * count);
  for (let i = 0; i < home.length; i++) home[i] = i % 4 < 3 ? chance() : size(chance);
  geometry.setAttribute('home', new THREE.InstancedBufferAttribute(home, 4));
  return geometry;
}

/** Returns { object, update(dt, time, camera, renderer), setRain(falling) }, with `falling` from 0 to 1. */
export function buildRain(world) {
  const uniforms = { ...airUniforms, uTops: { value: pictureOf(world.tops) }, uAhead: { value: new THREE.Vector3() }, uTall: { value: 900 } };
  const chance = random(1828);
  const parts = [
    { count: DROPS, vertexShader: dropVertex, fragmentShader: dropFragment, size: (chance) => BOXES[0] * (BOXES[1] / BOXES[0]) ** chance() },
    { count: SPLASHES, vertexShader: splashVertex, fragmentShader: splashFragment, size: (chance) => 0.05 + 0.05 * chance() },
  ].map(({ count, size, ...shaders }) => {
    const mesh = new THREE.Mesh(quads(count, chance, size), new THREE.ShaderMaterial({ uniforms, ...shaders, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    mesh.frustumCulled = false;
    mesh.renderOrder = 12; // in front of the clouds and of every light
    return { mesh, count };
  });
  const object = new THREE.Group().add(...parts.map((p) => p.mesh));
  object.name = 'rain';
  object.visible = false;
  const drawn = new THREE.Vector2();
  return {
    object,
    update(dt, time, camera, renderer) {
      camera.getWorldDirection(uniforms.uAhead.value);
      uniforms.uTall.value = renderer.getDrawingBufferSize(drawn).y;
    },
    setRain(falling) {
      object.visible = falling > 0;
      for (const { mesh, count } of parts) mesh.geometry.instanceCount = Math.ceil(count * falling);
    },
  };
}
