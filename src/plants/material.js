// How plants and rocks reach the screen.
//
// Every shape lies in one texture, one row per shape and level of detail. A mesh holds only numbers: which corner of
// which row to draw, and for each plant where it stands, how big it is and what colour it has. The shader looks the
// corner up. So one draw call can show trees of every kind at once, and rocks and grass use the same material.

import * as THREE from '../../vendor/three/three.module.js';
import { airUniforms, withAir } from '../air.js';

const VERTEX = /* glsl */ `
uniform highp sampler2D uShapes;
uniform vec3 uEye;
uniform vec3 uForward;
uniform float uSwap[ 4 ];
uniform float uTime;
uniform vec4 uSunBox;
uniform sampler2D uSunGround;
attribute vec4 place; // x, y, z, size
attribute vec3 look; // turn, shape, reach

varying vec2 vPlant; // 1 on trees and rocks, 0 on ground plants; how open to the sky

vec3 plantAt;
vec3 plantNormal;
vec3 plantColor;

// How far a gust pushes, in x and z. Gusts cross the land in slow waves, and each plant rocks in its own time.
vec2 wind( vec2 at ) {
  float gust = 0.5 + 0.5 * sin( dot( at, vec2( 0.034, 0.021 ) ) - uTime * 0.55 + 2.0 * sin( dot( at, vec2( -0.012, 0.019 ) ) ) );
  float rock = sin( uTime * 1.7 + dot( at, vec2( 0.71, 1.13 ) ) );
  return vec2( 0.86, 0.5 ) * ( 0.75 * gust * gust + 0.25 * rock * ( 0.35 + gust ) );
}

// Works out this corner. Returns false when the plant is not to be seen.
bool growPlant() {
  int corner = int( position.x );
  int level = int( position.y );
  bool onGround = position.z > 0.0;
  float far = distance( place.xyz, uEye );

  // Everything grows up out of nothing at the end of its reach.
  float size = place.w * ( 1.0 - smoothstep( 0.7 * look.z, look.z, far ) );
  if ( onGround ) {
    size *= smoothstep( 0.7 * position.z, position.z, far );
    if ( dot( place.xyz - uEye, uForward ) < -3.0 ) return false; // behind our back
  } else {
    // Trees change to another level of detail by shrinking into it.
    float shown = smoothstep( 0.9 * uSwap[ level ], uSwap[ level ], far ) * ( 1.0 - smoothstep( 0.9 * uSwap[ level + 1 ], uSwap[ level + 1 ], far ) );
    size *= shown > 0.0 ? 0.75 + 0.25 * shown : 0.0;
  }
  if ( size <= 0.0 ) return false;

  int row = int( look.y ) * 3 + level;
  int column = corner / 3 * 5;
  vec4 at = texelFetch( uShapes, ivec2( column + corner % 3, row ), 0 );
  vec4 facing = texelFetch( uShapes, ivec2( column + 3, row ), 0 );
  vec4 paint = texelFetch( uShapes, ivec2( column + 4, row ), 0 );

  float c = cos( look.x );
  float s = sin( look.x );
  mat2 turn = mat2( c, -s, s, c );
  vec3 p = at.xyz * size;
  p.xz = turn * p.xz;
  p.y -= dot( normal.xy, p.xz );
  p.xz += wind( place.xz ) * at.w * size;
  plantAt = place.xyz + p;

  vec3 n = facing.xyz;
  n.xz = turn * n.xz + normal.xy * n.y;
  plantNormal = n;
  plantColor = paint.rgb * mix( vec3( 1.0 ), color, facing.w );

  // What stands low in a dense wood sees little of the sky, but more than the ground beneath it.
  float open = sqrt( textureLod( uSunGround, ( place.xz - uSunBox.xy ) * uSunBox.zw, 0.0 ).g );
  vPlant = vec2( onGround ? 0.0 : 1.0, mix( open, 1.0, smoothstep( 1.0, 14.0, p.y ) ) );
  return true;
}
`;

