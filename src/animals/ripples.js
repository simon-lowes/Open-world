// What animals leave on the water: rings that spread, the wake behind a swimmer, the drops of a splash, and mirror images.

import * as THREE from '../../vendor/three/three.module.js';
import { AIR_GLSL, airUniforms } from '../air.js';
import { random } from '../world/noise.js';
import { POSE } from './drawing.js';

const MOST = 72; // rings, wakes and splashes at the same time
const SEEN = 110; // metres from which they can be seen
const RING = 0;
const WAKE = 1;
const DROPS = 2;

/** All three shapes in one. Every corner has a place, how solid it is there, and which of the three it belongs to. */
function markShapes() {
  const position = []; // ring: direction, and to which side of the line; wake: x, 0, z; drops: which way a drop flies
  const more = []; // how solid, or how large a drop is; which shape; and the angle at which a drop has this corner
  const quad = (a, b, c, d) => [a, b, c, a, c, d].forEach(([p, m]) => (position.push(...p), more.push(...m)));

  const n = 14;
  const onRing = (i, side) => {
    const a = (i / n) * Math.PI * 2;
    return [[Math.cos(a), side, Math.sin(a)], [side ? 0 : 1, RING, 0]];
  };
  for (let i = 0; i < n; i++) for (const side of [-1, 0]) quad(onRing(i, side), onRing(i, side + 1), onRing(i + 1, side + 1), onRing(i + 1, side));

  // Two arms that run back from the breast, for a swimmer 1 m long.
  const arm = [[0.1, -0.42, 0.7], [0.36, 0.3, 1], [0.66, 1.2, 0.5], [0.98, 2.3, 0]]; // x, z, solid
  const onArm = (k, side, across) => {
    const [x, z, solid] = arm[k];
    return [[side * (x + across * 0.06 * (1 + 0.5 * k)), 0, z], [across ? 0 : solid, WAKE, 0]];
  };
  for (const side of [1, -1]) for (let k = 0; k < 3; k++) for (const across of [-1, 0]) quad(onArm(k, side, across), onArm(k, side, across + 1), onArm(k + 1, side, across + 1), onArm(k + 1, side, across));

  const rand = random(8);
  for (let i = 0; i < 26; i++) {
    const out = 0.2 + 0.85 * rand();
    const fly = [Math.cos(i * 2.4) * out, 1.1 + 1.9 * rand(), Math.sin(i * 2.4) * out];
    const [size, turn] = [0.3 + 0.7 * rand() ** 2, 6 * rand()];
    for (let corner = 0; corner < 3; corner++) {
      position.push(...fly);
      more.push(size, DROPS, turn + corner * 2.1);
    }
  }
  return { position, more };
}

// Anything that lies on the water is drawn a little nearer to the eye than it is, or the water would hide it. The water
// itself is drawn nearer too, by 3 or 4 thousandths of the way.
const ON_WATER = /* glsl */ `
vec4 onWater( vec3 p, float nearer ) {
  return projectionMatrix * viewMatrix * vec4( mix( p, cameraPosition, nearer + 0.04 / max( distance( p, cameraPosition ), 0.4 ) ), 1.0 );
}
`;

const markVertex = /* glsl */ `
${ON_WATER}
attribute vec3 aMore;
attribute vec4 aAt; // where, and which way it faces
attribute vec4 aMark; // metres across, how strong, which shape, seconds since it began
varying vec3 vPos;
varying float vSolid;
void main() {
  vec3 p = vec3( 0.0 );
  float far = distance( aAt.xyz, cameraPosition );
  vSolid = aMark.y * ( aMark.z < 1.5 ? aMore.x : 1.0 );
  if ( abs( aMore.y - aMark.z ) < 0.5 ) {
    if ( aMark.z < 0.5 ) {
      // Never thinner than the eye can see.
      p.xz = position.xz * ( aMark.x + position.y * max( 0.05 + 0.05 * aMark.x, 0.0016 * far ) );
    } else if ( aMark.z < 1.5 ) {
      float c = cos( aAt.w );
      float s = sin( aAt.w );
      p.xz = aMark.x * vec2( c * position.x + s * position.z, c * position.z - s * position.x );
    } else {
      float t = aMark.w;
      p = aMark.x * vec3( position.xz, position.y ).xzy * t;
      p.y -= 3.2 * t * t;
      float size = max( 0.045 * aMark.x, 0.0014 * far ) * aMore.x * step( 0.0, p.y );
      float turn = aMore.z + 5.0 * t;
      p += size * ( cos( turn ) * vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] ) + sin( turn ) * vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] ) );
    }
  }
  vPos = p + aAt.xyz;
  gl_Position = onWater( vPos, 0.0075 );
}
`;

