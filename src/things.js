// What there is to see of the adventure besides the stone folk: the keeper, the people in the lake castle, the warm stones, the
// fires that catch along the way, the great lamp, and what flies about in a fight. What happens is worked out in src/quest/,
// shapes and movements are in src/things/, and here they are drawn.

import * as THREE from '../vendor/three/three.module.js';
import { airUniforms, LAMPS } from './air.js';
import { dawn } from './dawn.js';
import { makeFlames } from './flames.js';
import { wayFires } from './quest/places.js';
import { createBits, ringStones } from './things/bits.js';
import { makeKeeper } from './things/figure.js';
import { makeFlying } from './things/flying.js';
import { createGaze } from './things/keeper.js';
import { WICK } from './things/lamp.js';
import { createFires, nearest, warmLights } from './things/lights.js';
import { makeGlints, makeHalos, makeStar } from './things/points.js';
import { makeSmoke } from './things/smoke.js';
import { makeLamp } from './things/table.js';
import { makePebbles, makeShelf, makeSummerstone } from './things/warm.js';
import { makeYard } from './things/yard.js';
import { random } from './world/noise.js';

const FLAME = 1.45; // metres: the great lamp's
const KINDLED = 0.3; // the share of it that burns at first
const GREAT = 9; // the glow around it after dark is that of a fire this many metres high
const STRUCK = { small: 0.65, man: 1.25, ward: 1.35, big: 1.6, elder: 1.85 }; // metres: how high up a blow meets one of them

