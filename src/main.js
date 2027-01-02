// Starts the game: builds the world, then runs it frame by frame.

import * as THREE from '../vendor/three/three.module.js';
import { aimSunShadow, airUniforms } from './air.js';
import { buildAnimals } from './animals.js';
import { createAttention } from './attend.js';
import { makeBuildings } from './castles.js';
import { CAMERA } from './config.js';
import { createControls } from './controls.js';
import { createDaylight } from './daylight.js';
import { buildFolk } from './folk.js';
import { buildHand } from './hand.js';
import { createFeet, createFolkFeet, enclosure, soundPlaces, soundsAround } from './hearing.js';
import { createHud } from './hud.js';
import { buildLandMeshes } from './land.js';
import { buildPlants } from './plants.js';
import { createPlayer } from './player.js';
import { createQuality } from './quality.js';
import { placesIn, THINGS, wayFires } from './quest/places.js';
import { createSession } from './quest/session.js';
import { readState } from './quest/state.js';
import { buildRain } from './rain.js';
import { createSaves } from './saves.js';
import { buildSky } from './sky.js';
import { createSounds } from './sounds.js';
import { createTell } from './tell.js';
import { buildThings } from './things.js';
import { createUI } from './ui.js';
import { createView } from './view.js';
import { buildWater } from './water.js';
import { createWeather, falling, staysClear } from './weather.js';
import { createWorld } from './world/index.js';

let storage = null; // people can switch it off, and then even asking for it is an error
try {
  storage = localStorage;
} catch {}
const sounds = createSounds({ Context: window.AudioContext, storage });
// Looking for a saved game may take a while, so it begins before the world is built.
const saves = createSaves({ storage, claude: window.claude, read: (state) => readState(state, THINGS), onFound: () => found() });

let controls;
let session;
let weather;
let found = () => {}; // a saved game has turned up later than the page could wait
let goTo = () => {};
const ui = createUI({
  onPlay: () => controls?.play(),
  onGoTo: (id) => goTo(id),
  onSensitivity: (n) => controls?.setSensitivity(n),
  onSound: (on) => (sounds.on = on),
  onWeather: (id) => weather?.choose(id),
  onRestart: () => session?.restart(),
  onOther: () => session?.change(),
});
ui.sound(sounds.on);
const hud = createHud({
  onAnswer: (n) => session?.adventure.answer(n),
  onNext: () => session?.adventure.next(),
});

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

  const plants = buildPlants(world);
  const parts = [buildSky(), makeBuildings([...world.castles, ...world.finds]), plants, buildAnimals(world, plants.flowers), buildWater(world), buildRain(world)];
  scene.add(buildLandMeshes(world), ...parts.map((p) => p.object));
  const daylight = createDaylight({ scene, sunlight: world.sunlight, renderer, parts });
  const { sun } = daylight;
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.bias = -0.0001;
  sun.shadow.normalBias = 0.05;
  sun.shadow.radius = 1.5;

  const quality = createQuality(renderer, (level, tier) => {
    plants.setDetail(level);
    airUniforms.uEffects.value = tier.effects;
    if (sun.shadow.mapSize.x !== tier.shadows) {
      sun.shadow.mapSize.set(tier.shadows, tier.shadows);
      sun.shadow.map?.dispose();
      sun.shadow.map = null;
    }
  });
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

  ui.progress(0.92, 'Looking for your saved game');
  await saves.ready;

  const player = createPlayer(world, world.places[0]);
  const places = placesIn(world);
  const feet = createFeet(sounds, world);
  const folkFeet = createFolkFeet(sounds);
  const steady = matchMedia('(prefers-reduced-motion: reduce)');
  const view = createView(camera, { steady: () => steady.matches });
  let showStats = false;
  controls = createControls(renderer.domElement, {
    onPlay: () => {
      sounds.start();
      ui.play();
    },
    onPause: () => {
      sounds.stop();
      session.keep();
      showMenu();
      ui.pause();
    },
    onKey: (code) => {
      if (code !== 'KeyF') return;
      showStats = !showStats;
      if (!showStats) ui.stats(null);
    },
  });
  const look = ({ yaw, pitch }) => Object.assign(controls.look, { yaw, pitch });
  const attention = createAttention(controls.look, { steady: () => steady.matches });

  let burning = '';
  /** Fires that have been lit since are heard as well. */
  function listen({ fires, lamp }) {
    if (burning === (burning = `${fires} ${lamp}`)) return;
    sounds.places = soundPlaces(world, [...wayFires(places, fires), ...(lamp === 'lit' ? [{ ...places.lamp, size: 1 }] : [])]);
  }
  const tell = createTell({ sounds, hud, onSave: () => session.keep(), onWake: look, onKick: view.kick });
  weather = createWeather({ seed: Date.now() % 1e6 });
  const begin = () => {
    hud.hush();
    weather.begin();
  };
  session = createSession({ world, places, saves, player, onLook: look, onBegin: begin });
  const folk = buildFolk(world, places, session);
  const things = buildThings(world, places, session);
  const hand = buildHand(camera, session);
  scene.add(folk.object, things.object, camera);
  goTo = (id) => {
    session.goTo(session.places.find((p) => p.id === id));
    hud.hush();
  };
  function showMenu() {
    ui.places(session.places);
    ui.other(session.other);
    ui.weather(weather.chosen);
    ui.task(session.adventure.signs.task);
  }
  const showTitle = () => ui.ready({ touch: controls.touch, saved: Boolean(saves.last) });
  // Whoever closes the page finds the game where they left it.
  addEventListener('pagehide', () => session.keep());
  document.addEventListener('visibilitychange', () => document.hidden && session.keep());

  ui.progress(0.95, 'Opening your eyes');
  await breathe();
  showMenu();
  view.place(0, player);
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
    const { adventure } = session;
    if (controls.playing) {
      const events = session.step(dt, controls.input);
      tell(events, player, adventure);
      things.happened(events, player);
      controls.spent();
      attention.step(dt, player, adventure.signs.talk);
      weather.step(dt, staysClear(adventure));
      if (events.some((e) => e.what === 'slept')) weather.rest(staysClear(adventure));
      listen(adventure.things);
      feet.follow(player);
      folkFeet.follow(adventure.folk.all, player);
      sounds.around = soundsAround(world, player, { falling: falling(weather.rain), time: adventure.things.time });
      sounds.update({ x: player.x, y: player.y, z: player.z, yaw: player.yaw, shelter: enclosure(world, player) });
      hud.update(dt, { yaw: player.yaw, ...adventure.signs });
    }
    const played = controls.playing ? dt : 0; // nothing of the adventure moves while the menu is open
    daylight.show(adventure.things.time);
    view.place(played, player, { others: adventure.folk.all, dark: adventure.signs.dark });
    daylight.weather(dt, weather, camera.position.y);
    for (const part of parts) part.update(dt, airUniforms.uTime.value, camera, renderer);
    folk.update(played, camera, player);
    things.update(played, camera, player);
    hand.update(played, player);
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
  showTitle();
  found = () => {
    if (session.found()) showTitle();
    else hud.say('Your saved game has arrived. The pause menu leads to it.');
  };
  window.game = { player, controls, world, renderer, scene, camera, quality, session, hud, weather, sounds }; // for the browser tests
}

start().catch((error) => {
  console.error(error);
  const old = !document.createElement('canvas').getContext('webgl2');
  ui.fail(old ? 'This browser cannot draw 3D graphics. Please try a current version of Chrome, Edge, Firefox or Safari on a computer.' : 'Something went wrong while building the world. Reloading the page may help.');
});
