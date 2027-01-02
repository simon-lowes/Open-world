// What water looks like. Shared by the surface (river, streams, lake) and the falls.

import { WINDOW_GLSL } from '../castles/windows.js';
import { lin, PALETTE } from '../config.js';
import { SKY_GLSL } from '../sky/dome.js';
import { REACH } from './mirror.js';
import { PACE } from './surface.js';

const vec3 = (rgb) => `vec3( ${rgb.map((v) => v.toFixed(4)).join(', ')} )`;
const color = (hex) => vec3(lin(hex));

const LIGHT = /* glsl */ `
${SKY_GLSL}
// The same sunlight and sky light that solid ground gets.
uniform vec3 uSunlight;
uniform vec3 uSkylight;

uint scramble( uvec2 v ) {
  uint h = v.x * 374761393u ^ v.y * 668265263u;
  h = ( h ^ ( h >> 13 ) ) * 1274126177u;
  return h ^ ( h >> 16 );
}
// A fixed random number from 0 to 1 for every whole-numbered place.
float hash( vec2 cell ) {
  return float( scramble( uvec2( ivec2( cell ) ) ) >> 8 ) / 16777216.0;
}
`;

export const surfaceVertex = /* glsl */ `
attribute vec4 flow;
attribute vec4 water;
attribute float layer;
varying vec3 vPos;
varying vec4 vFlow;
varying vec4 vWater;
void main() {
  vPos = position;
  vFlow = flow;
  vWater = water;
  gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 );
  // Far away, depth is too coarse to tell water from its bed. Give the water the depth of a point 0.3% nearer.
  gl_Position.z += projectionMatrix[ 3 ][ 2 ] * ( 0.003 + 0.0003 * layer );
}
`;

