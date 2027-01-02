// The light, and the air between you and the mountains.
//
// Every material in the world goes through withAir(), which adds:
//  - haze that grows with distance, thins with height, and glows towards the sun
//  - low mist lying in the valley: a breath of it always, and a white lake when the weather brings it
//  - drifting cloud shadows, which grow together when it rains
//  - baked sunlight for anything far away, swapped for real-time shadows close to the player
//  - the light of up to eight warm things close to the player (src/things/lights.js)
//  - eyes that see hardly any colour where it is dark
//  - the ring of light that rolls over the valley once, at the end of the adventure (src/dawn.js)
//
// How the baked sunlight works: at each time of day the sun stands still, so for every spot in the valley we can
// work out the height below which that spot is in shadow (src/world/bake.js). A point is lit when it is above that
// height. One lookup gives shadows on land, walls and treetops alike.
//
// What the light is like at each time of day stands in src/times.js, and src/daylight.js changes it, also with the weather.

import * as THREE from '../vendor/three/three.module.js';
import { NEAR_SHADOW } from './config.js';
import { START, TIMES } from './times.js';
import { MIST } from './weather.js';

const CLOUD_TEXTURE_SIZE = 256;

/** How many warm things can shine at once. */
export const LAMPS = 8;
const lamps = (make) => Array.from({ length: LAMPS }, make);

/** Tileable soft noise for clouds and their shadows. Red is broad shapes, green is detail. */
function makeCloudTexture() {
  const n = CLOUD_TEXTURE_SIZE;
  const data = new Uint8Array(n * n * 4);
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const layer = (cells) => {
    const g = new Float32Array(cells * cells).map(rand);
    return (u, v) => {
      const x = u * cells;
      const y = v * cells;
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      let fx = x - xi;
      let fy = y - yi;
      fx = fx * fx * (3 - 2 * fx);
      fy = fy * fy * (3 - 2 * fy);
      const at = (a, b) => g[(b % cells) * cells + (a % cells)];
      const top = at(xi, yi) * (1 - fx) + at(xi + 1, yi) * fx;
      const low = at(xi, yi + 1) * (1 - fx) + at(xi + 1, yi + 1) * fx;
      return top * (1 - fy) + low * fy;
    };
  };
  const broad = [4, 8, 16, 32, 64].map(layer);
  const fine = [16, 32, 64, 128].map(layer);
  const sum = (layers, u, v) => {
    let total = 0;
    let weight = 0;
    let amp = 1;
    for (const l of layers) {
      total += l(u, v) * amp;
      weight += amp;
      amp *= 0.5;
    }
    return total / weight;
  };
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = (y * n + x) * 4;
      data[i] = 255 * sum(broad, x / n, y / n);
      data[i + 1] = 255 * sum(fine, x / n, y / n);
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, n, n);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  return tex;
}

/** Until the world is baked, everything is in full sun. */
function blankTexture(data, format, type) {
  const tex = new THREE.DataTexture(data, 1, 1, format, type);
  tex.needsUpdate = true;
  return tex;
}

/** A uniform that starts with a number, or with a list of two or three. */
const uniform = (v) => ({ value: typeof v === 'number' ? v : v.length === 2 ? new THREE.Vector2(...v) : new THREE.Vector3(...v) });

