// The whole sky over stand-ins for the land: rough cones for the mountains, a plain and three blocks for the castles.
//   node tools/shot.mjs "tools/harness.html?demo=sky&sky=0&ground=0&cam=0,252,1430&look=0,200,0" shots/sky/north.png

import { CASTLES, MOUNTAINS } from '../../src/layout.js';
import { buildSky } from '../../src/sky.js';
import { random } from '../../src/world/noise.js';

export function demo({ THREE, scene, camera, withAir }) {
  const solid = (color) => withAir(new THREE.MeshLambertMaterial({ color, flatShading: true }));
  const rock = solid(0x66705c);
  const rand = random(4);
  for (const [x, z, height, radius] of MOUNTAINS) {
    const cone = new THREE.ConeGeometry(radius, height, 13, 7);
    const p = cone.attributes.position;
    const seen = new Map();
    for (let i = 0; i < p.count; i++) {
      const key = `${Math.round(p.getX(i))},${Math.round(p.getY(i))},${Math.round(p.getZ(i))}`;
      if (!seen.has(key)) seen.set(key, [0.72 + 0.5 * rand(), (rand() - 0.5) * height * 0.09]);
      const [k, lift] = seen.get(key);
      const top = p.getY(i) > height * 0.49;
      p.setXYZ(i, p.getX(i) * k, p.getY(i) + (top ? 0 : lift), p.getZ(i) * k);
    }
    const mountain = new THREE.Mesh(cone, rock);
    mountain.position.set(x, height / 2, z);
    scene.add(mountain);
  }
  const plain = new THREE.Mesh(new THREE.CircleGeometry(20000, 48).rotateX(-Math.PI / 2), solid(0x6f8a45));
  plain.position.y = 110;
  scene.add(plain);
  const stone = solid(0xa89a84);
  for (const { x, z, y, radius, height } of CASTLES) {
    const castle = new THREE.Mesh(new THREE.BoxGeometry(radius, height, radius), stone);
    castle.position.set(x, y + height / 2, z);
    scene.add(castle);
    const hill = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.2, radius * 2.6, y - 100, 9), solid(0x7f9a45));
    hill.position.set(x, 100 + (y - 100) / 2, z);
    scene.add(hill);
  }

  const sky = buildSky();
  scene.add(sky.object);
  return { update: (dt, time) => sky.update(dt, time, camera), setTime: sky.setTime };
}
