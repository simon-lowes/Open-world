// Builds what there is to find between the castles, with the same tools as the castles themselves.

import { build } from '../castles/build.js';
import * as arch from './arch.js';
import * as bridge from './bridge.js';
import * as camp from './camp.js';
import * as ring from './ring.js';
import * as ruins from './ruins.js';
import * as wayside from './wayside.js';

const PLANS = { arch, bridge, camp, ring, ruins };

/** Builds whatever people have put up. `sites` are entries of FINDS in src/layout.js; the waterfall needs no builders. */
export const buildFinds = (sites) => sites.filter((site) => PLANS[site.id]).map((site) => build(site, PLANS[site.id]));

/** Builds the small things along the ways, all in one. `heightAt(x, z)` tells how high the ground is. */
export const buildWayside = (heightAt) => build(wayside.SITE, { style: wayside.style, draw: (shape) => wayside.draw(shape, heightAt) });