/** Shared by every material. Change `.value` once and the whole world follows. */
export const airUniforms = {
  uTime: { value: 0 },
  // All that changes with the time of day: src/times.js tells what each of them is.
  ...Object.fromEntries(Object.entries(TIMES[START].shown).map(([name, v]) => [name, uniform(v)])),
  uSunDir: uniform(TIMES[START].from),
  uSunPick: { value: new THREE.Vector4(0, 1, 0, 0) }, // 1 for the present one of the four times, 0 for the others
  uCloudTex: { value: makeCloudTexture() },
  // Haze per metre for red, green and blue at valley height. Blue fades first, so distance turns blue.
  uAirHaze: { value: new THREE.Vector3(0.000052, 0.000074, 0.000112) },
  // Valley height, metres over which haze thins, mist per metre, metres over which mist thins.
  uAirShape: { value: new THREE.Vector4(MIST.valley, 1900, 0.0001, 26) },
  // The weather. All of it is nothing while the valley is clear.
  uMist: { value: new THREE.Vector3(0, MIST.thins, MIST.uneven) }, // see src/weather.js: how thick it is now, and the rest of MIST
  uMistMore: uniform(TIMES[START].mist),
  uCover: { value: 0 }, // how far the shadows of the clouds have grown: at 0.6 they cover everything
  uRain: { value: 0 }, // how much of the rain clouds has come
  uFalling: { value: 0 }, // how hard it pours from them
  uEffects: { value: 1 }, // quality tier scale for soft baked penumbras, sun shafts, and water reflections
  uNearShadow: { value: new THREE.Vector2(NEAR_SHADOW.full, NEAR_SHADOW.gone) },
  // Warm things: how many of them shine, where each one is and how many metres it reaches, its colour, and 1 if it lies under water.
  uLampCount: { value: 0 },
  uLamps: { value: lamps(() => new THREE.Vector4(0, -1e4, 0, 1)) },
  uLampColor: { value: lamps(() => new THREE.Vector4()) },
  uHome: { value: 0 }, // 1 once the great light burns, and people live in all the castles again (src/castles/windows.js)
  // The ring of light: x and z of the lamp it comes from, how far it has come, how bright it is. And how dark it is beyond.
  uDawn: { value: new THREE.Vector4(0, 0, 0, 0) },
  uGloom: { value: 0 },
  // Baked sunlight. Box is west edge, north edge, 1 / width, 1 / depth.
  uSunBox: { value: new THREE.Vector4(-1e6, -1e6, 1e-7, 1e-7) },
  uSunHeight: { value: blankTexture(new Float32Array([-1e4]), THREE.RedFormat, THREE.FloatType) },
  uSunGround: { value: blankTexture(new Uint8Array([255, 255]), THREE.RGFormat, THREE.UnsignedByteType) },
};

