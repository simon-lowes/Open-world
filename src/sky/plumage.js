// What each kind of bird looks like, and how all birds of one kind are drawn in one go. Butterflies are drawn the same way.
//
// Every bird faces -z with its wings spread. A wing bends at the shoulder and at the wrist, in the vertex shader.

import * as THREE from '../../vendor/three/three.module.js';
import { withAir } from '../air.js';

const shade = (hex) => new THREE.Color(hex);

/**
 * Collects flat coloured facets. `draw` lists the right half, and the left half is its mirror image.
 * It gets two ways to add one: `face` for the body and `flap` for the wings.
 */
function feathers(draw) {
  const position = [];
  const color = [];
  const inWing = [];
  const add = (wing) => (tint, ...points) => {
    for (const side of [1, -1]) {
      for (let i = 1; i + 1 < points.length; i++) {
        for (const [x, y, z] of [points[0], points[i], points[i + 1]]) {
          position.push(x * side, y, z);
          color.push(tint.r, tint.g, tint.b);
          inWing.push(wing);
        }
      }
    }
  };
  draw(add(0), add(1));
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  geometry.setAttribute('aInWing', new THREE.Float32BufferAttribute(inWing, 1));
  return geometry;
}

/** A body from bill to tail. Each ring is [z, half width, top, bottom, colour above, colour below], the colours reaching to the next ring. */
function body(face, rings) {
  for (let i = 0; i + 1 < rings.length; i++) {
    const [z0, w0, top0, low0, above, below] = rings[i];
    const [z1, w1, top1, low1] = rings[i + 1];
    const [side0, side1] = [[w0, (top0 + low0) / 2, z0], [w1, (top1 + low1) / 2, z1]];
    face(above, [0, top0, z0], [0, top1, z1], side1, side0);
    face(below, side0, side1, [0, low1, z1], [0, low0, z0]);
  }
}

/**
 * A wing. Each line across it is [x, front z, middle z, back z], from the shoulder to the hand.
 * `front` and `back` are the colours before and behind the middle.
 */
function wing(flap, lines, y, front, back) {
  for (let i = 0; i + 1 < lines.length; i++) {
    const [x0, a0, b0, c0] = lines[i];
    const [x1, a1, b1, c1] = lines[i + 1];
    flap(front, [x0, y, a0], [x0, y + 0.01, b0], [x1, y + 0.01, b1], [x1, y, a1]);
    flap(back, [x0, y + 0.01, b0], [x0, y, c0], [x1, y, c1], [x1, y + 0.01, b1]);
  }
}