const markFragment = /* glsl */ `
${AIR_GLSL}
varying vec3 vPos;
varying float vSolid;
void main() {
  vec3 c = vec3( 0.62, 0.74, 0.84 ) * mix( 0.55, 1.0, cloudSun( vPos ) * bakedSun( vPos + vec3( 0.0, 1.5, 0.0 ) ) );
  gl_FragColor = vec4( applyAir( c, vPos ), vSolid );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export function createRipples() {
  const { position, more } = markShapes();
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('aMore', new THREE.Float32BufferAttribute(more, 3));
  const [at, mark] = ['aAt', 'aMark'].map((name) => {
    const attribute = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4);
    attribute.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute(name, attribute);
    return attribute;
  });
  const mesh = new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({ uniforms: airUniforms, vertexShader: markVertex, fragmentShader: markFragment, transparent: true, depthWrite: false, side: THREE.DoubleSide }),
  );
  mesh.name = 'ripples';
  mesh.frustumCulled = false; // they are spread over all the water
  mesh.renderOrder = 3; // on top of the water and of what it mirrors

  const alive = []; // rings and splashes: { x, y, z, size, strength, shape, age, lasts }
  const add = (one) => {
    if (alive.length > MOST / 2) alive.shift();
    alive.push(one);
  };
  let shown = 0;
  function put(x, y, z, yaw, size, strength, shape, age) {
    if (shown >= MOST || strength < 0.01) return;
    at.setXYZW(shown, x, y, z, yaw);
    mark.setXYZW(shown, size, strength, shape, age);
    shown++;
  }

  const ring = (x, y, z, size, strength, age = 0) => add({ x, y, z, size, strength, shape: RING, age, lasts: 1.2 + size });

  return {
    mesh,
    /** A ring that spreads to `size` metres across. */
    ring,
    /** A fish of this size breaks the surface. */
    splash(x, y, z, size) {
      add({ x, y, z, size, strength: 0.95, shape: DROPS, age: 0, lasts: 1.2 });
      ring(x, y, z, 1.8 * size, 1);
      ring(x, y, z, 1.2 * size, 0.8, -0.35);
    },
    /** @param swimmers birds on the water, each with x, y, z, yaw, speed, and how long it is */
    update(dt, eye, swimmers) {
      shown = 0;
      const fades = (x, z) => 1 - Math.min(1, Math.hypot(x - eye.x, z - eye.z) / SEEN) ** 3;
      for (let i = alive.length - 1; i >= 0; i--) {
        const one = alive[i];
        one.age += dt;
        const t = one.age / one.lasts;
        if (t >= 1) alive.splice(i, 1);
        else if (one.shape === DROPS) put(one.x, one.y, one.z, 0, one.size, one.strength * fades(one.x, one.z), DROPS, one.age);
        else if (t > 0) put(one.x, one.y, one.z, 0, (one.size / 2) * (0.12 + 0.88 * Math.sqrt(t)), 0.5 * one.strength * Math.min(1, 8 * t) * (1 - t) * fades(one.x, one.z), RING, 0);
      }
      for (const b of swimmers) {
        const strength = 0.55 * Math.min(1, b.speed / 0.7) * fades(b.x, b.z);
        if (b.speed > 0.08) put(b.x, b.y, b.z, b.yaw, b.long, strength, WAKE, 0);
      }
      geometry.instanceCount = shown;
      mesh.visible = shown > 0;
      if (!shown) return;
      for (const attribute of [at, mark]) {
        attribute.clearUpdateRanges();
        attribute.addUpdateRange(0, shown * 4);
        attribute.needsUpdate = true;
      }
    },
  };
}

/**
 * The water's mirror knows only the land and the castle, so whatever swims brings its own mirror image. Each corner
 * above the water is put on the surface, where the eye sees it mirrored, and trembles a little with the ripples.
 * @param drawing what createDrawing() in drawing.js returned
 */
export function createReflection({ mesh, uniforms }) {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...airUniforms, ...uniforms },
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.BackSide, // a mirror image is inside out
    vertexShader: /* glsl */ `
uniform float uTime;
attribute float aLevel; // of the water
${POSE}
${ON_WATER}
varying vec3 vPos;
varying vec3 vTint;
varying float vSeen;
void main() {
  vec3 p = ( instanceMatrix * vec4( pose( position ), 1.0 ) ).xyz;
  float up = max( p.y - aLevel, 0.0 );
  float over = cameraPosition.y - aLevel;
  vPos = vec3( mix( p.xz, cameraPosition.xz, up / ( over + up ) ), aLevel ).xzy;
  float far = distance( vPos, cameraPosition );
  vec2 aside = vec2( cameraPosition.z - vPos.z, vPos.x - cameraPosition.x ) / far;
  vPos.xz += aside * up * 0.09 * sin( uTime * 2.3 + up * 21.0 + p.x );
  // The flatter the eye looks at the water, the more it mirrors. From afar the ripples blur it.
  float steep = max( over / far, 0.02 );
  vSeen = ( 0.02 + 0.98 * pow( 1.0 - steep, 4.0 ) ) * ( 1.0 - 0.6 * smoothstep( 0.0, 0.9, up ) ) * ( 1.0 - smoothstep( 60.0, 200.0, far ) );
  vTint = color * instanceColor;
  gl_Position = onWater( vPos, 0.006 );
  if ( over < 0.1 || vSeen < 0.004 ) gl_Position = vec4( 0.0, 0.0, 2.0, 1.0 ); // nothing to see from below, or from too far away
}`,
    fragmentShader: /* glsl */ `
${AIR_GLSL}
varying vec3 vPos;
varying vec3 vTint;
varying float vSeen;
void main() {
  vec3 light = vec3( 0.68, 0.57, 0.42 ) * cloudSun( vPos ) * bakedSun( vPos + vec3( 0.0, 1.0, 0.0 ) ) + vec3( 0.42, 0.45, 0.5 );
  gl_FragColor = vec4( applyAir( vTint * light, vPos ), 0.95 * vSeen );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
  const image = new THREE.InstancedMesh(mesh.geometry, material, 0);
  image.instanceMatrix = mesh.instanceMatrix;
  image.instanceColor = mesh.instanceColor;
  image.name = `${mesh.name} in the water`;
  image.frustumCulled = false;
  image.renderOrder = 2; // after the water
  return {
    mesh: image,
    update() {
      image.count = mesh.count;
      image.visible = mesh.visible;
    },
  };
}