export const surfaceFragment = /* glsl */ `
${LIGHT}
uniform sampler2D uMirror;
uniform vec2 uMirrorCentre;
uniform sampler2D uMirrorNorth;
uniform vec2 uMirrorNorthCentre;
uniform sampler2D uCastle;
uniform mat4 uCastleView;
uniform vec2 uCastleAt;
uniform vec3 uShaded;
uniform vec3 uWhiteSun;
uniform vec3 uSpark;
uniform vec3 uSparkPath;
varying vec3 vPos;
varying vec4 vFlow;
varying vec4 vWater;

const vec3 DEEP = ${color(PALETTE.waterDeep)};
const vec3 SHALLOW = ${color(PALETTE.waterShallow)};
const vec3 FOAM = ${color(PALETTE.foam)};
const vec3 BED = ${color(PALETTE.sand)} * 0.6;

// Finds p in a grid of equal triangles: the numbers of the three corners, and how near p is to each.
struct Triangle { vec2 a; vec2 b; vec2 c; vec3 near; };
Triangle triangleAt( vec2 p ) {
  vec2 q = p + ( p.x + p.y ) * 0.366025;
  vec2 cell = floor( q );
  vec2 f = q - cell;
  float upper = step( f.x, f.y );
  float hi = max( f.x, f.y );
  float lo = min( f.x, f.y );
  return Triangle( cell, cell + vec2( 1.0 - upper, upper ), cell + 1.0, vec3( 1.0 - hi, hi - lo, lo ) );
}

// Pushes the grid about, corner by corner, so that no two triangles look alike. Straight edges stay straight.
vec2 nudge( vec2 cell ) {
  return vec2( hash( cell + 100.0 ), hash( cell + 300.0 ) ) - 0.5;
}
vec2 uneven( vec2 p ) {
  Triangle t = triangleAt( p );
  return p + 0.5 * ( nudge( t.a ) * t.near.x + nudge( t.b ) * t.near.y + nudge( t.c ) * t.near.z );
}

// Height of one corner in the sheet of ripples. It bobs in its own rhythm.
float bob( vec2 cell ) {
  float h = hash( cell );
  return sin( uTime * ( 0.8 + 0.8 * h ) + h * 40.0 );
}

// Ripples are a sheet of flat triangles. Finds the one at p: its slope, and a random number of its own.
vec3 facet( vec2 p ) {
  Triangle t = triangleAt( p );
  vec2 side = t.b - t.a;
  float a = bob( t.a );
  float b = bob( t.b );
  float c = bob( t.c );
  vec2 d = ( b - a ) * side + ( c - b ) * side.yx;
  return vec3( d + ( d.x + d.y ) * 0.366025, hash( t.a * 2.0 + vec2( side.x, 7.0 ) ) );
}

// Rings that spread where drops fall into the water: how much of one there is at a spot. Every square has one ring after another.
float rings( vec2 spot, float pixel ) {
  float sum = 0.0;
  for ( float layer = 0.0; layer < 2.0; layer ++ ) {
    vec2 p = spot / ( 0.62 + 0.21 * layer ) + 31.7 * layer;
    vec2 cell = floor( p );
    float when = uTime * 1.35 + 9.0 * hash( cell + 500.0 * layer );
    float age = fract( when );
    vec2 middle = 0.36 + 0.28 * vec2( hash( cell + floor( when ) ), hash( cell - floor( when ) + 700.0 ) );
    float off = abs( distance( p - cell, middle ) - 0.36 * age );
    sum += smoothstep( 0.035 + pixel, 0.0, off ) * ( 1.0 - age ) * smoothstep( 0.0, 0.1, age ) * 0.035 / ( 0.035 + pixel );
  }
  return sum;
}

// Sunlit colour and height of the land, from the south lake or north tarn mirror map made in mirror.js.
vec4 landAt( vec2 spot, bool north ) {
  vec2 d = spot - ( north ? uMirrorNorthCentre : uMirrorCentre );
  vec2 uv = 0.5 + 0.5 * d / ( abs( d ) + ${REACH.toFixed(1)} );
  return north ? textureLod( uMirrorNorth, uv, 0.0 ) : textureLod( uMirror, uv, 0.0 );
}

// How clearly you see from p along r over a distance t.
vec3 clearness( vec3 p, vec3 r, float t ) {
  return exp( - uAirHaze * airAlong( p.y - uAirShape.x, r.y * t, t, uAirShape.y ) );
}

// What a ray leaving the water at p in direction r meets: hills and woods, the castle, or the sky.
// "soft" is how much the ripples blur it. "spread" is how far apart the rays of two pixels are after one metre.
vec3 mirrored( vec3 p, vec3 r, float soft, float spread ) {
  bool north = p.z < -1500.0;
  int steps = uEffects < 0.5 ? 22 : 40;
  float t = 4.0;
  float clearAt = 0.0; // the ray is known to be above the land up to here
  float hitAt = t; // and here it comes closest to it, or is inside
  float open = 1.0; // by how much it clears the land there, as a slope
  vec4 hill = vec4( 0.0 );
  for ( int i = 0; i < 40; i ++ ) {
    if ( i >= steps ) break;
    vec4 land = landAt( p.xz + r.xz * t, north );
    float above = p.y + r.y * t - land.a + 0.8;
    if ( above < open * t ) {
      open = above / t;
      hitAt = t;
      hill = land;
    }
    if ( above < 0.0 || p.y + r.y * t > 2300.0 ) break;
    clearAt = t;
    t += max( 3.0 + t * ( uEffects < 0.5 ? 0.24 : 0.14 ), above * 0.7 );
  }
  if ( open < 0.0 ) {
    // Walk back to where it went in.
    for ( int i = 0; i < 5; i ++ ) {
      t = 0.5 * ( clearAt + hitAt );
      vec4 land = landAt( p.xz + r.xz * t, north );
      if ( p.y + r.y * t < land.a - 0.8 ) {
        hitAt = t;
        hill = land;
      } else {
        clearAt = t;
      }
    }
  }
  vec3 air = airColor( r );
  vec3 q = vec3( p.x + r.x * hitAt, hill.a + 8.0, p.z + r.z * hitAt ); // above the shadows that trees cast on each other
  hill.rgb *= mix( uShaded, vec3( 1.0 ), bakedSun( q ) * cloudSun( q ) );
  // The red glow around the sun turns brown on blue water, so here it is white.
  vec3 sky = skyColor( r ) + uWhiteSun * pow( max( dot( r, uSunDir ), 0.0 ), 80.0 );
  vec3 land = mix( air, hill.rgb, clearness( p, r, hitAt ) );
  vec3 white = air + uMistMore;
  float above = p.y - uAirShape.x;
  if ( uMist.x > 0.0 ) {
    land = mix( white, land, throughMist( above, r.y * hitAt, hitAt, q.xz ) );
    sky = skyInMist( sky, p, r );
  }
  vec3 c = mix( land, sky, smoothstep( 0.0, 0.02 + soft, open ) );

  // The castle has a picture of its own, with 4 pixels to the metre. Look it up where the ray passes the castle's middle.
  if ( distance( p.xz, uCastleAt ) < 950.0 ) {
    t = dot( uCastleAt - p.xz, r.xz ) / dot( r.xz, r.xz );
    if ( t > 0.0 && ( open > 0.0 || t < hitAt ) ) {
      vec4 spot = uCastleView * vec4( p + r * t, 1.0 );
      float blur = soft * t + spread * ( t + distance( p, cameraPosition ) );
      vec4 castle = textureLod( uCastle, 0.5 + 0.5 * spot.xy / spot.w, log2( max( 1.0, 4.0 * blur ) ) );
      vec3 walls = mix( air * castle.a, castle.rgb, clearness( p, r, t ) );
      if ( uMist.x > 0.0 ) walls = mix( white * castle.a, walls, throughMist( above, r.y * t, t, uCastleAt ) );
      c = c * ( 1.0 - castle.a ) + walls;
    }
  }
  return c;
}

void main() {
  vec3 eye = cameraPosition - vPos;
  float dist = length( eye );
  eye /= dist;
  float depth = max( vWater.x, 0.0 );
  float stretch = vWater.y;
  float white = vWater.z;

  // Place in the ripple pattern: along the flow and across it. On the lake, along the wind.
  bool flowing = dot( vFlow.zw, vFlow.zw ) > 0.2;
  vec2 along = flowing ? normalize( vFlow.zw ) : vec2( 0.8, 0.6 );
  vec2 across = vec2( - along.y, along.x );
  vec2 p = flowing ? vFlow.xy : vec2( dot( vPos.xz, along ), dot( vPos.xz, across ) );
  float grain = max( length( dFdx( p ) ), length( dFdy( p ) ) ); // metres of pattern in one pixel
  if ( flowing ) p.x -= uTime * ${PACE.toFixed(1)};
  vec2 loose = uneven( p / 2.1 ) * 2.1;

  // Ripples in three sizes, each fitting exactly into the next. A size fades out before its triangles get too small.
  // Wind ruffles the lake in broad, pale patches, which from afar mirror more of the bright sky.
  float wind = flowing ? 0.0 : smoothstep( 0.44, 0.6, texture2D( uCloudTex, p / vec2( 2400.0, 1000.0 ) + uTime * vec2( 0.001, 0.0 ), 3.0 ).r );
  vec2 slope = vec2( 0.0 );
  float rough = wind * ( 0.02 * smoothstep( 80.0, 500.0, dist ) + 0.12 * smoothstep( 500.0, 1200.0, dist ) );
  float size = 0.7;
  float steep = flowing ? 0.022 + 0.09 * min( white, 1.0 ) : 0.006 + 0.006 * wind;
  for ( int i = 0; i < 3; i ++ ) {
    float seen = 1.0 - smoothstep( 0.1, 0.35, grain / size );
    if ( seen > 0.0 ) slope += facet( loose / size ).xy * steep * seen;
    rough += steep * ( 1.0 - seen );
    size *= 3.0;
    steep *= 0.6;
  }
  slope = slope.x / stretch * along + slope.y * across;
  vec3 n = normalize( vec3( - slope.x, 1.0, - slope.y ) );

  float sun = cloudSun( vPos ) * bakedSun( vPos );
  vec3 light = uSunlight * uSunDir.y * sun + uSkylight;

  // What the surface mirrors, and how strongly: more at a flat angle, less where it runs steep and leans towards you.
  float facing = max( dot( n, eye ), max( 0.7 * eye.y, 0.02 + 0.4 * white ) );
  float mirror = 0.02 + 0.98 * pow( max( 1.0 - facing, 0.0 ), flowing ? 5.0 : 4.0 );
  vec3 r = reflect( - eye, n );
  r.y = abs( r.y ) + 0.01 + rough;
  vec3 seen = mirrored( vPos, normalize( r ), rough * 0.5, length( dFdx( eye ) ) );

  // The path of glitter towards the sun. "need" is the slope a ripple must have to throw the sun at the eye.
  vec3 h = normalize( eye + uSunDir );
  vec2 toSun = normalize( uSunDir.xz );
  vec2 need = vec2( 0.3 * dot( h.xz, toSun ), 0.8 * dot( h.xz, vec2( - toSun.y, toSun.x ) ) ) / h.y;
  float path = exp( - dot( need, need ) / 0.0098 );
  float flash = 0.0;
  if ( path > 0.01 ) {
    float spark = facet( loose / ( 0.03 * exp2( floor( log2( max( grain, 0.0001 ) * 240.0 ) ) ) ) ).z;
    flash = smoothstep( 1.0 - 0.6 * path, 1.01 - 0.6 * path, 0.5 + 0.5 * sin( uTime * ( 1.0 + 2.0 * spark ) + spark * 60.0 ) );
  }

  // Foam: long streaks where the water runs steep, with finer ones running through them.
  float blur = smoothstep( 0.1, 1.5, grain );
  float plunge = clamp( white - 1.0, 0.0, 1.4 );
  float streak = mix( texture2D( uCloudTex, p / vec2( 90.0, 16.0 ) ).g, texture2D( uCloudTex, p / vec2( 34.0, 4.6 ) - uTime * vec2( 0.012, 0.0 ) ).g, 0.42 );
  float swirl = texture2D( uCloudTex, p / 9.5 + vec2( - uTime * 0.035, uTime * 0.018 ) ).g;
  float cut = mix( 0.7, 0.47, clamp( white, 0.0, 1.0 ) );
  float foam = smoothstep( cut - 0.2 * blur, cut + 0.02 + 0.2 * blur, streak ) * smoothstep( 0.0, 0.1, white );
  foam = max( foam, plunge * 0.75 * smoothstep( 0.36, 0.68, swirl ) );
  float thick = max( blur, smoothstep( 0.03, 0.05, streak - max( cut, 0.62 - 0.15 * min( white, 1.0 ) ) ) );

  // And a thin broken line that breathes along the shore.
  float patches = texture2D( uCloudTex, loose / 40.0 + uTime * 0.004 ).g;
  float edge = 0.13 * smoothstep( 0.36, 0.62, patches ) * ( 0.65 + 0.35 * sin( uTime * 0.8 + patches * 30.0 ) );
  float pixel = max( fwidth( depth ), 0.01 );
  float shore = clamp( ( edge - depth ) / pixel + 0.5, 0.0, 1.0 );
  foam = max( foam, shore );
  thick = max( thick, shore );

  // Sunlight gathered by the ripples plays over a shallow bed.
  float murk = 1.0 - exp( - depth * 2.0 );
  float play = 0.0;
  if ( dist < 60.0 && murk < 0.9 ) {
    vec2 below = p - vec2( dot( eye.xz, along ), dot( eye.xz, across ) ) * depth * 0.7;
    float spark = facet( uneven( below / 1.2 ) * 1.6 ).z;
    play = smoothstep( 0.4, 1.0, sin( uTime * ( 0.8 + spark ) + spark * 50.0 ) ) * ( 1.0 - dist / 60.0 );
  }

  vec3 body = mix( SHALLOW * vec3( 1.4, 2.0, 1.9 ), DEEP * vec3( 3.2, 2.0, 1.7 ), smoothstep( 0.1, 4.5, depth ) ) * light * ( 1.0 + 0.3 * wind );
  body = mix( body, SHALLOW * vec3( 1.7, 2.35, 2.2 ) * light, plunge * 0.45 );
  vec3 bed = BED * light * smoothstep( 70.0, 150.0, dist );
  float cover = mix( murk, 1.0, smoothstep( 70.0, 150.0, dist ) );

  // Light added by the water, and how much of the bed it hides.
  vec3 c = seen * mirror + ( 1.0 - mirror ) * ( body * murk + bed * ( 1.0 - murk ) );
  c += ( 1.0 - mirror ) * ( 1.0 - murk ) * play * BED * uSunlight * sun * 0.6;
  float a = mirror + ( 1.0 - mirror ) * cover;
  c /= max( a, 0.001 );
  c += mix( uSpark, uSparkPath, path ) * flash * sun;
  float lit = clamp( dot( n, uSunDir ) / uSunDir.y, 0.6, 1.2 ); // every facet of the foam by itself
  c = mix( c, FOAM * ( uSunlight * uSunDir.y * sun * lit + uSkylight ) * mix( vec3( 0.65, 0.87, 0.95 ), vec3( 1.2 ), thick ), foam );
  a = mix( a, 1.0, max( foam, flash ) );
  if ( uFalling > 0.0 && dist < 45.0 ) {
    float ring = rings( vPos.xz, 1.5 * max( length( dFdx( vPos.xz ) ), length( dFdy( vPos.xz ) ) ) );
    ring *= uFalling * ( 1.0 - smoothstep( 25.0, 45.0, dist ) ) * smoothstep( 0.0, 0.05, depth ) * ( 1.0 - foam );
    c = mix( c, airColor( - eye ) * 1.1, 0.6 * min( 1.0, ring ) );
    a = mix( a, 1.0, 0.6 * min( 1.0, ring ) );
  }

  // Something warm lies on the bed: over it the water lets its light through, in a pool two metres wide.
  float sunk = 0.0;
  for ( int i = 0; i < uLampCount; i ++ ) sunk += uLampColor[ i ].a * uLampColor[ i ].r * lampAt( i, vPos );
  float over = pow( min( 1.0, sunk / 5.0 ), 5.0 ) * ( 1.0 - foam );
  a *= 1.0 - 0.72 * over;
  c += vec3( 0.42, 0.17, 0.03 ) * over;
  c = applyAir( c, vPos );
  gl_FragColor = vec4( c, a * vWater.w );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/** For the picture of the castle in portrait.js. */
export const castleVertex = /* glsl */ `
attribute vec2 pane;
varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vPane;
void main() {
  vPos = position;
  vNormal = normal;
  vColor = color;
  vPane = pane;
  gl_Position = projectionMatrix * viewMatrix * vec4( position, 1.0 );
}
`;

export const castleFragment = /* glsl */ `
${LIGHT}
${WINDOW_GLSL}
varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vColor;
varying vec2 vPane;
void main() {
  float sun = max( dot( vNormal, uSunDir ), 0.0 ) * bakedSun( vPos + vNormal ) * cloudSun( vPos );
  gl_FragColor = vec4( vColor * ( uSunlight * sun + uSkylight ) + windowLight( vPane ), 1.0 );
}
`;

export const fallVertex = /* glsl */ `
uniform float uTime;
attribute vec2 side;
attribute vec4 water;
attribute float mist;
varying vec3 vPos;
varying vec4 vWater;
varying vec2 vSide;
varying float vMist;
void main() {
  vec3 p = position;
  vWater = water;
  vSide = side;
  vMist = mist;
  if ( mist > 0.5 ) {
    // A puff grows and thins as it rises. Small ones are quicker.
    float age = fract( uTime * 1.7 / water.w + water.y );
    p.y += water.w * ( 0.15 + age );
    vec2 reach = side * water.w * ( 0.5 + 0.8 * age );
    p += vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] ) * reach.x;
    p += vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] ) * reach.y;
    vWater.x = ( p.y - position.y ) / water.w; // height above the water
    vWater.z = sin( age * 3.1416 );
  } else {
    // Keep far falls at least a pixel or two wide.
    float least = distance( p, cameraPosition ) * 0.0022 / projectionMatrix[ 1 ][ 1 ];
    p.xz += side * water.x * max( water.w, least );
  }
  vPos = p;
  gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
  gl_Position.z += projectionMatrix[ 3 ][ 2 ] * 0.003;
}
`;

export const fallFragment = /* glsl */ `
${LIGHT}
varying vec3 vPos;
varying vec4 vWater;
varying vec2 vSide;
varying float vMist;

