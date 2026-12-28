// Everything together, from any camera. Use with world=real&sky=0.
import { buildLandMeshes } from '../../src/land.js';

const PARTS = {
  sky: ['../../src/sky.js', (m) => m.buildSky()],
  castles: ['../../src/castles.js', (m, world) => m.makeBuildings([...world.castles, ...world.finds])],
  plants: ['../../src/plants.js', (m, world) => m.buildPlants(world)],
  animals: ['../../src/animals.js', (m, world, { plants }) => m.buildAnimals(world, plants?.flowers)],
  water: ['../../src/water.js', (m, world) => m.buildWater(world)],
  rain: ['../../src/rain.js', (m, world) => m.buildRain(world)],
};

export async function demo({ scene, world, query }) {
  let last = performance.now();
  const lap = (name) => {
    const now = performance.now();
    if (query.get('timing')) console.log(`${name}: ${Math.round(now - last)} ms`);
    last = now;
  };
  scene.add(buildLandMeshes(world));
  lap('land meshes');
  const skip = (query.get('skip') ?? '').split(',');
  const parts = {};
  for (const [name, [path, make]] of Object.entries(PARTS)) {
    if (skip.includes(name)) continue;
    const part = make(await import(path), world, parts);
    scene.add(part.object);
    parts[name] = part;
    lap(name);
  }
  const every = Object.values(parts);
  return {
    parts,
    update: (...now) => every.forEach((p) => p.update(...now)),
    setTime: (time) => every.forEach((p) => p.setTime?.(time)),
    setRain: (falling) => every.forEach((p) => p.setRain?.(falling)),
  };
}
