// Builds what there is to find between the castles, with the same tools as the castles themselves.

import { build } from '../castles/build.js';
import * as bridge from './bridge.js';
import * as ruins from './ruins.js';

const PLANS = { bridge, ruins };

/** `site` is an entry of FINDS in src/layout.js. */
export const buildFind = (site) => build(site, PLANS[site.id]);
