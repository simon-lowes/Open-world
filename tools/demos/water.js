// Water with its land, the castles and the sky, in the small world or the real one. For the woods as well, use demo=all.
//   node tools/shot.mjs "tools/harness.html?demo=water&cam=30,103,70&look=0,97,-40" shots/water/small.png
//   node tools/shot.mjs "tools/harness.html?demo=water&world=real&time=10&fov=60&cam=-500,110.1,593&look=-560,136,100" shots/water/lake.png

import { makeCastles } from '../../src/castles.js';
import { buildLandMeshes } from '../../src/land.js';
import { buildSky } from '../../src/sky.js';
import { buildWater } from '../../src/water.js';

export function demo({ scene, camera, world }) {
  const parts = [buildSky(), buildWater(world)];
  if (!world.fake) {
    scene.add(buildLandMeshes(world));
    parts.push(makeCastles(world.castles));
  }
  scene.add(...parts.map((part) => part.object));
  return { update: (dt, time) => parts.forEach((part) => part.update(dt, time, camera)) };
}
