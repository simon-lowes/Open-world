// A picture of the castle by the lake, the way the water shows it. Its towers are too slender for the map in mirror.js.
//
// A mirror shows what an eye would see from the same distance behind the glass. So once per frame the castle is drawn
// from below the lake, straight under the real eye, and the water shader looks up its reflected rays in that picture.

import * as THREE from '../../vendor/three/three.module.js';
import { airUniforms } from '../air.js';
import { castleFragment, castleVertex } from './shaders.js';

const SIZE = 512;
const FAR = 1800;

/**
 * `entries` is a list of `{ castle, level, lakeMiddle }`, or empty when there are none. Only one shared render target is
 * allocated and at most one castle is drawn per frame. Returns { uniforms, draw(renderer, eye, effects) }.
 */
export function createPortrait(entries = []) {
  const uniforms = {
    uCastle: { value: null },
    uCastleView: { value: new THREE.Matrix4() },
    uCastleAt: { value: new THREE.Vector2(1e6, 1e6) },
  };
  const valid = entries.filter((e) => e && e.castle);
  if (!valid.length) return { uniforms, draw() {} };

  const target = new THREE.WebGLRenderTarget(SIZE, SIZE, {
    type: THREE.HalfFloatType,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  });
  uniforms.uCastle.value = target.texture;

  const scene = new THREE.Scene();
  const material = new THREE.ShaderMaterial({
    uniforms: airUniforms,
    vertexShader: castleVertex,
    fragmentShader: castleFragment,
    vertexColors: true,
  });
  const items = valid.map(({ castle, level, lakeMiddle }) => {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(castle.positions, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(castle.normals, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(castle.colors, 3));
    geometry.setAttribute('pane', new THREE.BufferAttribute(castle.panes, 2, true));
    geometry.computeBoundingSphere();
    const { center, radius } = geometry.boundingSphere;
    const mesh = new THREE.Mesh(geometry, material);
    mesh.visible = false;
    scene.add(mesh);
    return { mesh, level, lakeMiddle, center, radius };
  });
  const camera = new THREE.PerspectiveCamera();

  function draw(renderer, eye, effects = 1) {
    if (effects <= 0) {
      uniforms.uCastleAt.value.set(1e6, 1e6);
      return;
    }
    let best = items[0];
    let bestDist = Math.hypot(eye.x - best.lakeMiddle[0], eye.z - best.lakeMiddle[1]);
    for (let i = 1; i < items.length; i++) {
      const d = Math.hypot(eye.x - items[i].lakeMiddle[0], eye.z - items[i].lakeMiddle[1]);
      if (d < bestDist) {
        best = items[i];
        bestDist = d;
      }
    }
    if (bestDist > FAR) {
      uniforms.uCastleAt.value.set(1e6, 1e6);
      return;
    }
    camera.position.set(eye.x, 2 * best.level - eye.y, eye.z);
    const distance = camera.position.distanceTo(best.center);
    if (distance < 1.1 * best.radius) {
      uniforms.uCastleAt.value.set(1e6, 1e6);
      return; // from inside the castle there is nothing to see of it in the water
    }
    for (const item of items) item.mesh.visible = item === best;
    uniforms.uCastleAt.value.set(best.center.x, best.center.z);
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.asin(best.radius / distance));
    camera.near = distance - best.radius;
    camera.far = distance + best.radius;
    camera.updateProjectionMatrix();
    camera.lookAt(best.center);
    camera.updateMatrixWorld();
    uniforms.uCastleView.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);

    const alpha = renderer.getClearAlpha();
    renderer.setClearAlpha(0);
    renderer.setRenderTarget(target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.setClearAlpha(alpha);
  }
  return { uniforms, draw };
}
