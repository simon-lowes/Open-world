// Builds what there is to find between the castles, with the same tools as the castles themselves.

import { build } from '../castles/build.js';
import * as bridge from './bridge.js';
import * as ruins from './ruins.js';

const PLANS = { bridge, ruins };

/** Builds whatever people have put up. `sites` are entries of FINDS in src/layout.js; the waterfall needs no builders. */
export const buildFinds = (sites) => sites.filter((site) => PLANS[site.id]).map((site) => build(site, PLANS[site.id]));
