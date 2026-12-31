// The stone folk. What they do is worked out in src/quest/, what that looks like in src/folk/, and here it is drawn.

import * as THREE from '../vendor/three/three.module.js';
import { createCrowd } from './folk/crowd.js';
import { createDrawing } from './folk/drawing.js';
import { KINDS } from './quest/fight.js';
import { HOMES, wayFires } from './quest/places.js';

const SIZES = ['small', 'man', 'ward', 'big', 'elder'];

/** `places` as from placesIn(), and `session` as from createSession(). Returns { object, update(dt, camera, player) }. */
export function buildFolk(world, places, session) {
  const object = new THREE.Group();
  object.name = 'stone folk';
  const drawings = SIZES.map((size) => createDrawing(size, Math.max(1, HOMES.filter((h) => KINDS[h.kind].size === size).length)));
  object.add(...drawings.map((d) => d.mesh));

  const always = [...world.castles, ...world.finds].flatMap((b) => b.fires);
  let [foes, crowd, lit, fires] = [null, null, null, always];
  return {
    object,
    /** Once in every frame. `dt` is 0 while the game stands still. */
    update(dt, camera, player) {
      const { folk, things } = session.adventure;
      if (foes !== folk.all) {
        foes = folk.all;
        crowd = createCrowd(world, foes);
      }
      if (lit !== `${things.fires} ${things.lamp}`) {
        lit = `${things.fires} ${things.lamp}`;
        fires = [...always, ...wayFires(places, things.fires), ...(things.lamp === 'lit' ? [places.lamp] : [])];
      }
      const shown = crowd.step(dt, { eye: camera.position, player, fires });
      SIZES.forEach((size, i) => drawings[i].show(shown[size]));
    },
  };
}
