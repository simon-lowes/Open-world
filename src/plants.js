// Trees, rocks, grass and flowers.
//
// Every tree has three versions. Close to the player it is drawn in full, further away more simply, and beyond about
// 700 m with a handful of triangles. The simple versions stay on the graphics card, sorted into stretches of land. The
// full ones are picked out again whenever the player has moved or turned a little.

import * as THREE from '../vendor/three/three.module.js';
import { NEAR_SHADOW } from './config.js';
import { CARPETS, createCarpet } from './plants/cover.js';
import { createFlowers } from './plants/flowers.js';
import { corners, plantMaterials, plantMesh } from './plants/material.js';
import { rockShapes } from './plants/rocks.js';
import { NUMBERS_PER_TRIANGLE } from './plants/shape.js';
import { arrange, heightOf, NUMBERS_PER_PLANT } from './plants/standing.js';
import { treeShapes } from './plants/trees.js';
import { undergrowthShapes } from './plants/undergrowth.js';
import { START, TIMES } from './times.js';
import { clamp, lerp } from './world/noise.js';

const MOST_NEAR = 4096; // trees and rocks drawn in full at the same time
const STEP = 4; // metres walked before they are picked again
const SWING = 0.15; // radians turned before that
const CROWN = 8; // metres a tree may reach sideways
const JUMP = 20; // metres in one frame that no walker can do

/** Enough corners for the biggest of these shapes at one level of detail. */
const cornersFor = (shapes, level, from) => corners(level, Math.max(...shapes.map((s) => s[level].length)) / NUMBERS_PER_TRIANGLE, from);

