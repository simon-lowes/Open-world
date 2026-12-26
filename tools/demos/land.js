// The real land on its own. With trees=1, plain cones stand where the trees go.
import { buildLandMeshes } from '../../src/land.js';
import { TREE_KINDS } from '../../src/config.js';

export function demo({ THREE, scene, world, query, withAir }) {
  scene.add(buildLandMeshes(world));
  if (query.get('trees') !== '1') return;
  const material = withAir(new THREE.MeshLambertMaterial({ color: 0x3f6b3a, flatShading: true }));
  for (const list of [world.trees, world.farTrees]) {
    const cones = new THREE.InstancedMesh(new THREE.ConeGeometry(1, 1, 6).translate(0, 0.5, 0), material, list.count);
    const m = new THREE.Matrix4();
    for (let i = 0; i < list.count; i++) {
      const kind = TREE_KINDS[list.kind[i]];
      m.makeScale(kind.radius * list.size[i], kind.height * list.size[i], kind.radius * list.size[i]).setPosition(list.x[i], list.y[i], list.z[i]);
      cones.setMatrixAt(i, m);
    }
    cones.frustumCulled = false;
    scene.add(cones);
  }
}
