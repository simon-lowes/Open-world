// A picture of the castle by the lake, the way the water shows it. Its towers are too slender for the map in mirror.js.
//
// A mirror shows what an eye would see from the same distance behind the glass. So once per frame the castle is drawn
// from below the lake, straight under the real eye, and the water shader looks up its reflected rays in that picture.

import * as THREE from '../../vendor/three/three.module.js';
import { airUniforms } from '../air.js';
import { castleFragment, castleVertex } from './shaders.js';

const SIZE = 512;

/**
 * `castle` comes from src/castles/build.js; without one the picture stays empty. `level` is the height of the lake.
 * Returns { uniforms, draw(renderer, eye) }, with the uniforms for the water shader.
 */
export function createPortrait(castle, level) {
  const uniforms = { uCastle: { value: null }, uCastleView: { value: new THREE.Matrix4() }, uCastleAt: { value: new THREE.Vector2() } };
  if (!castle) return { uniforms, draw() {} };

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(castle.positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(castle.normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(castle.colors, 3));
  geometry.computeBoundingSphere();
  const { center, radius } = geometry.boundingSphere;

  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  uniforms.uCastle.value = target.texture;
  uniforms.uCastleAt.value.set(center.x, center.z);

  const scene = new THREE.Scene();
  scene.add(new THREE.Mesh(geometry, new THREE.ShaderMaterial({ uniforms: airUniforms, vertexShader: castleVertex, fragmentShader: castleFragment, vertexColors: true })));
  const camera = new THREE.PerspectiveCamera();

  function draw(renderer, eye) {
    camera.position.set(eye.x, 2 * level - eye.y, eye.z);
    const distance = camera.position.distanceTo(center);
    if (distance < 1.1 * radius) return; // from inside the castle there is nothing to see of it in the lake
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.asin(radius / distance));
    camera.near = distance - radius;
    camera.far = distance + radius;
    camera.updateProjectionMatrix();
    camera.lookAt(center);
    camera.updateMatrixWorld();
    uniforms.uCastleView.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

    const { info } = renderer;
    const before = { target: renderer.getRenderTarget(), alpha: renderer.getClearAlpha(), autoReset: info.autoReset };
    info.autoReset = false; // so that this drawing counts towards the frame it belongs to
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(before.target);
    renderer.setClearAlpha(before.alpha);
    info.autoReset = before.autoReset;
  }
  return { uniforms, draw };
}