const SHAPES = {
  // White, with black flight feathers, a long red bill and trailing red legs. Wings 2.6 m.
  stork: () => feathers((face, flap) => {
    const [white, black, red] = [0xf4efe4, 0x26282e, 0xb4472c].map(shade);
    wing(flap, [[0.1, -0.36, 0.22, 0.36], [0.66, -0.5, 0.08, 0.26], [1.26, -0.3, -0.1, 0.1]], 0.055, white, black);
    face(white, [0, 0.02, -0.5], [0, 0.16, -0.05], [0.13, 0.02, -0.08]);
    face(white, [0, 0.02, -0.5], [0.13, 0.02, -0.08], [0, -0.13, -0.08]);
    face(white, [0, 0.16, -0.05], [0, 0.04, 0.62], [0.13, 0.02, -0.08]);
    face(white, [0, -0.13, -0.08], [0.13, 0.02, -0.08], [0, 0.04, 0.62]);
    face(white, [0, 0.07, -0.42], [0.05, 0, -0.42], [0, 0.05, -0.98]);
    face(white, [0, -0.04, -0.42], [0.05, 0, -0.42], [0, 0.02, -0.98]);
    face(red, [0, 0.05, -0.96], [0.03, 0.02, -0.96], [0, 0, -1.25]);
    face(red, [0, 0, 0.45], [0.05, 0, 0.45], [0.03, 0.01, 1], [0, 0.01, 1]);
  }),

  // Grey-brown and heavy, with a long neck held out in front and a white stern. Wings 1.7 m.
  goose: () => feathers((face, flap) => {
    const [bill, head, neck, back, belly, white, ash, dark] = [0xd0803c, 0x6e6152, 0x8b7d6a, 0x857865, 0xb8ab97, 0xf1ece0, 0xb3ada0, 0x4c4740].map(shade);
    body(face, [
      [-0.96, 0.004, 0.045, 0.03, bill, bill], [-0.86, 0.028, 0.075, 0.015, head, head], [-0.77, 0.048, 0.1, 0, head, neck],
      [-0.64, 0.036, 0.07, 0, neck, neck], [-0.34, 0.1, 0.11, -0.09, back, belly], [-0.04, 0.145, 0.14, -0.14, back, belly],
      [0.22, 0.085, 0.09, -0.06, white, white], [0.34, 0.06, 0.06, 0.01, dark, white], [0.5, 0.12, 0.05, 0.045],
    ]);
    wing(flap, [[0.09, -0.24, 0.02, 0.2], [0.44, -0.34, -0.08, 0.12], [0.7, -0.2, -0.04, 0.08], [0.86, 0, 0.03, 0.06]], 0.06, ash, dark);
  }),

  // Dark brown, with a pale head, a white tail and broad wings that end in fingers. Wings 2.3 m.
  eagle: () => feathers((face, flap) => {
    const [bill, head, brown, deep, white, dark] = [0xe0a93f, 0xcdb48a, 0x6f5338, 0x553e2b, 0xf1ecdf, 0x3d3026].map(shade);
    body(face, [
      [-0.66, 0.006, 0, -0.03, bill, bill], [-0.57, 0.036, 0.05, -0.02, head, head], [-0.46, 0.06, 0.08, -0.03, head, head],
      [-0.32, 0.1, 0.1, -0.08, brown, deep], [-0.02, 0.13, 0.12, -0.12, brown, deep], [0.36, 0.07, 0.06, -0.01, white, white], [0.72, 0.22, 0.03, 0.025],
    ]);
    wing(flap, [[0.1, -0.27, 0.05, 0.36], [0.6, -0.37, -0.02, 0.36], [0.95, -0.28, -0.02, 0.24]], 0.05, brown, dark);
    for (let i = 0; i < 5; i++) {
      const z = -0.28 + 0.104 * i;
      flap(dark, [0.95, 0.05, z], [0.95, 0.05, z + 0.1], [1.22 - 0.035 * Math.abs(i - 1.2), 0.05, z + 0.06 + 0.02 * i]);
    }
  }),

  // Black with a blue sheen, a heavy bill and a wedge of a tail. Wings 1.3 m.
  raven: () => feathers((face, flap) => {
    const [black, sheen] = [0x22242b, 0x3b4152].map(shade);
    body(face, [
      [-0.38, 0.006, 0.02, -0.005, black, black], [-0.28, 0.04, 0.06, -0.02, sheen, black], [-0.18, 0.065, 0.08, -0.06, sheen, black],
      [0, 0.085, 0.085, -0.08, black, black], [0.22, 0.045, 0.035, -0.005, black, black], [0.4, 0.09, 0.025, 0.015, black, black], [0.5, 0.02, 0.02, 0.015],
    ]);
    wing(flap, [[0.06, -0.18, 0.03, 0.2], [0.33, -0.25, -0.04, 0.15], [0.54, -0.13, 0, 0.11], [0.66, 0.03, 0.06, 0.09]], 0.04, sheen, black);
  }),

  // A little seed eater: warm brown, with a bright bar that flashes on the wing. Wings 0.42 m, drawn larger than life so that it shows in the grass.
  finch: () => feathers((face, flap) => {
    const [bill, cheek, brown, cream, dark, gold] = [0xd9c9a4, 0xa3402f, 0xa17b4e, 0xe4d6b9, 0x34302c, 0xf0c843].map(shade);
    body(face, [
      [-0.145, 0.003, 0.012, 0.004, bill, bill], [-0.115, 0.02, 0.035, -0.008, cheek, cheek], [-0.085, 0.03, 0.042, -0.02, brown, cream],
      [-0.01, 0.042, 0.04, -0.045, brown, cream], [0.08, 0.016, 0.012, -0.006, dark, cream], [0.165, 0.036, 0.01, 0.006],
    ]);
    wing(flap, [[0.03, -0.07, 0, 0.055], [0.11, -0.09, -0.01, 0.045], [0.175, -0.05, 0, 0.03], [0.215, 0, 0.015, 0.025]], 0.014, dark, gold);
  }),

  // Pale wings with dark tips, for each butterfly to give its own colour. Wings 0.12 m, larger than life like the finch.
  butterfly: () => feathers((face, flap) => {
    const [dark, pale, warm] = [0x3a322e, 0xffffff, 0xe6ded2].map(shade);
    body(face, [[-0.024, 0.002, 0.004, 0, dark, dark], [-0.012, 0.004, 0.006, -0.004, dark, dark], [0.026, 0.001, 0.002, -0.001]]);
    flap(pale, [0.003, 0, -0.016], [0.04, 0, -0.036], [0.047, 0, -0.012], [0.041, 0, 0.001], [0.003, 0, 0.002]);
    // Both dark edges start from their inward corner, so that no part of them lies on the pale part.
    flap(dark, [0.047, 0, -0.012], [0.04, 0, -0.036], [0.058, 0, -0.042], [0.06, 0, -0.03], [0.05, 0, 0.002], [0.041, 0, 0.001]);
    flap(warm, [0.003, 0, 0.002], [0.041, 0, 0.001], [0.04, 0, 0.022], [0.022, 0, 0.033], [0.006, 0, 0.022]);
    flap(dark, [0.04, 0, 0.022], [0.041, 0, 0.001], [0.05, 0, 0.007], [0.046, 0, 0.028], [0.026, 0, 0.041], [0.022, 0, 0.033]);
  }),
};

