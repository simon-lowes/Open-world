// Plants on their own. Add &show= to choose:
//   world    everything, in whatever world the harness made
//   shapes   every shape, with coarser levels of detail floating above the finer ones
import { corners, plantMaterials, plantMesh } from '../../src/plants/material.js';
import { NUMBERS_PER_PLANT, leafColor } from '../../src/plants/standing.js';
import { rockShapes } from '../../src/plants/rocks.js';
import { treeShapes } from '../../src/plants/trees.js';
import { buildPlants } from '../../src/plants.js';
import { lin, PALETTE, TREE_KINDS } from '../../src/config.js';

function shapes({ THREE, scene, camera, query, withAir }) {
  const all = [...treeShapes(), ...rockShapes()];
  const { solid, uniforms } = plantMaterials(all);
  const only = query.get('kind')?.split(',').map(Number) ?? [0, 1, 2, 3, 4];
  let x = 0;
  const spots = [];
  all.forEach((levels, shape) => {
    const kind = Math.floor(shape / 3);
    if (!only.includes(Math.min(4, kind))) return;
    const r = (TREE_KINDS[kind]?.radius ?? 2) + 0.8;
    x += r;
    spots.push([x, shape, kind]);
    x += r;
  });
  const rows = query.get('levels')?.split(',').map(Number) ?? [0, 1, 2];
  rows.forEach((level, row) => {
    const data = new Float32Array(spots.length * NUMBERS_PER_PLANT);
    spots.forEach(([sx, shape, kind], i) => {
      const color = kind < 4 ? leafColor(kind, 0.5) : lin(PALETTE.rock);
      data.set([sx - x / 2, 130 + row * 26, 0, kind < 4 ? 1 : 2, 0.4, shape, 1e6, ...color, 0, 0], i * NUMBERS_PER_PLANT);
    });
    const mesh = plantMesh(new THREE.InstancedInterleavedBuffer(data, NUMBERS_PER_PLANT), 0, spots.length, corners(level, 280, 0), solid);
    mesh.frustumCulled = false;
    scene.add(mesh);
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, 130, 0), withAir(new THREE.MeshLambertMaterial({ color: PALETTE.grassLow })));
  scene.add(ground);
  uniforms.uEye.value.copy(camera.position);
}

function world({ scene, camera, world, query }) {
  const plants = buildPlants(world);
  if (query.get('detail')) plants.setDetail(Number(query.get('detail')));
  scene.add(plants.object);
  return { update: (dt, time) => plants.update(dt, time, camera) };
}

export function demo(bench) {
  return { shapes, world }[bench.query.get('show') ?? 'world'](bench);
}