const FRAGMENT = {
  'void main() {': 'varying vec2 vPlant;\nvoid main() {',
  // The far side of a leaf looks the other way. Grass is lit like the ground it stands on, whichever side we see.
  '#include <normal_fragment_begin>': /* glsl */ `
  vec3 normal = normalize( vNormal );
  if ( vPlant.x > 0.5 && ! gl_FrontFacing ) normal = - normal;
  vec3 nonPerturbedNormal = normal;`,
  // Light bounces about between leaves and off the ground, so trees and rocks are never as dark in the shade as a wall.
  // More of it comes from the sunny half of the sky, which keeps the facets apart, and boughs let it through. When it rains
  // there is only the grey sky, the same for all: trees would glow in it, brighter than the meadow they stand in.
  '#include <lights_fragment_end>': /* glsl */ `
  #include <lights_fragment_end>
  float sunny = dot( normalize( vNormal ), ( viewMatrix * vec4( uSunDir, 0.0 ) ).xyz );
  reflectedLight.indirectDiffuse *= ( 1.0 + ( 1.3 + 0.9 * sunny ) * ( 1.0 - 0.6 * uRain ) * vPlant.x ) * vPlant.y;`,
};

/** Make a built-in material draw plants. */
function drawPlants(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${VERTEX}\nvoid main() {\n  gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 );\n  if ( ! growPlant() ) return;`)
      .replace('#include <color_vertex>', 'vColor = vec4( plantColor, 1.0 );')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = plantNormal;')
      .replace('#include <begin_vertex>', 'vec3 transformed = plantAt;');
    for (const [from, to] of Object.entries(FRAGMENT)) shader.fragmentShader = shader.fragmentShader.replace(from, to);
  };
  return material;
}

/** Put all shapes into one texture: three rows per shape, one for each level of detail. */
function shapeTexture(shapes) {
  const rows = shapes.flat();
  const width = Math.max(...rows.map((row) => row.length)) / 4;
  const data = new Float32Array(width * rows.length * 4);
  rows.forEach((row, i) => data.set(row, i * width * 4));
  const texture = new THREE.DataTexture(data, width, rows.length, THREE.RGBAFormat, THREE.FloatType);
  texture.needsUpdate = true;
  return texture;
}

/** @param shapes for each shape its three levels of detail, as Shape.pack() makes them */
export function plantMaterials(shapes) {
  const uniforms = {
    uShapes: { value: shapeTexture(shapes) },
    uEye: { value: new THREE.Vector3() },
    uForward: { value: new THREE.Vector3(0, 0, -1) },
    uSwap: { value: [1e-3, 130, 700, 1e9] }, // where each level of detail begins, in metres from the eye
    uTime: airUniforms.uTime,
    uSunBox: airUniforms.uSunBox,
    uSunGround: airUniforms.uSunGround,
  };
  const side = THREE.DoubleSide;
  return {
    uniforms,
    solid: withAir(drawPlants(new THREE.MeshLambertMaterial({ vertexColors: true, side }), uniforms)),
    shadow: drawPlants(new THREE.MeshDepthMaterial({ vertexColors: true, side }), uniforms),
  };
}

/**
 * The part of a mesh that is the same for every plant: the numbers of the corners to draw, at one level of detail.
 * Trees and rocks change their level with distance. Ground plants keep theirs, and show `from` so many metres on.
 */
export function corners(level, triangles, from = 0) {
  const numbers = new Float32Array(triangles * 9);
  for (let i = 0; i < triangles * 3; i++) numbers.set([i, level, from], i * 3);
  return new THREE.BufferAttribute(numbers, 3);
}

/** A mesh that draws `count` plants from a buffer of them, starting with number `first`. */
export function plantMesh(buffer, first, count, corner, material) {
  const geometry = new THREE.InstancedBufferGeometry();
  const part = (size, offset) => new THREE.InterleavedBufferAttribute(buffer, size, first * buffer.stride + offset);
  geometry.setAttribute('position', corner);
  geometry.setAttribute('place', part(4, 0));
  geometry.setAttribute('look', part(3, 4));
  geometry.setAttribute('color', part(3, 7));
  geometry.setAttribute('normal', part(2, 10)); // slopes; three.js shades flat unless there is a normal
  geometry.instanceCount = count;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.matrixAutoUpdate = false;
  return mesh;
}