/** How far from the middle of the body each wing starts, and how far it is from there to the wrist, in metres. */
const JOINTS = { stork: [0.1, 0.56], goose: [0.09, 0.35], eagle: [0.1, 0.5], raven: [0.06, 0.27], finch: [0.03, 0.08], butterfly: [0.003, 1] };

const BEND = /* glsl */ `
  #include <begin_vertex>
  // aWings: how far the wing is raised at the shoulder, and how much more beyond the wrist, in radians.
  float reach = aInWing * max( abs( position.x ) - uWing.x, 0.0 );
  float inner = min( reach, uWing.y );
  float outer = ( reach - inner ) * ( 1.0 - 0.75 * smoothstep( 1.4, 2.4, aWings.y ) ); // a closed wing hides its tip
  float raised = aWings.x + aWings.y;
  transformed.x = sign( position.x ) * ( abs( position.x ) - reach + inner * cos( aWings.x ) + outer * cos( raised ) );
  transformed.y += inner * sin( aWings.x ) + outer * sin( raised );
`;

/**
 * All birds of one kind, in one draw call.
 * @returns {{ mesh: THREE.InstancedMesh, place(i: number, matrix: THREE.Matrix4, inner: number, outer: number): void, done(count?: number): void }}
 */
export function createFlight(kind, count) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  const joints = { value: new THREE.Vector2(...JOINTS[kind]) };
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWing = joints;
    shader.vertexShader = `attribute vec2 aWings;\nattribute float aInWing;\nuniform vec2 uWing;\n${shader.vertexShader.replace('#include <begin_vertex>', BEND)}`;
    // Feathers let light through, so a bird is never just a dark shape from below.
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      'totalEmissiveRadiance += vColor.rgb * vec3( 0.5, 0.52, 0.56 );',
    );
  };
  const mesh = new THREE.InstancedMesh(SHAPES[kind](), withAir(material), count);
  const wings = new THREE.InstancedBufferAttribute(new Float32Array(count * 2), 2);
  wings.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.geometry.setAttribute('aWings', wings);
  mesh.name = kind;
  mesh.frustumCulled = false; // they are spread over the whole valley
  return {
    mesh,
    place(i, matrix, inner, outer) {
      mesh.setMatrixAt(i, matrix);
      wings.setXY(i, inner, outer);
    },
    /** Call once all birds are placed. */
    done(shown = count) {
      mesh.count = shown;
      mesh.visible = shown > 0;
      mesh.instanceMatrix.needsUpdate = true;
      wings.needsUpdate = true;
    },
  };
}
