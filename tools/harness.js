// Shows one part of the game on its own, for building and for screenshots.
//   harness.html?demo=castles&cam=60,20,80&look=0,10,0&fov=55&frames=3&ground=0&world=real&day=evening&weather=mist
// `light=4,1.8` tries another strength for the sun and the sky. `above=1` counts the heights in cam and look from the ground.
// The demo file is tools/demos/<demo>.js and exports `demo(bench)`, which may return { update(dt, time), setTime(time),
// setRain(falling) }. Only demo=all has drops in the rain, the others just its light.

import * as THREE from '../vendor/three/three.module.js';
import { aimSunShadow, airUniforms, AIR_GLSL, withAir } from '../src/air.js';
import { CAMERA } from '../src/config.js';
import { createDaylight } from '../src/daylight.js';
import { START, TIMES } from '../src/times.js';
import { falling, WEATHERS } from '../src/weather.js';
import { fakeWorld } from './fakeworld.js';

const q = new URLSearchParams(location.search);
const nums = (name, fallback) => (q.get(name) ?? fallback).split(',').map(Number);

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = Number(q.get('exposure') ?? 0.8);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.append(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(Number(q.get('fov') ?? CAMERA.fov), innerWidth / innerHeight, CAMERA.near, CAMERA.far);
camera.position.set(...nums('cam', '40,20,60'));
camera.lookAt(...nums('look', '0,8,0'));
if (q.get('time')) airUniforms.uTime.value = Number(q.get('time'));

let world;
if (q.get('world') === 'real') {
  const { createWorld } = await import('../src/world/index.js');
  const began = performance.now();
  let stage = '';
  let since = began;
  world = await createWorld((done, text) => {
    if (q.get('timing') && stage) console.log(`${stage}: ${Math.round(performance.now() - since)} ms`);
    [stage, since] = [text, performance.now()];
  });
  if (q.get('timing')) console.log(`${stage}: ${Math.round(performance.now() - since)} ms; the world took ${Math.round(performance.now() - began)} ms`);
} else {
  world = fakeWorld();
}
const daylight = createDaylight({ scene, sunlight: world.sunlight, renderer });
daylight.show(q.get('day'));
const { sun, sky } = daylight;
if (q.get('light')) [sun.intensity, sky.intensity] = nums('light');
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0001;
sun.shadow.normalBias = 0.05;
sun.shadow.radius = 1.5;

if (q.get('above')) {
  const up = (name) => nums(name, '0,2,0').map((v, i, [x, , z]) => (i === 1 ? v + world.heightAt(x, z) : v));
  camera.position.set(...up('cam'));
  camera.lookAt(...up('look'));
}

const bench = { THREE, scene, camera, renderer, sun, sky, world, query: q, withAir };

if (q.get('sky') !== '0') {
  // A plain backdrop in the colour of the air. The real sky lives in src/sky.js.
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(20000, 24, 12),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: airUniforms,
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
      fragmentShader: `${AIR_GLSL}
        varying vec3 vDir;
        void main() {
          vec3 rd = normalize( vDir );
          vec3 c = mix( airColor( rd ), vec3( 0.12, 0.3, 0.66 ), smoothstep( 0.0, 0.55, rd.y ) );
          gl_FragColor = vec4( c, 1.0 );
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  dome.renderOrder = -10;
  dome.frustumCulled = false;
  dome.onBeforeRender = () => dome.position.copy(camera.position);
  scene.add(dome);
}

if (q.get('ground') !== '0' && world.fake) {
  // The fake world's land, as plain facets.
  const step = 5;
  const n = (world.size * 2) / step;
  const pos = [];
  const col = [];
  const g = {};
  const put = (x, z) => pos.push(x, world.heightAt(x, z), z);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = -world.size + i * step;
      const z = -world.size + j * step;
      for (const [a, b, c] of [[[0, 0], [0, 1], [1, 0]], [[1, 0], [0, 1], [1, 1]]]) {
        for (const p of [a, b, c]) put(x + p[0] * step, z + p[1] * step);
        world.groundAt(x + ((a[0] + b[0] + c[0]) * step) / 3, z + ((a[1] + b[1] + c[1]) * step) / 3, g);
        const k = 0.95 + 0.1 * Math.abs(Math.sin(i * 12.9 + j * 78.2 + a[0]));
        for (let v = 0; v < 3; v++) col.push(g.color[0] * k, g.color[1] * k, g.color[2] * k);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const land = new THREE.Mesh(geo, withAir(new THREE.MeshLambertMaterial({ vertexColors: true })));
  land.castShadow = land.receiveShadow = true;
  scene.add(land);
}

const name = q.get('demo');
const part = name ? await (await import(`./demos/${name}.js`)).demo(bench) : null;
part?.setTime?.(TIMES[Object.hasOwn(TIMES, q.get('day')) ? q.get('day') : START]);
const weather = WEATHERS[Object.hasOwn(WEATHERS, q.get('weather')) ? q.get('weather') : 'clear'];
part?.setRain?.(falling(weather.rain));

const frames = Number(q.get('frames') ?? 2);
let count = 0;
let last = performance.now();
window.__bench = bench;
window.__part = part;
renderer.setAnimationLoop((now) => {
  const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); // the first frame can be stamped before `last`
  last = now;
  if (!q.get('time')) airUniforms.uTime.value += dt;
  daylight.weather(dt, weather, camera.position.y);
  part?.update?.(dt, airUniforms.uTime.value, camera, renderer);
  aimSunShadow(sun, camera.position.x, camera.position.y, camera.position.z);
  renderer.render(scene, camera);
  if (++count === frames) {
    window.__info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
    window.__ready = true;
    if (q.get('live') !== '1') renderer.setAnimationLoop(null);
  }
});
