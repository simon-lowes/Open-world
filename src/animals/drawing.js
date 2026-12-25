// Draws all animals of one kind in one go. The shape is the same for each; its pose is worked out in the vertex shader
// from a handful of numbers: how far it is through a stride, how fast it goes, and how it holds its neck, head and tail.

import * as THREE from '../../vendor/three/three.module.js';
import { withAir } from '../air.js';
import { NEAR_SHADOW } from '../config.js';
import { smooth } from '../world/noise.js';
import { beast, GAITS } from './beasts.js';
import { swimmer } from './swimmers.js';

export const POSE = /* glsl */ `
attribute vec3 aPart; // which part of the body, how far it follows that part's turn, 1 where only males have it, -1 where they lack it
attribute vec4 aStep; // how far through a stride, how far the legs swing, 0 walking to 1 running, 1 for a male
attribute vec4 aHold; // how far neck and head are down, how far they look to the left, how far the tail is up
uniform vec2 uJoint[ 12 ]; // where each part turns: y, z
uniform vec4 uBeat[ 2 ]; // when each foot comes down, walking and running, as shares of a stride
uniform vec4 uGait; // running: how far knees bend, feet lift, and the body rocks and bounces

// Turn about an axis from left to right. What points ahead goes up.
vec3 tip( vec3 p, vec2 joint, float angle ) {
  vec2 d = p.yz - joint;
  float c = cos( angle );
  float s = sin( angle );
  return vec3( p.x, joint + vec2( c * d.x - s * d.y, s * d.x + c * d.y ) );
}

// Turn about an upright axis, to the left.
vec3 swivel( vec3 p, float z, float angle ) {
  float c = cos( angle );
  float s = sin( angle );
  return vec3( c * p.x + s * ( p.z - z ), p.y, z - s * p.x + c * ( p.z - z ) );
}

vec3 pose( vec3 p ) {
  int part = int( aPart.x + 0.5 );
  float follow = aPart.y;
  float run = aStep.z;
  float swing = aStep.y;
  if ( aPart.z > aStep.w || aPart.z * aStep.w < - 0.5 ) return vec3( 0.0, uJoint[ part ] ); // folded away inside the body

  if ( part >= 3 && part <= 10 ) {
    int leg = ( part - 3 ) % 4;
    vec2 hip = uJoint[ 3 + leg ];
    vec2 knee = uJoint[ 7 + leg ];
    float beat = fract( aStep.x - mix( uBeat[ 0 ][ leg ], uBeat[ 1 ][ leg ], run ) ); // 0 as the foot comes down
    float stand = mix( 0.62, 0.36, run ); // the share of a stride for which it stays down
    float air = clamp( ( beat - stand ) / ( 1.0 - stand ), 0.0, 1.0 );
    float ahead = air > 0.0 ? - cos( 3.1416 * air ) : 1.0 - 2.0 * beat / stand;
    float lift = sin( 3.1416 * air ) * min( 1.0, 2.0 * swing );
    float below = clamp( ( hip.x - p.y ) / ( hip.x - knee.x ), 0.0, 1.0 ); // 0 at the hip, 1 from the knee down
    if ( part >= 7 ) p = tip( p, knee, lift * uGait.x * ( leg % 2 == 1 ? - 1.0 : 0.4 ) * mix( 0.7, 1.0, run ) );
    p.y += lift * below * uGait.y * mix( 0.55, 1.0, run );
    float angle = ahead * swing * follow;
    // Walking, a foot glides along the ground while it is down. Running, the whole leg swings.
    p = mix( vec3( p.xy, p.z - tan( angle ) * ( hip.x - p.y ) ), tip( p, hip, angle ), run );
  } else if ( part == 1 || part == 2 ) {
    float down = aHold.x + 0.07 * sin( 12.566 * aStep.x ) * min( 1.0, 2.0 * swing );
    if ( part == 2 ) {
      p = tip( tip( p, uJoint[ 2 ], - aHold.y ), uJoint[ 1 ], - down );
      p = swivel( p, tip( vec3( 0.0, uJoint[ 2 ] ), uJoint[ 1 ], - down ).z, 0.65 * aHold.z );
    } else {
      p = tip( p, uJoint[ 1 ], - down * follow );
    }
    p = swivel( p, uJoint[ 1 ].y, 0.35 * aHold.z * follow );
  } else if ( part == 11 ) {
    p = tip( p, uJoint[ 11 ], - aHold.w * follow );
  }

  // The front rises as the hind legs push off, and the body flies twice in a running stride.
  p = tip( p, vec2( uJoint[ 3 ].x, 0.0 ), run * uGait.z * cos( 6.2832 * ( aStep.x - 0.3 ) ) );
  p.y += run * uGait.w * ( 0.5 + 0.5 * cos( 12.566 * ( aStep.x - 0.43 ) ) ) - ( 1.0 - run ) * 0.03 * swing * ( 0.5 + 0.5 * cos( 12.566 * aStep.x ) );
  return p;
}
`;

