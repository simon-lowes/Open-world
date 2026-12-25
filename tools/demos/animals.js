// Animals on their own. Add &show= to choose:
//   poses    one kind in every pose, side by side; &kind=deer, or any other, also swan, duck and fish
//   strides  one kind walking and running, caught at eight moments of a stride
//   birds    every kind of bird and a butterfly, a row for each pose, all drawn with the same wing span
import { createDrawing } from '../../src/animals/drawing.js';
import { PADDLERS } from '../../src/animals/family.js';
import { HABITS } from '../../src/animals/herd.js';
import { PALETTE } from '../../src/config.js';
import { createFlight } from '../../src/sky/plumage.js';

const GROUND = 130; // valley height, where the mist is as thin as it is in the game
const STILL = { x: 0, y: GROUND, z: 0, yaw: Math.PI / 2, pitch: 0, size: 1, male: 0, tone: 1, phase: 0, swing: 0, run: 0, neck: 0, head: 0, look: 0, tail: 0 };

function put({ THREE, scene, camera, withAir }, kind, animals) {
  const drawing = createDrawing(kind, animals.length);
  drawing.show(animals.map((a) => ({ ...STILL, ...a })), camera.position, camera.getWorldDirection(new THREE.Vector3()));
  scene.add(drawing.mesh);
  const plane = new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2).translate(0, GROUND, 0);
  const floor = new THREE.Mesh(plane, withAir(new THREE.MeshLambertMaterial({ color: PALETTE.grassLow })));
  floor.receiveShadow = true;
  scene.add(floor);
}

const SHOWS = {
  poses(bench) {
    const kind = bench.query.get('kind') ?? 'deer';
    const wide = Number(bench.query.get('wide') ?? 2.6);
    const { feed = [0, 0], tips = 0 } = PADDLERS[kind] ?? {};
    const { graze, legs, tail, rears = 0 } = HABITS[kind] ?? { graze: feed, legs: 0, tail: 0.6, rears: -tips };
    const poses = [
      { male: 1 }, { pitch: rears, lift: Math.sin(rears) * legs, neck: 0.8 * rears }, { neck: graze[0], head: graze[1] }, { look: 0.9 },
      { yaw: 0.7 }, { yaw: 2.4, male: 1 }, { yaw: 0, neck: 0.2 }, { yaw: Math.PI, tail },
    ];
    const y = GROUND + (kind === 'fish' ? 0.15 : 0);
    put(bench, kind, poses.map((p, i) => ({ ...p, x: ((i % 4) - 1.5) * wide, y, z: -Math.floor(i / 4) * wide * 1.3 })));
  },
  strides(bench) {
    const kind = bench.query.get('kind') ?? 'deer';
    const wide = Number(bench.query.get('wide') ?? 2.6);
    put(bench, kind, Array.from({ length: 16 }, (_, i) => {
      const run = i < 8 ? 0 : 1;
      const row = Math.floor(i / 4);
      return { x: ((i % 4) - 1.5) * wide, y: GROUND + (3 - row) * wide * 0.8, phase: (i % 8) / 8, run, swing: run ? 0.62 : 0.44, neck: run ? 0.35 : 0.1, tail: run * HABITS[kind].tail };
    }));
  },
  birds({ THREE, scene }) {
    const spans = { stork: 2.6, goose: 1.72, eagle: 2.4, raven: 1.32, finch: 0.43, butterfly: 0.12 };
    // Seen from above, from below, from the side with raised wings, and coming closer. Turns about x, y and z, then the wings.
    const poses = [[Math.PI / 2, 0, 0, 0.05, 0], [-Math.PI / 2, 0, 0, 0.05, 0], [0.1, 1.1, 0.1, 0.7, -0.2], [0.1, 2.6, 0.3, -0.2, -0.2]];
    Object.entries(spans).forEach(([kind, span], column) => {
      const flight = createFlight(kind, poses.length);
      poses.forEach(([x, y, z, inner, outer], row) => {
        const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z, 'YXZ')).scale(new THREE.Vector3().setScalar(2.4 / span));
        flight.place(row, turn.setPosition((column - 2.5) * 2.9, GROUND + 9 - row * 2.4, 0), inner, outer);
      });
      flight.done();
      scene.add(flight.mesh);
    });
  },
};

export function demo(bench) {
  return SHOWS[bench.query.get('show') ?? 'poses'](bench);
}
