// Checks on the sunlight that is worked into the land: it follows the sun, wherever that stands.

import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { CASTLES } from '../src/layout.js';
import { TIMES } from '../src/times.js';
import { createWorld } from '../src/world/index.js';

let world;
before(async () => {
  world = await createWorld();
});

/** Light from a compass bearing and a height, both in degrees. */
const light = (bearing, up) => {
  const [b, u] = [bearing, up].map((v) => (v * Math.PI) / 180);
  return [Math.sin(b) * Math.cos(u), Math.sin(u), -Math.cos(b) * Math.cos(u)];
};
/** How much sun the ground gets at a spot, from 0 to 1. */
function sunAt({ height, ground }, x, z) {
  const { x0, z0, step, nx } = height;
  return ground[2 * (Math.round((z - z0) / step) * nx + Math.round((x - x0) / step))] / 255;
}

describe('sunlight on the land', () => {
  it('leaves the shadow of a castle on the side away from the sun, wherever it stands', () => {
    const { x, z, radius } = CASTLES.find((c) => c.id === 'near');
    for (let bearing = 0; bearing < 360; bearing += 30) {
      const baked = world.sunlight.from(light(bearing, 32));
      const [east, south] = [Math.sin((bearing * Math.PI) / 180), -Math.cos((bearing * Math.PI) / 180)];
      const mean = (side) => {
        const far = [];
        for (let out = radius - 4; out < radius + 14; out += 3) for (let along = -24; along <= 24; along += 4) far.push(sunAt(baked, x + side * east * out - south * along, z + side * south * out + east * along));
        return far.reduce((a, b) => a + b, 0) / far.length;
      };
      const [sunny, shady] = [mean(1), mean(-1)];
      assert.ok(sunny > shady + 0.35, `with the sun at ${bearing}, its sunny side gets ${sunny.toFixed(2)} and its shady side ${shady.toFixed(2)}`);
    }
  });

  it('throws longer shadows the lower the sun stands', () => {
    const { x, z } = CASTLES.find((c) => c.id === 'near');
    const [high, low] = [40, 14].map((up) => {
      const baked = world.sunlight.from(light(250, up));
      let dark = 0;
      for (let out = 0; out < 400; out += 4) for (let along = -40; along <= 40; along += 8) dark += sunAt(baked, x + out, z + along) < 0.5;
      return dark;
    });
    assert.ok(low > 1.5 * high, `${low} dark spots in low light, ${high} in high light`);
  });

  it('knows how the far mountains are lit at every time of day', () => {
    const { suns, count, normals } = world.land;
    assert.equal(suns.length, count * 4);
    Object.values(TIMES).forEach(({ from }, k) => {
      const [faces, turned] = [[], []];
      for (let t = 0; t < count; t += 7) {
        const straight = normals[t * 3] * from[0] + normals[t * 3 + 1] * from[1] + normals[t * 3 + 2] * from[2];
        if (straight > 0.75) faces.push(suns[t * 4 + k]);
        if (straight < -0.1) turned.push(suns[t * 4 + k]);
      }
      const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length / 255;
      assert.ok(mean(faces) > mean(turned) + 0.25, `${Object.keys(TIMES)[k]}: ${mean(faces)} on what faces the sun, ${mean(turned)} on what is turned away`);
    });
  });
});