function posed(material, uniforms) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', `${POSE}\nvoid main() {`)
      .replace('#include <begin_vertex>', 'vec3 transformed = pose( position );');
    // Light bounces up from the grass, so the shaded side of an animal never goes dark.
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += 0.16 * diffuseColor.rgb;');
  };
  return material;
}

/** Metres from which they can be seen. */
export const REACH = { deer: 700, goat: 700, fox: 420, rabbit: 150, swan: 600, duck: 260, fish: 120 };

const NO_LEGS = { walk: [0, 0, 0, 0], run: [0, 0, 0, 0], bend: 0, lift: 0, rock: 0, bounce: 0 }; // for all that swims

/** @param most how many animals of this kind there can be */
export function createDrawing(kind, most) {
  const { body, joints } = kind in GAITS ? beast(kind) : swimmer(kind);
  const gait = GAITS[kind] ?? NO_LEGS;
  const reach = REACH[kind];
  const uniforms = {
    uJoint: { value: joints.map(([y, z]) => new THREE.Vector2(y, z)) },
    uBeat: { value: [new THREE.Vector4(...gait.walk), new THREE.Vector4(...gait.run)] },
    uGait: { value: new THREE.Vector4(gait.bend, gait.lift, gait.rock, gait.bounce) },
  };
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(body.position, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(body.normal, 3)); // only moves the shadow a little off the skin
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(body.color, 3));
  geometry.setAttribute('aPart', new THREE.Float32BufferAttribute(body.part, 3));
  const perAnimal = (name, numbers) => {
    const attribute = new THREE.InstancedBufferAttribute(new Float32Array(most * numbers), numbers);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
    return attribute;
  };
  const step = perAnimal('aStep', 4);
  const hold = perAnimal('aHold', 4);
  const level = perAnimal('aLevel', 1); // of the water a bird swims on, for its mirror image in ripples.js

  const mesh = new THREE.InstancedMesh(geometry, withAir(posed(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), uniforms)), most);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3);
  mesh.name = kind;
  mesh.frustumCulled = false; // they are spread over the whole valley
  mesh.receiveShadow = true;
  mesh.customDepthMaterial = posed(new THREE.MeshDepthMaterial(), uniforms);
  let shown = 0;
  let casting = 0; // the first so many also cast shadows
  mesh.onBeforeShadow = () => (mesh.count = casting);
  mesh.onAfterShadow = () => (mesh.count = shown);

  const place = new THREE.Matrix4();
  const turn = new THREE.Euler(0, 0, 0, 'YXZ');
  const spin = new THREE.Quaternion();
  const at = new THREE.Vector3();
  const scale = new THREE.Vector3();
  function put(animal, size) {
    place.compose(at.set(animal.x, animal.y + (animal.lift ?? 0), animal.z), spin.setFromEuler(turn.set(animal.pitch, animal.yaw, 0)), scale.setScalar(size));
    mesh.setMatrixAt(shown, place);
    mesh.instanceColor.setXYZ(shown, animal.tone, animal.tone, animal.tone);
    step.setXYZW(shown, animal.phase, animal.swing, animal.run, animal.male);
    hold.setXYZW(shown, animal.neck, animal.head, animal.look, animal.tail);
    level.setX(shown, animal.y);
    shown++;
  }

  return {
    mesh,
    uniforms,
    /** Draw these animals as seen from `eye`, looking along `forward`. */
    show(animals, eye, forward) {
      shown = casting = 0;
      for (let round = 0; round < 2; round++) {
        for (const animal of animals) {
          const dx = animal.x - eye.x;
          const dy = animal.y - eye.y;
          const dz = animal.z - eye.z;
          const far = Math.hypot(dx, dy, dz);
          const casts = far < NEAR_SHADOW.gone + 3;
          if (casts !== (round === 0) || far > reach || animal.gone >= 1) continue;
          if (!casts && dx * forward.x + dy * forward.y + dz * forward.z < 0) continue; // behind our back
          // From far away an animal is drawn a little too large, or it would be lost in the valley.
          const larger = 1 + 0.85 * smooth(0.13 * reach, 0.64 * reach, far);
          const size = animal.size * larger * (1 - smooth(0.9 * reach, reach, far)) * (1 - (animal.gone ?? 0));
          put(animal, size);
        }
        if (round === 0) casting = shown;
      }
      mesh.count = shown;
      mesh.visible = shown > 0;
      mesh.castShadow = casting > 0 && gait !== NO_LEGS; // no shadow shows on water
      if (!shown) return;
      for (const attribute of [mesh.instanceMatrix, mesh.instanceColor, step, hold, level]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, shown * attribute.itemSize);
        attribute.needsUpdate = true;
      }
    },
  };
}