export function buildPlants(world) {
  const object = new THREE.Group();
  const standing = [...treeShapes(), ...rockShapes()];
  const undergrowth = undergrowthShapes();
  const { uniforms, solid, shadow } = plantMaterials([...standing, ...undergrowth]);
  const swap = uniforms.uSwap.value;
  const eye = uniforms.uEye.value;
  const forward = uniforms.uForward.value;

  // The simple versions.
  const { data, patches, cells, regions } = arrange(world);
  const all = new THREE.InstancedInterleavedBuffer(data, NUMBERS_PER_PLANT);
  const stretches = [cells, regions].flatMap((list, i) => {
    const level = i + 1;
    const corner = cornersFor(standing, level);
    return list.map(({ from, to, x, y, z, radius, tall }) => {
      const mesh = plantMesh(all, from, to - from, corner, solid);
      const centre = new THREE.Vector3(x, y + tall / 2, z);
      mesh.geometry.boundingSphere = new THREE.Sphere(centre, radius + tall / 2 + CROWN);
      object.add(mesh);
      return { mesh, level, centre, radius: mesh.geometry.boundingSphere.radius };
    });
  });

  // The full versions.
  const picked = new THREE.InstancedInterleavedBuffer(new Float32Array(MOST_NEAR * NUMBERS_PER_PLANT), NUMBERS_PER_PLANT);
  picked.setUsage(THREE.DynamicDrawUsage);
  const near = plantMesh(picked, 0, 0, cornersFor(standing, 0), solid);
  near.frustumCulled = false;
  near.castShadow = near.receiveShadow = true;
  near.customDepthMaterial = shadow;
  let total = 0;
  let casting = 0; // the first so many also cast shadows
  near.onBeforeShadow = () => (near.geometry.instanceCount = casting);
  near.onAfterShadow = () => (near.geometry.instanceCount = total);
  object.add(near);
  const pickedAt = new THREE.Vector3(Infinity, 0, 0);
  const shadow1 = new THREE.Vector2(); // from the foot of something 1 m tall to the end of its shadow
  const pickedFacing = new THREE.Vector3();

  /** First pick what can throw a shadow into view, then the rest of what the camera can see. */
  function pickNear(halfView) {
    pickedAt.copy(eye);
    pickedFacing.copy(forward);
    const reach = swap[1] + STEP;
    total = 0;
    for (let round = 0; round < 2; round++) {
      for (const patch of patches) {
        if (Math.hypot(patch.x - eye.x, patch.y - eye.y, patch.z - eye.z) > reach + patch.radius) continue;
        for (let i = patch.from; i < patch.to && total < MOST_NEAR; i++) {
          const o = i * NUMBERS_PER_PLANT;
          const dx = data[o] - eye.x;
          const dy = data[o + 1] - eye.y;
          const dz = data[o + 2] - eye.z;
          if (Math.hypot(dx, dy, dz) > reach) continue;
          const tall = heightOf(data, i);
          const along = clamp(-(dx * shadow1.x + dz * shadow1.y) / (tall * shadow1.lengthSq()), 0, 1) * tall; // where it comes nearest
          const casts = Math.hypot(dx + shadow1.x * along, dz + shadow1.y * along) < NEAR_SHADOW.gone + STEP + CROWN;
          if (casts !== (round === 0)) continue;
          if (!casts) {
            const up = dy + tall / 2;
            const far = Math.hypot(dx, up, dz);
            const angle = Math.acos((dx * forward.x + up * forward.y + dz * forward.z) / far);
            if (angle > halfView + SWING + Math.asin(Math.min(1, (tall / 2 + CROWN) / far))) continue;
          }
          for (let k = 0; k < NUMBERS_PER_PLANT; k++) picked.array[total * NUMBERS_PER_PLANT + k] = data[o + k];
          total++;
        }
      }
      if (round === 0) casting = total;
    }
    near.geometry.instanceCount = total;
    picked.clearUpdateRanges();
    picked.addUpdateRange(0, total * NUMBERS_PER_PLANT);
    picked.needsUpdate = true;
  }

  // Grass, ferns, reeds and flowers.
  let carpets = [];
  function layCarpets(thickness) {
    for (const { mesh } of carpets) {
      object.remove(mesh);
      mesh.geometry.dispose();
    }
    carpets = CARPETS.map((options) => {
      const carpet = createCarpet(world, { ...options, density: options.density * thickness }, standing.length, (start, count) => {
        buffer.addUpdateRange(start, count);
        buffer.needsUpdate = true;
      });
      const buffer = new THREE.InstancedInterleavedBuffer(carpet.numbers, NUMBERS_PER_PLANT);
      buffer.setUsage(THREE.DynamicDrawUsage);
      const mesh = plantMesh(buffer, 0, carpet.count, cornersFor(undergrowth, options.level, options.from), solid);
      mesh.frustumCulled = false;
      mesh.receiveShadow = true;
      object.add(mesh);
      return { ...options, ...carpet, mesh };
    });
    plantedAt.x = Infinity;
  }
  const plantedAt = new THREE.Vector3();

  let detail;
  function setDetail(level) {
    if (level === detail) return;
    detail = level;
    swap[1] = lerp(70, 130, level);
    swap[2] = lerp(350, 700, level);
    pickedAt.x = Infinity;
    layCarpets(lerp(0.4, 1, level));
  }
  setDetail(1);

  /** Which way the shadows fall at this time of day, from src/times.js. */
  function setTime({ from: [x, y, z] }) {
    shadow1.set(-x / y, -z / y);
    pickedAt.x = Infinity;
  }
  setTime(TIMES[START]);

  return {
    object,
    flowers: createFlowers(() => carpets, undergrowth, standing.length),

    update(dt, time, camera) {
      eye.copy(camera.position);
      forward.set(0, 0, -1).applyQuaternion(camera.quaternion);
      if (eye.distanceTo(pickedAt) > STEP || forward.angleTo(pickedFacing) > SWING) {
        pickNear(Math.atan(Math.tan((camera.fov * Math.PI) / 360) * Math.hypot(1, camera.aspect)));
      }
      for (const { mesh, level, centre, radius } of stretches) {
        const d = centre.distanceTo(eye);
        mesh.visible = d - radius < swap[level + 1] && d + radius > 0.9 * swap[level];
      }
      // A few squares of grass per frame, or all of them after a jump.
      const squares = eye.distanceTo(plantedAt) > JUMP ? Infinity : 2;
      for (const carpet of carpets) carpet.plant(eye.x, eye.z, squares);
      plantedAt.copy(eye);
    },

    /** 0 for a weak computer, 1 for a strong one. */
    setDetail,
    setTime,
  };
}
