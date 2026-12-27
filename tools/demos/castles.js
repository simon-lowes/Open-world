// The castles. `castle=near`, `lake` or `high` puts that one in the middle, on a plain hill, at its real height.
// Otherwise all three stand where they belong.
import { buildCastle } from '../../src/castles/build.js';
import { makeBuildings } from '../../src/castles.js';
import { CASTLES } from '../../src/layout.js';

const HILLS = { near: [0x7f9a45, 0.3], lake: [0x7f9a45, 0.5], high: [0x857d74, 1.2] }; // colour, and how steeply it falls away

export function demo({ THREE, scene, withAir, query }) {
  const id = query.get('castle');
  const sites = id ? [{ ...CASTLES.find((c) => c.id === id), x: 0, z: 0 }] : CASTLES;
  const castles = makeBuildings(sites.map(buildCastle));
  scene.add(castles.object);
  if (id && query.get('ground') !== '0') {
    const [{ y, radius }] = sites;
    const [color, steepness] = HILLS[id];
    const outline = [[0, 0], [radius, 0], [radius + 60, -60 * steepness], [radius + 600, -60 * steepness]];
    const hill = new THREE.Mesh(
      new THREE.LatheGeometry(outline.map(([r, h]) => new THREE.Vector2(r, h)), 40),
      withAir(new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide, flatShading: true })),
    );
    hill.position.y = y;
    hill.receiveShadow = true;
    scene.add(hill);
  }
  return castles;
}
