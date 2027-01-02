// The windows of the castles after dark: which of them have light behind them, how bright it is, and what it looks like.

import { hash } from '../world/noise.js';

const ROOM = 9; // metres. Windows as close together as this mostly belong to one room, and are lit together
const LIT = 0.68; // the share of the rooms with a light in them

/**
 * How bright a window at a point of the world is, from 0 to 1: [now, once the great light burns again]. `home` says when people
 * live behind it: 'now', 'later', or not at all. `always` is for a window that never stays dark while they do.
 */
export function lightBehind([x, y, z], home, always = false) {
  const [i, j, k] = [x, y, z].map((v) => Math.floor(v / ROOM));
  const lit = always || hash(i + 577 * j, k) < LIT;
  const bright = home && lit ? 0.7 + 0.3 * hash(Math.round(x * 5) + 577 * Math.round(y * 5), Math.round(z * 5)) : 0;
  return [home === 'now' ? bright : 0, bright];
}

/** For a shader: what `pane`, the two numbers of a corner, adds to its colour. Needs uDark, and declares uHome itself. */
export const WINDOW_GLSL = /* glsl */ `
uniform float uHome; // from 0 to 1: 1 once the great light burns and people live in all the castles
vec3 windowLight( vec2 pane ) {
  float lit = mix( pane.x, pane.y, uHome );
  if ( lit <= 0.0 || uDark <= 0.0 ) return vec3( 0.0 );
  float flicker = 0.96 + 0.04 * sin( uTime * 2.9 + pane.y * 17.0 );
  float spill = pow( lit, 0.76 );
  return ( vec3( 1.55, 0.58, 0.1 ) * lit + vec3( 0.32, 0.11, 0.015 ) * spill ) * uDark * flicker;
}
`;
