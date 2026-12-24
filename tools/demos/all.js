// Everything together, from any camera. Use with world=real&sky=0.
import { buildLandMeshes } from '../../src/land.js';

const PARTS = {
  sky: ['../../src/sky.js', (m) => m.buildSky()],
  castles: ['../../src/castles.js', (m, world) => m.makeCastles(world.castles)],
  plants: ['../../src/plants.js', (m, world) => m.buildPlants(world)],
  water: ['../../src/water.js', (m, world) => m.buildWater(world)],
};

export async function demo({ scene, world, query, camera }) {
  let last = performance.now();
  const lap = (name) => {
    const now = performance.now();
    if (query.get('timing')) console.log(`${name}: ${Math.round(now - last)} ms`);
    last = now;
  };
  scene.add(buildLandMeshes(world));
  lap('land meshes');
  const skip = (query.get('skip') ?? '').split(',');
  const parts = [];
  for (const [name, [path, make]] of Object.entries(PARTS)) {
    if (skip.includes(name)) continue;
    const part = make(await import(path), world);
    scene.add(part.object);
    parts.push(part);
    lap(name);
  }
  return { update: (dt, time) => parts.forEach((p) => p.update(dt, time, camera)) };
}
