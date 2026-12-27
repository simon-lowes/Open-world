// Draws the player's right hand and the sword in front of everything else, with a lens of its own, so that no wall swallows
// them and they are never cut off. How they move is worked out in src/things/hand.js.

import * as THREE from '../vendor/three/three.module.js';
import { withAir } from './air.js';
import { gloveShape, WRIST } from './things/glove.js';
import { createHand, ELBOW, frameOf } from './things/hand.js';
import { LONG, swordShape } from './things/sword.js';

const LENS = 46; // degrees, up and down
const GUARD = 0.1; // metres from the grip to where the blade begins

const INPUT = /* glsl */ `
#include <common>
attribute vec2 part; // 1 on the arm; 1 on the sword
uniform mat4 uLens;
uniform mat4 uArm;
varying vec2 vBlade; // metres from the grip, and 1 on the sword
`;

// The depth is squeezed into the last hundredth before the eye.
const PLACE = /* glsl */ `
#include <project_vertex>
vBlade = vec2( position.y, part.y );
gl_Position = uLens * mvPosition;
gl_Position.z = ( gl_Position.z / gl_Position.w * 0.01 - 0.99 ) * gl_Position.w;
`;

// Heat climbs up the blade from its point, a third for every summerstone.
const HEAT = /* glsl */ `
float along = ( vBlade.x - ${GUARD} ) / ${(LONG - GUARD).toFixed(2)};
float heat = vBlade.y * step( 0.0, along ) * clamp( uGlow - 3.0 * ( 1.0 - along ) + 0.55, 0.0, 1.0 ) * min( 1.0, uGlow );
totalEmissiveRadiance += mix( vec3( 0.5, 0.06, 0.01 ), vec3( 1.25, 0.4, 0.075 ), smoothstep( 0.25, 1.0, heat ) ) * heat * heat;
diffuseColor.rgb *= 1.0 - 0.6 * heat;
`;

function makeMaterial(uniforms) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', INPUT)
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = part.x > 0.5 ? mat3( uArm ) * normal : normal;')
      .replace('#include <begin_vertex>', 'vec3 transformed = part.x > 0.5 ? ( uArm * vec4( position, 1.0 ) ).xyz : position;')
      .replace('#include <project_vertex>', PLACE);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uGlow;\nvarying vec2 vBlade;')
      .replace('#include <emissivemap_fragment>', HEAT)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        reflectedLight.indirectDiffuse *= 1.9 + 0.7 * dot( normal, ( viewMatrix * vec4( uSunDir, 0.0 ) ).xyz );`);
  };
  return withAir(material);
}

/** `session` as from createSession(). The hand hangs from the camera, so that has to be part of the scene. */
export function buildHand(camera, session) {
  const lens = new THREE.PerspectiveCamera(LENS, 1, 0.05, 4);
  const uniforms = { uLens: { value: lens.projectionMatrix }, uGlow: { value: 0 }, uArm: { value: new THREE.Matrix4() } };
  const [glove, sword] = [gloveShape(), swordShape()];
  const geometry = new THREE.BufferGeometry();
  const corners = sword.position.length / 3;
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([...glove.position, ...sword.position], 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute([...glove.color, ...sword.color], 3));
  geometry.setAttribute('part', new THREE.Float32BufferAttribute([...glove.arm.flatMap((arm) => [arm, 0]), ...Array(corners).fill([0, 1]).flat()], 2));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, makeMaterial(uniforms));
  mesh.name = 'hand';
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.renderOrder = 20;
  mesh.matrixAutoUpdate = false;
  mesh.visible = false;
  camera.add(mesh);

  const hand = createHand();
  const v = (a) => new THREE.Vector3(...a);
  return {
    hand,
    /** Once in every frame. `dt` is 0 while the game stands still. */
    update(dt, player) {
      const { folk, things, signs } = session.adventure;
      const stones = things.lamp === 'lit' ? 0 : things.stones.length; // it stays hot until it has lit the lamp
      hand.step(dt, { sword: things.sword, stones, me: folk.me, player, talking: Boolean(signs.talk), dark: signs.dark });
      mesh.visible = hand.shown;
      if (!hand.shown) return;
      if (lens.aspect !== camera.aspect) {
        lens.aspect = camera.aspect;
        lens.updateProjectionMatrix();
      }
      uniforms.uGlow.value = hand.glow;
      const { x, y, z } = frameOf(hand.hold);
      mesh.matrix.makeBasis(v(x), v(y), v(z)).setPosition(...hand.hold.slice(0, 3));
      // The arm reaches from the elbow to the wrist, in the space of the hand.
      const wrist = v(WRIST);
      const up = wrist.clone().sub(v(ELBOW).applyMatrix4(mesh.matrix.clone().invert())).normalize();
      const side = new THREE.Vector3(0, 0, 1).cross(up).normalize();
      uniforms.uArm.value.makeBasis(side.clone().negate(), up, up.clone().cross(side)).setPosition(wrist);
    },
  };
}