/** `places` as from placesIn(), and `session` as from createSession(). Returns { object, happened(events, player), update(dt, camera, player) }. */
export function buildThings(world, places, session) {
  const object = new THREE.Group();
  object.name = 'things of the adventure';
  const put = (name, mesh, { x, y, z } = object.position) => {
    mesh.name = name;
    mesh.position.set(x, y, z);
    object.add(mesh);
    return mesh;
  };

  const keeper = makeKeeper();
  const gaze = createGaze();
  put('keeper', keeper.object);
  const yard = makeYard(world, places);
  object.add(yard.object);

  // What the player looks for
  const stones = places.stones.map((at, i) => ({ id: at.id, mesh: put(`summerstone ${at.id}`, makeSummerstone(i), at) }));
  put('shelf', makeShelf(), places.stones.find((s) => s.id === 'waterfall'));
  const pebbles = makePebbles(places.pebbles);
  const glints = makeGlints(places.pebbles.length);
  put('pebbles', pebbles.mesh);
  put('glints', glints.points);

  // Fires
  const fires = createFires();
  const always = [...(world.castles ?? []), ...(world.finds ?? [])].flatMap((building) => building.fires); // those that never go out
  const flameAt = (name, at, size) => put(name, makeFlames([{ x: 0, y: 0, z: 0, size }]), at);
  const wayside = wayFires(places, places.fires.map((f) => f.id)).map((at) => ({ id: at.id, at, flame: flameAt(`fire ${at.id}`, at, at.size) }));
  put('smoke', makeSmoke(), places.fires.find((f) => f.id === 'camp'));
  const halos = makeHalos(always.length + wayside.length + 1);
  put('halos', halos.points);

  const lamp = makeLamp();
  put('lamp', lamp.object, places.lamp);
  const wick = { ...places.lamp, y: places.lamp.y + WICK };
  const great = flameAt('great flame', wick, FLAME);
  const star = put('star', makeStar(), { ...wick, y: wick.y + 0.5 });
  let burning = 0; // the great flame, as a share of what it will be
  let home = 0; // how many of those who hid in the lake castle are back behind their own windows, as a share
  let frost = 1;

  // What flies about
  const bits = createBits(random(77));
  const [flying, ring] = [makeFlying(bits.all.length), makeFlying(128)];
  put('bits', flying.mesh);
  put('ring', ring.mesh);

  let game = null;
  let left = null;
  let time = 0;

  const events = {
    hit: ({ foe, soft }, player) => strike(soft ? 'chips' : 'dust', foe, player), // it goes in, or meets a hard shell
    touch: ({ foe }, player) => strike('glints', foe, player),
    breaks: ({ foe }, player) => strike('dust', foe, player),
    crumble({ foe }, player) {
      strike('dust', foe, player);
      strike('chips', foe, player);
    },
    stopped: (_, player) => bits.throw('chips', ahead(player)),
    timed: (_, player) => bits.throw('sparks', ahead(player)),
    lands: ({ x, z }) => bits.throw('dust', { x, y: world.heightAt(x, z) + 0.1, z }),
    sinks: ({ x, z }) => bits.throw('drops', { x, y: Math.max(world.heightAt(x, z), world.waterAt(x, z)), z }),
    stone: ({ id }) => bits.throw('sparks', places.stones.find((s) => s.id === id)),
    pebble: ({ id }) => bits.throw('glints', places.pebbles.find((p) => p.id === id)),
    fire: ({ id }) => bits.throw('sparks', places.fires.find((f) => f.id === id)),
    kindled: () => bits.throw('glints', wick),
    lamp: () => bits.throw('sparks', { ...wick, y: wick.y + 0.6 }),
  };

  /** Throws bits from where the sword meets one of the stone folk: on the outside, where the player can see them. */
  function strike(kind, id, player) {
    const foe = session.adventure.folk.all.find((f) => f.id === id);
    if (!foe) return;
    const [dx, dz] = [player.x - foe.x, player.z - foe.z];
    const share = foe.k.radius / Math.max(foe.k.radius, Math.hypot(dx, dz));
    bits.throw(kind, { x: foe.x + dx * share, y: foe.y + STRUCK[foe.k.size], z: foe.z + dz * share });
  }

  /** Where the player holds the sword across. */
  const ahead = ({ x, y, z, eye, yaw }) => ({ x: x - 0.8 * Math.sin(yaw), y: y + eye - 0.2, z: z - 0.8 * Math.cos(yaw) });

  function showKeeper(dt, things, player) {
    const seat = { fire: places.keeper, tower: places.perch }[things.keeper];
    keeper.object.visible = Boolean(seat);
    if (!seat) return;
    keeper.object.position.set(seat.x, seat.y, seat.z);
    keeper.object.rotation.y = seat.yaw;
    keeper.blade.visible = things.sword === 'fire';
    gaze.step(dt, seat, player);
    keeper.pose(gaze, 0, time);
  }

  function showWarm(things) {
    if (left === (left = `${things.stones} ${things.pebbles}`)) return;
    for (const { id, mesh } of stones) mesh.visible = !things.stones.includes(id);
    const still = places.pebbles.filter((p) => !things.pebbles.includes(p.id));
    pebbles.show(still.map((p) => p.id));
    glints.show(still);
  }

  /** Slowly towards a share, or at once in a game that has just been opened. */
  const towards = (now, to, seconds, dt, fresh) => (fresh ? to : now + (to - now) * (1 - Math.exp(-dt / seconds)));

  function showLamp(dt, state, fresh) {
    frost = towards(frost, state === 'empty' ? 1 : 0, 1.6, dt, fresh);
    burning = state === 'lit' ? fires.size('lamp') : towards(burning, state === 'kindled' ? KINDLED : 0, 0.8, dt, fresh);
    lamp.show(frost, state !== 'empty');
    great.visible = burning > 0.02;
    great.scale.setScalar(Math.max(burning, state === 'lit' ? KINDLED : 0));
    star.visible = state === 'lit';
    star.material.uniforms.uBright.value = Math.min(1, burning);
    home = towards(home, state === 'lit' ? 1 : 0, 12, dt, fresh);
    airUniforms.uHome.value = home;
  }

  /** The lights that matter the most around the eye: four by day, and more after dark. Fires flicker, each in its own rhythm. */
  function shine(things, eye) {
    const dark = airUniforms.uDark.value;
    const flicker = (i) => 1 + 0.05 * Math.sin(time * 9.1 + 2.4 * i) + 0.04 * Math.sin(time * 5.3 + 1 + 1.7 * i);
    const size = (id) => (typeof id === 'number' ? flicker(id + 1) : fires.size(id) * flicker(0));
    const some = nearest(warmLights(places, things, size, { dark, fires: always }), eye, dark > 0 ? LAMPS : 4);
    airUniforms.uLampCount.value = some.length;
    some.forEach(({ x, y, z, reach, color, sunk }, i) => {
      airUniforms.uLamps.value[i].set(x, y, z, reach);
      airUniforms.uLampColor.value[i].set(...color, sunk);
    });
  }

  /** The glow in the air around every fire, after dark. */
  function glow(things) {
    halos.points.visible = airUniforms.uDark.value > 0;
    if (!halos.points.visible) return;
    halos.show([
      ...always,
      ...wayside.map(({ id, at }) => ({ ...at, size: at.size * fires.size(id) })),
      { ...wick, size: things.lamp === 'empty' ? 0 : GREAT * burning },
    ]);
  }

  return {
    object,

    /** What the adventure has just reported. */
    happened(list, player) {
      for (const event of list) events[event.what]?.(event, player);
    },

    /** Once in every frame. `dt` is 0 while the game stands still. */
    update(dt, camera, player) {
      const { adventure } = session;
      const { things, folk } = adventure;
      const fresh = game !== adventure;
      game = adventure;
      time += dt;

      showKeeper(dt, things, player);
      yard.show(dt, things, camera.position, player, time);
      showWarm(things);
      fires.step(dt, adventure);
      for (const { id, flame } of wayside) {
        const size = fires.size(id);
        flame.visible = size > 0.02;
        flame.scale.setScalar(size);
      }
      showLamp(dt, things.lamp, fresh);
      shine(things, camera.position);
      glow(things);

      bits.step(dt);
      flying.show(bits.all.filter((b) => b.left > 0));
      ring.show(folk.fight.waves.filter((w) => !(w.wait > 0)).slice(0, 2).flatMap((w) => ringStones(w, world)));

      const { gloom, radius, strength } = dawn(adventure.lit);
      airUniforms.uGloom.value = gloom;
      airUniforms.uDawn.value.set(places.lamp.x, places.lamp.z, radius, strength);
    },
  };
}
