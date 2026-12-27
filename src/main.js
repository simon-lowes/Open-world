// Starts the game: builds the world, then runs it frame by frame.

import * as THREE from '../vendor/three/three.module.js';
import { addDaylight, aimSunShadow, airUniforms } from './air.js';
import { buildAnimals } from './animals.js';
import { makeBuildings } from './castles.js';
import { CAMERA } from './config.js';
import { createControls } from './controls.js';
import { createFeet, soundPlaces } from './hearing.js';
import { buildLandMeshes } from './land.js';
import { buildPlants } from './plants.js';
import { createPlayer, stepPlayer } from './player.js';
import { createQuality } from './quality.js';
import { buildSky } from './sky.js';
import { createSounds } from './sounds.js';
import { useSunlight } from './sunlight.js';
import { createUI } from './ui.js';
import { buildWater } from './water.js';
import { createWorld } from './world/index.js';

let storage = null; // people can switch it off, and then even asking for it is an error
try {
  storage = localStorage;
} catch {}
const sounds = createSounds({ Context: window.AudioContext, storage });

let controls;
let goTo = () => {};
const ui = createUI({
  onPlay: () => controls?.play(),
  onGoTo: (id) => goTo(id),
  onSensitivity: (n) => controls?.setSensitivity(n),
  onSound: (on) => (sounds.on = on),
});
ui.sound(sounds.on);

/** Let the page draw before the next heavy stretch of work. */
const breathe = () => new Promise((done) => {
  requestAnimationFrame(() => setTimeout(done));
  setTimeout(done, 100); // in a hidden tab the line above never comes
});

function createRenderer() {
  const renderer = new THREE.WebGLRenderer({ canvas: document.querySelector('canvas'), antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false; // one frame is drawn in several steps, and the numbers are for all of them
  return renderer;
}

async function start() {
  const renderer = createRenderer();
  const world = await createWorld((done, text) => {
    ui.progress(done, text);
    return breathe();
  });

  ui.progress(0.85, 'Bringing it to life');
  await breathe();
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, innerWidth / innerHeight, CAMERA.near, CAMERA.far);
  camera.rotation.order = 'YXZ';
  const { sun } = addDaylight(scene);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0001;
  sun.shadow.normalBias = 0.05;
  useSunlight(world.sunlight, renderer);

  const plants = buildPlants(world);
  const parts = [buildSky(), makeBuildings([...world.castles, ...world.finds]), plants, buildAnimals(world, plants.flowers), buildWater(world)];
  scene.add(buildLandMeshes(world), ...parts.map((p) => p.object));

  const quality = createQuality(renderer, (level) => plants.setDetail(level));
  const fit = () => {
    camera.aspect = innerWidth / innerHeight;
    // In a narrow window, look further up and down, so that all three castles still fit side by side.
    const tall = THREE.MathUtils.radToDeg(2 * Math.atan(0.72 / camera.aspect));
    camera.fov = THREE.MathUtils.clamp(tall, CAMERA.fov, 80);
    camera.updateProjectionMatrix();
    quality.apply();
  };
  addEventListener('resize', fit);
  fit();

  const player = createPlayer(world, world.places[0]);
  sounds.places = soundPlaces(world);
  const feet = createFeet(sounds, world);
  const steady = matchMedia('(prefers-reduced-motion: reduce)');
  let showStats = false;
  controls = createControls(renderer.domElement, {
    onPlay: () => {
      sounds.start();
      ui.play();
    },
    onPause: () => {
      sounds.stop();
      ui.pause();
    },
    onKey: (code) => {
      if (code !== 'KeyF') return;
      showStats = !showStats;
      if (!showStats) ui.stats(null);
    },
  });
  const look = ({ yaw, pitch }) => Object.assign(controls.look, { yaw, pitch });
  look(player);
  goTo = (id) => {
    const place = world.places.find((p) => p.id === id);
    Object.assign(player, createPlayer(world, place));
    look(place);
  };
  ui.places(world.places.map(({ id, label }) => ({ id, label })));

  function placeCamera() {
    const near = player.wading || player.clearance < 1.5 ? CAMERA.nearClose : CAMERA.near;
    if (camera.near !== near) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    camera.position.set(player.x, player.y + player.eye, player.z);
    camera.rotation.set(player.pitch, player.yaw, 0);
    camera.updateMatrixWorld();
  }

  ui.progress(0.95, 'Opening your eyes');
  await breathe();
  placeCamera();
  renderer.compile(scene, camera);

  let last = performance.now();
  let statsDue = 0;
  function frame(now) {
    const passed = Math.max(0, (now - last) / 1000);
    const dt = Math.min(0.1, passed);
    last = now;
    quality.frame(passed); // before drawing, because a change of size empties the picture
    renderer.info.reset();
    airUniforms.uTime.value += dt;
    player.yaw = controls.look.yaw;
    player.pitch = controls.look.pitch;
    player.bob = steady.matches ? 0 : 1;
    if (controls.playing) {
      stepPlayer(player, controls.input, dt, world);
      controls.spent();
      feet.follow(player);
      sounds.update(player);
    }
    placeCamera();
    for (const part of parts) part.update(dt, airUniforms.uTime.value, camera, renderer);
    aimSunShadow(sun, camera.position.x, camera.position.y, camera.position.z);
    renderer.render(scene, camera);
    if (showStats && now > statsDue) {
      statsDue = now + 400;
      const { calls, triangles } = renderer.info.render;
      ui.stats(`${Math.round(1 / quality.frameTime)} frames a second · ${calls} draws · ${(triangles / 1e6).toFixed(2)} M triangles · quality ${5 - quality.step} of 5`);
    }
  }
  frame(last);
  renderer.setAnimationLoop(frame);
  ui.ready({ touch: controls.touch });
  window.game = { player, controls, world, renderer, camera, quality }; // for the browser tests
}

start().catch((error) => {
  console.error(error);
  const old = !document.createElement('canvas').getContext('webgl2');
  ui.fail(old ? 'This browser cannot draw 3D graphics. Please try a current version of Chrome, Edge, Firefox or Safari on a computer.' : 'Something went wrong while building the world. Reloading the page may help.');
});