/** Paste into any ShaderMaterial, together with `...airUniforms` in its uniforms. */
export const AIR_GLSL = /* glsl */ `
uniform float uTime;
uniform vec3 uSunDir;
uniform sampler2D uCloudTex;
uniform vec3 uAirSky;
uniform vec3 uAirSun;
uniform vec3 uAirHaze;
uniform vec4 uAirShape;
uniform vec3 uMist;
uniform vec3 uMistMore;
uniform float uCover;
uniform float uRain;
uniform float uFalling;
uniform float uEffects;
uniform vec2 uNearShadow;
uniform float uCloudShade;
uniform int uLampCount;
uniform vec4 uLamps[ ${LAMPS} ];
uniform vec4 uLampColor[ ${LAMPS} ];
uniform float uDark;
uniform float uPale;
uniform vec4 uDawn;
uniform float uGloom;
uniform vec4 uSunBox;
uniform highp sampler2D uSunHeight;
uniform sampler2D uSunGround;

// Colour of the air itself when looking along rd.
vec3 airColor( vec3 rd ) {
  float m = max( dot( normalize( vec3( rd.x, max( rd.y, 0.0 ) * 0.7, rd.z ) ), uSunDir ), 0.0 );
  return mix( uAirSky, uAirSun, 0.22 * m + 0.6 * pow( m, 6.0 ) );
}

// How much air lies along a ray, when the air thins with height.
float airAlong( float startHeight, float rise, float dist, float scale ) {
  float t = rise / scale;
  float mean = abs( t ) < 0.001 ? 1.0 - 0.5 * t : ( 1.0 - exp( - t ) ) / t;
  return exp( - startHeight / scale ) * mean * dist;
}

// How much light of a warm thing falls on a spot: none any more at six times its reach.
float lampAt( int i, vec3 worldPos ) {
  vec3 way = uLamps[ i ].xyz - worldPos;
  return max( 0.0, 1.0 / ( 1.0 + dot( way, way ) / ( uLamps[ i ].w * uLamps[ i ].w ) ) - 0.027 );
}
vec3 lampGlow( vec3 worldPos ) {
  vec3 sum = vec3( 0.0 );
  for ( int i = 0; i < uLampCount; i ++ ) sum += uLampColor[ i ].rgb * lampAt( i, worldPos );
  return sum;
}

// The ring of light on something this many metres from the lamp. Its front is sharp, and the glow behind it fades. By
// moonlight there is much less for it to add to, so it adds more.
vec3 dawnGlow( vec3 color, float far ) {
  float behind = uDawn.z - far;
  float wide = 90.0 + 0.12 * uDawn.z;
  float glow = uDawn.w * exp( behind > 0.0 ? - behind / wide : 8.0 * behind / wide );
  float crest = uDawn.w * exp( - pow( behind / ( 0.18 * wide ), 2.0 ) );
  vec3 more = vec3( 2.6, 1.5, 0.35 ) + uPale * vec3( 20.0, 9.0, 1.5 );
  return color * ( 1.0 + glow * more ) + glow * vec3( 0.09, 0.05, 0.01 ) + crest * vec3( 0.06, 0.035, 0.01 );
}

// The gloom beyond the ring.
vec3 inGloom( vec3 color, float far ) {
  float ahead = smoothstep( 0.0, 0.04 * max( uDawn.z, 100.0 ), far - uDawn.z );
  return color * mix( vec3( 1.0 ), vec3( 0.3, 0.38, 0.56 ), uGloom * ahead );
}

// What eyes make of a colour in the dark: hardly more than how bright it is, in silver blue. Near a fire they see it as it is.
vec3 inTheDark( vec3 color ) {
  float light = dot( color, vec3( 0.21, 0.72, 0.07 ) );
  return mix( color, light * vec3( 0.7, 1.0, 1.55 ), uPale * ( 1.0 - smoothstep( 0.03, 0.22, light ) ) );
}

// How clearly one sees through the mist of the weather: from a point so far above the valley along a ray that rises by
// "rise" on "dist" metres and ends at "spot". Thicker and thinner banks of it drift past.
float throughMist( float above, float rise, float dist, vec2 spot ) {
  float bank = texture2D( uCloudTex, spot / 1500.0 + uTime * vec2( 0.0012, 0.0007 ) ).r;
  float uneven = 1.0 + uMist.z * ( smoothstep( 0.36, 0.64, bank ) * 2.0 - 1.0 );
  return exp( - uMist.x * uneven * airAlong( above, rise, dist, uMist.y ) );
}
vec3 inMist( vec3 color, vec3 worldPos ) {
  vec3 v = worldPos - cameraPosition;
  float dist = length( v );
  return mix( airColor( v / max( dist, 0.001 ) ) + uMistMore, color, throughMist( cameraPosition.y - uAirShape.x, v.y, dist, worldPos.xz ) );
}
// The same for the sky, seen from a point along rd.
float skyThroughMist( vec3 from, vec3 rd ) {
  return exp( - uMist.x * exp( - ( from.y - uAirShape.x ) / uMist.y ) * uMist.y / max( rd.y, 0.0005 ) );
}
vec3 skyInMist( vec3 color, vec3 from, vec3 rd ) {
  return mix( airColor( rd ) + uMistMore, color, skyThroughMist( from, rd ) );
}

// How much of a fire one sees through mist and rain: more than of other things, because the air around it glows.
float glowThrough( vec3 worldPos ) {
  vec3 v = worldPos - cameraPosition;
  float dist = length( v );
  float seen = exp( - 0.0003 * uRain * dist );
  return uMist.x > 0.0 ? seen * sqrt( throughMist( cameraPosition.y - uAirShape.x, v.y, dist, worldPos.xz ) ) : seen;
}

// 1 in open sunlight, lower under a drifting cloud.
float cloudSun( vec3 worldPos ) {
  vec2 p = worldPos.xz + uSunDir.xz / uSunDir.y * ( 1500.0 - worldPos.y );
  float c = texture2D( uCloudTex, p / 7600.0 + uTime * vec2( 0.0011, -0.0005 ) ).r;
  return 1.0 - uCloudShade * smoothstep( 0.5 - uCover, 0.62 - uCover, c );
}

// Crepuscular sun and moon shafts through valley haze and mist breaks.
vec3 airShafts( vec3 rd, float dist ) {
  if ( uEffects <= 0.3 || uRain >= 0.95 || dist <= 20.0 ) return vec3( 0.0 );
  float look = max( dot( rd, uSunDir ), 0.0 );
  float cone = pow( look, 5.0 ) * ( 1.0 - uRain );
  if ( cone < 0.015 ) return vec3( 0.0 );
  float span = min( dist, 850.0 );
  float mistAmt = clamp( uMist.x / 0.012, 0.0, 1.0 );
  float scale = 170.0 + 200.0 * mistAmt;
  float litMean = 0.0;
  for ( int i = 0; i < 3; i ++ ) {
    float f = 0.25 + 0.265 * float( i );
    vec3 s = cameraPosition + rd * ( span * f );
    vec2 uv = ( s.xz - uSunBox.xy ) * uSunBox.zw;
    float sunHit = 1.0;
    if ( uv.x >= 0.0 && uv.y >= 0.0 && uv.x <= 1.0 && uv.y <= 1.0 ) {
      sunHit = smoothstep( - 1.5, 1.5, s.y - texture2D( uSunHeight, uv ).r );
    }
    float hWeight = exp( - max( 0.0, s.y - uAirShape.x ) / scale );
    litMean += sunHit * cloudSun( s ) * hWeight;
  }
  litMean *= 0.3333;
  return ( uAirSun * 0.65 + uMistMore * 0.3 ) * cone * litMean * ( 0.042 + 0.13 * mistAmt ) * ( 1.0 - exp( - span / 260.0 ) ) * uEffects;
}

// Add haze to a surface colour, in linear light.
vec3 inHaze( vec3 color, vec3 worldPos ) {
  if ( uPale > 0.0 ) color = inTheDark( color );
  float fromLamp = distance( worldPos.xz, uDawn.xy );
  if ( uGloom > 0.0 ) color = dawnGlow( color, fromLamp );
  vec3 v = worldPos - cameraPosition;
  float dist = length( v );
  vec3 air = airColor( v / max( dist, 0.001 ) );
  vec3 clear = exp( - uAirHaze * airAlong( cameraPosition.y - uAirShape.x, v.y, dist, uAirShape.y ) );
  float mist = exp( - uAirShape.z * airAlong( cameraPosition.y - uAirShape.x, v.y, dist, uAirShape.w ) );
  color = mix( air, color * clear + air * ( 1.0 - clear ), clamp( mist, 0.0, 1.0 ) );
  return uGloom > 0.0 ? inGloom( color, fromLamp ) : color;
}

// Haze, mist of the weather, and subtle directional sun/moon light shafts.
vec3 applyAir( vec3 color, vec3 worldPos ) {
  color = inHaze( color, worldPos );
  if ( uMist.x > 0.0 ) color = inMist( color, worldPos );
  if ( uGloom <= 0.0 ) {
    vec3 v = worldPos - cameraPosition;
    float dist = length( v );
    color += airShafts( v / max( dist, 0.001 ), dist );
  }
  return color;
}

// Baked sun for anything standing in the valley: 1 lit, 0 in the shadow of a hill, wall or tree.
float bakedSun( vec3 worldPos ) {
  vec2 uv = ( worldPos.xz - uSunBox.xy ) * uSunBox.zw;
  if ( uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 ) return 1.0;
  float c = smoothstep( - 1.2, 1.2, worldPos.y - texture2D( uSunHeight, uv ).r );
  if ( uEffects < 0.5 ) return c;
  vec2 d = uSunBox.zw * 1.75;
  vec2 r1 = vec2( d.x * 0.866, d.y * 0.5 );
  vec2 r2 = vec2( - d.x * 0.5, d.y * 0.866 );
  float s = smoothstep( - 1.2, 1.2, worldPos.y - texture2D( uSunHeight, clamp( uv + r1, 0.0, 1.0 ) ).r );
  s += smoothstep( - 1.2, 1.2, worldPos.y - texture2D( uSunHeight, clamp( uv - r1, 0.0, 1.0 ) ).r );
  s += smoothstep( - 1.2, 1.2, worldPos.y - texture2D( uSunHeight, clamp( uv + r2, 0.0, 1.0 ) ).r );
  s += smoothstep( - 1.2, 1.2, worldPos.y - texture2D( uSunHeight, clamp( uv - r2, 0.0, 1.0 ) ).r );
  return c * 0.36 + s * 0.16;
}

// How much the real-time shadow counts at this distance from the eye.
float nearShadowWeight( vec3 worldPos ) {
  return 1.0 - smoothstep( uNearShadow.x, uNearShadow.y, distance( worldPos, cameraPosition ) );
}
`;

