// Draws what changes in the lake castle as the adventure goes on: the two leaves of its gate, the wardrobes behind it, and the
// people. The adventure says how things are (`things.gate` and `things.people`), and src/castles/ where everything goes.

import * as THREE from '../../vendor/three/three.module.js';
import { withAir } from '../air.js';
import { turnOf } from '../castles/lakegate.js';
import { shaded, meshOf } from './drawing.js';
import { makePerson } from './figure.js';
import { createGaze } from './keeper.js';
import { sleeperShape } from './sleeper.js';

const SEEN = 90; // metres: from further away nobody can make out a person

/** `world.gate` as from buildLakeGate(), `places` as from placesIn(). Returns { object, show(dt, things, eye, player, time) }. */
export function makeYard(world, places) {
  const object = new THREE.Group();
  object.name = 'the lake castle';
  const put = (name, mesh, { x, y, z } = object.position, yaw = 0) => {
    mesh.name = name;
    mesh.position.set(x, y, z);
    mesh.rotation.y = yaw;
    object.add(mesh);
    return mesh;
  };

  const { leaves, wardrobes } = world.gate;
  const walls = withAir(new THREE.MeshLambertMaterial({ vertexColors: true }), { walls: true }); // as the castle itself
  const built = ({ positions, normals, colors }) => meshOf({ position: positions, normal: normals, color: colors }, walls);
  const wings = leaves.map((leaf, i) => put(`leaf ${i}`, built(leaf), leaf));
  const stacks = Object.fromEntries(['in', 'out'].map((where) => [where, put(`wardrobes ${where}`, built(wardrobes[where]))]));

  const people = places.people.map((person) => {
    const all = person.id === 'pip' ? { dark: makePerson(person), lit: makePerson(person, { hat: false }) } : { dark: makePerson(person) };
    const group = put(person.id, new THREE.Group());
    for (const { object: figure } of Object.values(all)) group.add(figure);
    if (all.lit) [all.dark.object.name, all.lit.object.name] = ['pip in a hat', 'pip without a hat'];
    return { person, group, looks: { lit: all.dark, ...all }, gaze: createGaze({ eyes: person.eyes, rest: 0 }) };
  });
  const sleeper = put('asleep in a hat', meshOf(sleeperShape(), shaded(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }))), places.sleeper, places.sleeper.yaw);

  return {
    object,
    show(dt, things, eye, player, time) {
      wings.forEach((wing, i) => (wing.rotation.y = turnOf(leaves[i], things.gate[i])));
      const when = things.people;
      stacks.in.visible = when === 'dark';
      stacks.out.visible = when === 'lit';

      const seen = (at) => Math.hypot(at.x - eye.x, at.y - eye.y, at.z - eye.z) < SEEN;
      people.forEach(({ person, group, looks, gaze }, i) => {
        const at = person[when];
        group.visible = seen(at);
        if (!group.visible) return;
        group.position.set(at.x, at.y, at.z);
        group.rotation.y = at.yaw;
        for (const look of new Set([looks.dark, looks.lit])) look.object.visible = look === looks[when];
        gaze.step(dt, at, player);
        // Nobody holds their head quite still.
        looks[when].pose({ yaw: gaze.yaw + 3 * Math.sin(time * 0.43 + i * 2.1), pitch: gaze.pitch + 1.5 * Math.sin(time * 0.61 + i * 1.3) }, time + i);
      });
      sleeper.visible = when === 'lit' && seen(places.sleeper);
      sleeper.scale.y = 1 + 0.012 * Math.sin(time * 1.1);
    },
  };
}