const vec3 FOAM = ${color(PALETTE.foam)};

void main() {
  float sun = cloudSun( vPos ) * bakedSun( vPos + vec3( 0.0, 2.0, 0.0 ) );
  vec3 light = uSunlight * 0.85 * sun + uSkylight * 1.3;
  vec3 c = FOAM * light;
  float away = distance( vPos, cameraPosition );
  float a;
  if ( vMist > 0.5 ) {
    float cloud = texture2D( uCloudTex, vSide * 0.09 + vWater.y * 7.0 + vec2( 0.0, - uTime * 0.01 ) ).g;
    float rim = pow( max( dot( normalize( vPos - cameraPosition ), uSunDir ), 0.0 ), 5.0 ) * sun * ( 1.0 - uRain );
    c += uSunlight * rim * 0.25;
    a = vWater.z * 0.75 * ( 1.0 - smoothstep( 0.2, 1.0, length( vSide ) ) ) * smoothstep( 0.0, 0.12, vWater.x ) * smoothstep( 0.28, 0.6, cloud ) * smoothstep( 0.5, 6.0, away );
  } else {
    // Strands that stretch as they speed up, because the pattern runs in seconds, not metres.
    vec2 q = vec2( vWater.x * vWater.w, vWater.y - uTime );
    float broad = texture2D( uCloudTex, q / vec2( 26.0, 13.0 ) ).g;
    float fine = texture2D( uCloudTex, q / vec2( 8.0, 9.0 ) + 0.4 ).g;
    float crest = smoothstep( 0.52, 0.78, fine ) * sun * ( 1.0 - uRain );
    c *= mix( vec3( 0.62, 0.76, 0.88 ), vec3( 1.0 ), max( smoothstep( 0.44, 0.52, fine ), 0.7 * ( vWater.z - 1.0 ) ) );
    c += FOAM * uSunlight * crest * 0.18;
    float edge = 1.0 - abs( vWater.x ) + 1.6 * ( broad - 0.5 );
    float gaps = mix( 0.12, 0.55, smoothstep( 4.0, 45.0, away ) ); // whoever stands right behind it can look out between the strands
    a = min( 1.0, vWater.z * mix( gaps, 0.95, smoothstep( 0.4, 0.55, fine + 0.5 * ( broad - 0.5 ) ) ) ) * smoothstep( 0.02, 0.3, edge );
  }
  // Something warm lies behind it: the white water turns to honey.
  vec3 glow = lampGlow( vPos );
  c = mix( c, c * vec3( 1.2, 0.74, 0.3 ), min( 0.92, glow.r * 0.3 ) ) + glow * 0.12;
  gl_FragColor = vec4( applyAir( c, vPos ), a );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