let installed = false;

/** Teach three.js's built-in materials about the air. Runs once, before any material compiles. */
function install() {
  if (installed) return;
  installed = true;
  const chunk = THREE.ShaderChunk;

  chunk.fog_pars_vertex = /* glsl */ `
#ifdef USE_FOG
  varying vec3 vAirPos;
  #ifdef LAND
    attribute vec4 aSun; // baked sun per triangle at each time of day, for the mountains outside the baked box
    uniform vec4 uSunPick;
    varying float vSun;
  #endif
#endif
`;
  chunk.fog_vertex = /* glsl */ `
#ifdef USE_FOG
  vec4 airPos = vec4( transformed, 1.0 );
  #ifdef USE_INSTANCING
    airPos = instanceMatrix * airPos;
  #endif
  vAirPos = ( modelMatrix * airPos ).xyz;
  #ifdef LAND
    vSun = dot( aSun, uSunPick );
  #endif
#endif
`;
  chunk.fog_pars_fragment = /* glsl */ `
#ifdef USE_FOG
  varying vec3 vAirPos;
  #ifdef LAND
    varying float vSun;
  #endif
  ${AIR_GLSL}
  float gSky = 1.0; // how open to the sky this point is
  float gOpen = 1.0; // smooth ground enclosure from the valley bake
  float airSunlight( float nearShadow ) {
    float baked;
    vec2 uv = ( vAirPos.xz - uSunBox.xy ) * uSunBox.zw;
    vec2 inside = smoothstep( vec2( 0.0 ), vec2( 0.02 ), uv ) * smoothstep( vec2( 0.0 ), vec2( 0.02 ), 1.0 - uv );
    float mask = inside.x * inside.y;
    vec2 ground = texture2D( uSunGround, clamp( uv, 0.0, 1.0 ) ).rg;
    gOpen = mix( 1.0, ground.g, mask );
    #ifdef LAND
      float groundSun = ground.r;
      if ( uEffects >= 0.5 ) {
        vec2 d = uSunBox.zw * 1.75;
        vec2 r1 = vec2( d.x * 0.866, d.y * 0.5 );
        vec2 r2 = vec2( - d.x * 0.5, d.y * 0.866 );
        groundSun = groundSun * 0.36 + 0.16 * (
          texture2D( uSunGround, clamp( uv + r1, 0.0, 1.0 ) ).r +
          texture2D( uSunGround, clamp( uv - r1, 0.0, 1.0 ) ).r +
          texture2D( uSunGround, clamp( uv + r2, 0.0, 1.0 ) ).r +
          texture2D( uSunGround, clamp( uv - r2, 0.0, 1.0 ) ).r
        );
      }
      baked = mix( vSun, groundSun, mask );
      gSky = gOpen;
    #else
      baked = bakedSun( vAirPos );
      #ifdef WALLS
        gSky = mix( 1.0, gOpen, 0.45 );
      #endif
    #endif
    return cloudSun( vAirPos ) * mix( baked, nearShadow, nearShadowWeight( vAirPos ) );
  }
#endif
`;
  // Haze belongs in linear light, before tone mapping, so it moves out of fog_fragment.
  chunk.fog_fragment = '';
  chunk.opaque_fragment += /* glsl */ `
#ifdef USE_FOG
  gl_FragColor.rgb = applyAir( gl_FragColor.rgb, vAirPos );
#endif
`;

  const lights = chunk.lights_fragment_begin;
  const start = lights.indexOf('DirectionalLight directionalLight;');
  const end = lights.indexOf('RE_Direct(', start);
  const shadowLine = /directLight\.color \*= (\( directLight\.visible && receiveShadow \) \? getShadow\([^;]+: 1\.0);/;
  const slack = 'directionalLightShadow.shadowBias';
  let sun = lights.slice(start, end);
  if (start < 0 || end < 0 || !shadowLine.test(sun) || !sun.includes(slack)) {
    throw new Error('three.js changed its sunlight shader; update src/air.js');
  }
  // Something thin, such as a leaf, would throw spots of shadow on itself, so whatever is close behind a thing counts as lit.
  // Walls are thick and need no such slack, and neither does the land. With it, sunlight would show along the foot of a wall
  // on its shady side.
  sun = sun.replace(slack, 'SHADOW_SLACK').replace(shadowLine, 'nearShadow = $1;').replace(
    'getDirectionalLightInfo( directionalLight, directLight );',
    'getDirectionalLightInfo( directionalLight, directLight );\n    float nearShadow = 1.0;',
  );
  chunk.lights_fragment_begin = `
#if defined( WALLS ) || defined( LAND )
  #define SHADOW_SLACK 0.0
#else
  #define SHADOW_SLACK ${slack}
#endif
` +
    lights.slice(0, start) +
    sun +
    `#ifdef USE_FOG
      directLight.color *= airSunlight( nearShadow );
    #else
      directLight.color *= nearShadow;
    #endif
    ` +
    lights.slice(end);
  chunk.lights_fragment_end += /* glsl */ `
#ifdef USE_FOG
  float warmth = uLampCount > 0 ? min( 0.4, 0.16 * lampGlow( vAirPos ).r ) : 0.0;
  if ( warmth > 0.0 ) {
    // Close to something warm, daylight itself looks warmer, and whatever faces it gets its light.
    reflectedLight.directDiffuse *= mix( vec3( 1.0 ), vec3( 1.12, 0.8, 0.46 ), warmth );
    reflectedLight.indirectDiffuse *= mix( vec3( 1.0 ), vec3( 1.3, 0.85, 0.45 ), warmth );
    float shelter = 1.0 - smoothstep( 0.66, 0.88, gOpen );
    for ( int i = 0; i < uLampCount; i ++ ) {
      vec3 way = normalize( uLamps[ i ].xyz - vAirPos + 0.0001 );
      float direct = dot( normal, ( viewMatrix * vec4( way, 0.0 ) ).xyz );
      float wrap = max( 0.0, 0.5 * direct + 0.5 );
      float faces = 0.1 * ( 1.0 - 0.8 * uDark ) + 0.9 * max( 0.0, direct ) + shelter * ( 0.14 + 0.1 * uDark ) * wrap * wrap;
      reflectedLight.directDiffuse += uLampColor[ i ].rgb * lampAt( i, vAirPos ) * faces * BRDF_Lambert( diffuseColor.rgb );
    }
  }
  #ifdef LAND
    // Wet earth is darker than dry earth, and wet grass a little. Under a roof it stays dry.
    float wet = uRain * smoothstep( 0.72, 0.86, gSky ) * mix( 0.1, 0.36, smoothstep( -0.01, 0.05, diffuseColor.r - diffuseColor.g ) );
    reflectedLight.directDiffuse *= 1.0 - wet;
    reflectedLight.indirectDiffuse *= 1.0 - wet;
    // The valley throws light back at steep rock, so its shady side is not black. The side nearer to the sun gets more.
    // Far away the haze does this already, and mountains need their dark sides to look like mountains.
    float bounced = 1.0 - smoothstep( 0.45, 0.8, dot( normal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) );
    bounced *= 1.0 - 0.85 * smoothstep( 200.0, 1500.0, distance( vAirPos, cameraPosition ) );
    gSky *= 1.0 + bounced * ( 1.4 + 0.8 * dot( normal, ( viewMatrix * vec4( uSunDir, 0.0 ) ).xyz ) );
  #endif
  #ifdef WALLS
    // The walls of a castle do the same for each other. Those that face away from the sun get more: they look at sunlit ones.
    float among = 1.0 - smoothstep( 40.0, 150.0, distance( vAirPos, cameraPosition ) );
    float upright = 1.0 - smoothstep( 0.3, 0.8, abs( dot( normal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) );
    gSky *= 1.0 + among * upright * ( 0.8 - 0.35 * dot( normal, ( viewMatrix * vec4( uSunDir, 0.0 ) ).xyz ) );
  #endif
  #if defined( LAND ) || defined( WALLS )
    float upFace = dot( normal, ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz );
    gSky *= mix( 0.8, 1.0, smoothstep( - 0.65, 0.05, upFace ) );
  #endif
  reflectedLight.indirectDiffuse *= gSky;
#endif
`;
}
install();

/**
 * Put a built-in material (MeshLambertMaterial for almost everything) into the world's air.
 * If the material needs its own shader change, set its `onBeforeCompile` first and call this last.
 * `land` and `walls` say what it is for: the shady sides of both get light that is thrown back at them.
 */
export function withAir(material, { land = false, walls = false } = {}) {
  material.fog = true;
  if (land) material.defines = { ...material.defines, LAND: '' };
  if (walls) material.defines = { ...material.defines, WALLS: '' };
  const before = material.onBeforeCompile;
  const key = `air ${material.customProgramCacheKey()}`; // keeps materials with different changes apart
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = function (shader, renderer) {
    before.call(this, shader, renderer);
    Object.assign(shader.uniforms, airUniforms);
  };
  return material;
}

/** Point the real-time shadow at the player. Call every frame; it moves in whole texels so edges do not crawl. */
export function aimSunShadow(sun, x, y, z) {
  const cam = sun.shadow.camera;
  const half = NEAR_SHADOW.gone + 6;
  if (cam.right !== half) {
    cam.left = cam.bottom = -half;
    cam.right = cam.top = half;
    cam.near = 1;
    cam.far = 1700;
    cam.updateProjectionMatrix();
  }
  const texel = (2 * half) / sun.shadow.mapSize.x;
  const d = airUniforms.uSunDir.value;
  // Two directions across the sunlight, used to snap the position to the shadow map's grid.
  const len = Math.hypot(d.x, d.z);
  const ax = -d.z / len;
  const az = d.x / len;
  const bx = -d.x * d.y / len;
  const by = len;
  const bz = -d.z * d.y / len;
  const a = Math.round((x * ax + z * az) / texel) * texel;
  const b = Math.round((x * bx + y * by + z * bz) / texel) * texel;
  const c = x * d.x + y * d.y + z * d.z;
  sun.target.position.set(a * ax + b * bx + c * d.x, b * by + c * d.y, a * az + b * bz + c * d.z);
  sun.position.copy(sun.target.position).addScaledVector(d, 1500);
  sun.target.updateMatrixWorld();
  sun.updateMatrixWorld();
}
