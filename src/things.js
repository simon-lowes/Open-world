// What there is to see of the adventure besides the stone folk: the keeper. What they do is worked out in src/quest/, their
// shapes are in src/things/, and here they are drawn.

import * as THREE from '../vendor/three/three.module.js';
import { makeKeeper } from './things/figure.js';
import { createGaze } from './things/keeper.js';

/** `places` as from placesIn(), and `session` as from createSession(). Returns { object, update(dt, camera, player) }. */
export function buildThings(world, places, session) {
  const object = new THREE.Group();
  object.name = 'things of the adventure';
  const keeper = makeKeeper();
  const gaze = createGaze();
  object.add(keeper.object);

  let time = 0;
  return {
    object,
    /** Once in every frame. `dt` is 0 while the game stands still. */
    update(dt, camera, player) {
      const { things } = session.adventure;
      time += dt;

      const seat = { fire: places.keeper, tower: places.perch }[things.keeper];
      keeper.object.visible = Boolean(seat);
      if (seat) {
        keeper.object.position.set(seat.x, seat.y, seat.z);
        keeper.object.rotation.y = seat.yaw;
        keeper.blade.visible = things.sword === 'fire';
        gaze.step(dt, seat, player);
        keeper.pose(gaze, 0, time);
      }
    },
  };
}
