// Plants on their own. Add &show= to choose:
//   world    everything, in whatever world the harness made
//   shapes   every tree and rock, with coarser levels of detail floating above the finer ones; &kind=0,2&levels=0,1
//   ground   every ground plant at eye level, coarser levels further back
import { corners, plantMaterials, plantMesh } from '../../src/plants/material.js';
import { leafColor, NUMBERS_PER_PLANT } from '../../src/plants/standing.js';
import { rockShapes } from '../../src/plants/rocks.js';
import { treeShapes, VARIANTS } from '../../src/plants/trees.js';
import { UNDERGROWTH, undergrowthShapes } from '../../src/plants/undergrowth.js';
import { buildPlants } from '../../src/plants.js';
import { lin, PALETTE, TREE_KINDS } from '../../src/config.js';

const GROUND = 130; // valley height, where the mist is as thin as it is in the game
const numbers = (text, fallback) => text?.split(',').map(Number) ?? fallback;

/** Draw plants given as [x, y, z, size, turn, shape, colour] at one level of detail, whatever the distance. */
function put({ THREE, scene, camera }, shapes, level, from, plants) {
  const { solid, uniforms } = plantMaterials(shapes);
  uniforms.uEye.value.copy(camera.position);
  uniforms.uSwap.value = [0, 1, 2, 3].map((i) => (i > level ? 1e9 : 1e-3));
  const data = new Float32Array(plants.length * NUMBERS_PER_PLANT);
  plants.forEach(([x, y, z, size, turn, shape, color], i) => data.set([x, y, z, size, turn, shape, 1e6, ...color, 0, 0], i * NUMBERS_PER_PLANT));
  const mesh = plantMesh(new THREE.InstancedInterleavedBuffer(data, NUMBERS_PER_PLANT), 0, plants.length, corners(level, 260, from), solid);
  mesh.frustumCulled = false;
  scene.add(mesh);
}

function floor({ THREE, scene, withAir }, color) {
  const plane = new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, GROUND, 0);
  scene.add(new THREE.Mesh(plane, withAir(new THREE.MeshLambertMaterial({ color }))));
}

function shapes(bench) {
  const all = [...treeShapes(), ...rockShapes()];
  const spots = [];
  let x = 0;
  for (const kind of numbers(bench.query.get('kind'), [0, 1, 2, 3, 4])) {
    const tree = TREE_KINDS[kind];
    const room = (tree?.radius ?? 2) + 0.8;
    for (let v = 0; v < (tree ? VARIANTS : rockShapes().length); v++) {
      spots.push([x + room, tree ? 1 : 2, kind * VARIANTS + v, tree ? leafColor(kind, 0.4) : lin(PALETTE.rock)]);
      x += room * 2;
    }
  }
  numbers(bench.query.get('levels'), [0, 1, 2]).forEach((level, row) =>
    put(bench, all, level, 0, spots.map(([at, size, shape, color]) => [at - x / 2, GROUND + row * 26, 0, size, 0.4, shape, color])),
  );
  floor(bench, PALETTE.grassLow);
}

function ground(bench) {
  const colors = { tallGrass: 0xa39c4c, fern: 0x5f8a3a, reeds: 0x8c9a4a, daisy: 0xf4efe2, bell: 0x9a7bc4 };
  const plants = Object.entries(UNDERGROWTH).flatMap(([name, { first, count }]) =>
    Array.from({ length: count }, (_, i) => [first + i, lin(colors[name] ?? PALETTE.grassLow)]),
  );
  for (const level of [0, 1, 2]) {
    put(bench, undergrowthShapes(), level, 0.01, plants.map(([shape, color], i) => [(i - (plants.length - 1) / 2) * 0.8, GROUND, -level * 1.8, 1, shape, shape, color]));
  }
  floor(bench, PALETTE.grassLow);
}

function world({ scene, camera, world, query }) {
  const plants = buildPlants(world);
  if (query.get('detail')) plants.setDetail(Number(query.get('detail')));
  scene.add(plants.object);
  return { update: (dt, time) => plants.update(dt, time, camera), setTime: plants.setTime };
}

export function demo(bench) {
  return { shapes, ground, world }[bench.query.get('show') ?? 'world'](bench);
}
