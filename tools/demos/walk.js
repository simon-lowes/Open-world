// A practice yard for walking: steps, walls, a corner, trunks, a low roof, and blocks to jump on.
// Open tools/harness.html?demo=walk&live=1 and click the picture to walk.

import { CAMERA } from '../../src/config.js';
import { createControls } from '../../src/controls.js';
import { createPlayer, stepPlayer } from '../../src/player.js';

const YARD = { x: 60, z: -190 };

// Boxes as [x, z, width, depth, bottom, top, turn], in metres from the middle of the yard.
const BOXES = [
  ...[1, 2, 3, 4, 5, 6].map((i) => [-9, -0.6 * i, 3, 0.6, -1, 0.3 * i, 0]), // steps
  [-9, -6.1, 3, 4.4, -1, 1.8, 0], // and the platform they lead to
  [3, -5, 9, 0.3, -1, 3, 0.5], // a thin wall
  [14, -8, 8, 0.6, -1, 3, 0], // a corner
  [18, -4, 0.6, 8, -1, 3, 0],
  [-1, -15, 5, 5, 2.1, 2.5, 0], // a low roof
  [-4, 3, 1.5, 1.5, -1, 0.4, 0.3], // blocks to step on, to jump on, and too high for both
  [0, 3, 1.5, 1.5, -1, 0.75, 0.3],
  [4, 3, 1.5, 1.5, -1, 1.4, 0.3],
];
const TRUNKS = [[8, 1], [9.5, 0.2], [11, 1.2], [9, 2.6], [12, 3]]; // [x, z]

export function demo(bench) {
  const { THREE, scene, camera, renderer, withAir, world } = bench;
  const ground = world.heightAt(YARD.x, YARD.z);
  const colliders = [
    ...BOXES.map(([x, z, width, depth, bottom, top, turn]) => ({
      kind: 'box', x: YARD.x + x, z: YARD.z + z, hx: width / 2, hz: depth / 2, cos: Math.cos(turn), sin: Math.sin(turn),
      y0: ground + bottom, y1: ground + top,
    })),
    ...TRUNKS.map(([x, z]) => ({ kind: 'cyl', x: YARD.x + x, z: YARD.z + z, r: 0.3, y0: ground - 1, y1: ground + 7 })),
  ];

  const stone = withAir(new THREE.MeshLambertMaterial({ color: 0xb8a68a }));
  const wood = withAir(new THREE.MeshLambertMaterial({ color: 0x7a5f47 }));
  for (const c of colliders) {
    const tall = c.y1 - c.y0;
    const box = c.kind === 'box';
    const shape = box ? new THREE.BoxGeometry(2 * c.hx, tall, 2 * c.hz) : new THREE.CylinderGeometry(c.r, c.r, tall, 8);
    const mesh = new THREE.Mesh(shape, box ? stone : wood);
    mesh.position.set(c.x, c.y0 + tall / 2, c.z);
    if (box) mesh.rotation.y = -Math.atan2(c.sin, c.cos);
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }

  const yard = { ...world, collidersNear: () => colliders };
  const player = createPlayer(yard, { x: YARD.x, z: YARD.z + 14 });
  const controls = createControls(renderer.domElement, { onPlay() {}, onPause() {}, onKey() {} });
  renderer.domElement.addEventListener('click', controls.play);
  camera.near = CAMERA.nearIndoors;
  camera.updateProjectionMatrix();
  Object.assign(bench, { player, controls }); // for scripts that drive the page

  return {
    update(dt) {
      player.yaw = controls.look.yaw;
      player.pitch = controls.look.pitch;
      if (controls.playing) stepPlayer(player, controls.input, dt, yard);
      camera.position.set(player.x, player.y + player.eye, player.z);
      camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
    },
  };
}
