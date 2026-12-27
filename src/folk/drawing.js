// Draws all of the stone folk of one size in one go. The shape is the same for each; where its boulders are comes from a small
// texture with a row for each of them. The shader also lays rime on cold stones, and lets the light inside a warm one shine out
// between them.

import * as THREE from '../../vendor/three/three.module.js';
import { withAir } from '../air.js';
import { NEAR_SHADOW } from '../config.js';
import { bodyOf } from './bodies.js';
import { NAMES } from './motion.js';

const EXTRA = 3; // texels after the boulders: how cold and how bright, the colour, the light inside
const GLOWS = 0.3; // metres of its own size that the light inside reaches

const INPUT = /* glsl */ `
#include <common>
attribute vec2 stone; // which boulder; 1 where the colour of this one of them applies, 2 on the light inside
uniform highp sampler2D uFolk;
varying vec3 vBeing; // where in its own space
varying vec4 vMood; // how cold it is, how much light is inside, 1 on that light itself, 1 on moss
varying vec4 vCore; // the middle of the light, and how far it reaches

vec3 turned( vec4 q, vec3 v ) { return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v ); }
vec4 folk( int texel ) { return texelFetch( uFolk, ivec2( texel, gl_InstanceID ), 0 ); }
`;

const PLACE = /* glsl */ `
int boulder = 2 * int( stone.x + 0.5 );
vec4 spot = folk( boulder );
vec3 transformed = spot.xyz + turned( folk( boulder + 1 ), position * spot.w );
`;

const FRAGMENT = {
  '#include <common>': /* glsl */ `
#include <common>
varying vec3 vBeing;
varying vec4 vMood;
varying vec4 vCore;
`,
  '#include <color_fragment>': /* glsl */ `
#include <color_fragment>
vec3 faces = normalize( cross( dFdx( vBeing ), dFdy( vBeing ) ) );
diffuseColor.rgb *= mix( vec3( 1.0 ), vec3( 0.92, 0.78, 0.8 ), vMood.w * ( 1.0 - vMood.x ) ); // so that moss does not turn yellow by a fire
// Rime lies on whatever looks up.
diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.5, 0.57, 0.59 ), 0.62 * vMood.x * ( 1.0 - 0.55 * vMood.w ) * smoothstep( 0.45, 0.95, faces.y ) );
`,
  '#include <emissivemap_fragment>': /* glsl */ `
vec3 inwards = vCore.xyz - vBeing;
float far = length( inwards );
float lit = max( 0.0, dot( faces, inwards ) / far ) / ( 1.0 + pow( far / vCore.w, 2.0 ) );
totalEmissiveRadiance += diffuseColor.rgb * vec3( 5.2, 2.2, 0.62 ) * lit * vMood.y;
if ( vMood.z > 0.5 ) {
  // The ember itself: every facet at another heat.
  float heat = fract( sin( dot( floor( faces * 40.0 ), vec3( 12.99, 78.23, 37.72 ) ) ) * 437.58 );
  diffuseColor.rgb *= 0.3;
  totalEmissiveRadiance = mix( vec3( 0.75, 0.16, 0.03 ), vec3( 1.9, 0.66, 0.12 ), heat ) * vMood.y;
}
`,
  // As on the rocks: they are never as dark in the shade as a wall.
  '#include <lights_fragment_end>': /* glsl */ `
#include <lights_fragment_end>
reflectedLight.indirectDiffuse *= 2.1 + 0.8 * dot( normal, ( viewMatrix * vec4( uSunDir, 0.0 ) ).xyz );
`,
};

function posed(material, uniforms, solid) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', INPUT)
      .replace('#include <begin_vertex>', PLACE);
    if (!solid) return;
    shader.vertexShader = shader.vertexShader
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = turned( folk( 2 * int( stone.x + 0.5 ) + 1 ), normal );')
      .replace('#include <color_vertex>', /* glsl */ `
int extra = textureSize( uFolk, 0 ).x - ${EXTRA};
vec4 mood = folk( extra );
vColor = vec4( color * mix( vec3( 1.0 ), folk( extra + 1 ).rgb, min( stone.y, 1.0 ) ), 1.0 );
vMood = vec4( mood.x, mood.y, step( 1.5, stone.y ), step( stone.y, 0.5 ) );
vCore = folk( extra + 2 );`)
      .replace('#include <project_vertex>', 'vBeing = transformed;\n#include <project_vertex>');
    for (const [from, to] of Object.entries(FRAGMENT)) shader.fragmentShader = shader.fragmentShader.replace(from, to);
  };
  return material;
}

/** `size` is small, man or big, and `most` how many of them there can be. */
export function createDrawing(size, most) {
  const names = NAMES[size];
  const body = bodyOf(size, names);
  const width = names.length * 2 + EXTRA;
  const data = new Float32Array(width * 4 * most);
  const texture = new THREE.DataTexture(data, width, most, THREE.RGBAFormat, THREE.FloatType);
  const uniforms = { uFolk: { value: texture } };
  const geometry = new THREE.BufferGeometry();
  for (const [name, numbers] of [['position', 3], ['normal', 3], ['color', 3], ['stone', 2]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(body[name], numbers));

  const mesh = new THREE.InstancedMesh(geometry, withAir(posed(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), uniforms, true)), most);
  mesh.name = `folk ${size}`;
  mesh.customDepthMaterial = posed(new THREE.MeshDepthMaterial(), uniforms, false);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; // they are spread over the whole valley
  mesh.receiveShadow = true;
  mesh.visible = false;
  let shown = 0;
  let casting = 0; // the first so many also cast shadows
  mesh.onBeforeShadow = () => (mesh.count = casting);
  mesh.onAfterShadow = () => (mesh.count = shown);

  const core = names.indexOf('core');
  const place = new THREE.Matrix4();

  function put(b, row) {
    const [c, s] = [b.size * Math.cos(b.yaw), b.size * Math.sin(b.yaw)];
    mesh.setMatrixAt(row, place.set(c, 0, s, b.x, 0, b.size, 0, b.y, -s, 0, c, b.z, 0, 0, 0, 1));
    let o = row * width * 4;
    for (let i = 0; i < names.length; i++, o += 8) {
      const { at, turn } = b.boulders[i];
      data.set(at, o);
      data[o + 3] = i === core ? Math.min(1, b.light * 3) : 1; // there is nothing to see inside a cold one
      data.set(turn, o + 4);
    }
    data[o] = b.cold;
    data[o + 1] = b.light;
    data.set(b.color, o + 4);
    data.set(b.boulders[core].at, o + 8);
    data[o + 11] = GLOWS;
  }

  return {
    mesh,
    /**
     * Draw these. Each is { x, y, z, yaw, size, far, boulders: [{ at, turn }], cold, light, color }: `size` is how much larger
     * than its boulders it is drawn, `far` its distance in metres, `cold` and `light` go from 0 to 1, and the boulders follow
     * the names in poses.js.
     */
    show(beings) {
      beings.sort((a, b) => a.far - b.far);
      shown = mesh.count = beings.length;
      casting = beings.filter((b) => b.far < NEAR_SHADOW.gone + 4).length;
      mesh.visible = shown > 0;
      mesh.castShadow = casting > 0;
      if (!shown) return;
      beings.forEach(put);
      texture.needsUpdate = true;
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
