// Collects what makes up a castle: flat triangles with one colour each, the solid bodies people bump into,
// and the spots where flags fly and fires burn.
//
// Parts are drawn in coordinates of their own: x to the right, y up, z towards whoever stands in front.
// `place` moves and turns them, and everything ends up in world coordinates.

import { lin } from '../config.js';

/**
 * A paint gives a new shade each time: somewhere between two colours, and a little lighter or darker.
 * `boards` is the width of the planks when it is not stone.
 */
export const paint = (from, to = from, spread = 0.05, boards) => ({ from: lin(from), to: lin(to), spread, boards });

const DARK = [[0, 0], [0, 0], [0, 0]];

export class Shape {
  /**
   * `deep` is how far the foundations reach below the ground. `fine` below 1 builds with larger blocks of stone. `home` says when
   * there are people behind the windows (windows.js).
   */
  constructor(site, { paints, seed, deep, fine = 1, home }) {
    const length = Math.hypot(...site.gate);
    this.frame = { x: site.x, y: site.y, z: site.z, sin: site.gate[0] / length, cos: site.gate[1] / length };
    this.ground = site.y;
    this.deep = deep;
    this.fine = fine;
    this.home = home;
    this.seed = seed;
    this.paints = paints;
    this.positions = [];
    this.normals = [];
    this.colors = [];
    this.panes = []; // two numbers for each corner: how much light shines through it after dark (windows.js)
    this.colliders = [];
    this.flags = [];
    this.fires = [];
  }

  /** The next number between 0 and 1. The same seed always builds the same castle. */
  random() {
    this.seed = (this.seed * 48271) % 2147483647;
    return (this.seed - 1) / 2147483646;
  }

  /** Draw a part somewhere else, with its front turned by `turn` degrees from +z towards +x. */
  place([x, y, z], turn, draw) {
    const before = this.frame;
    const [wx, wy, wz] = this.toWorld([x, y, z]);
    const sin = Math.sin((turn * Math.PI) / 180);
    const cos = Math.cos((turn * Math.PI) / 180);
    this.frame = {
      x: wx,
      y: wy,
      z: wz,
      sin: before.sin * cos + before.cos * sin,
      cos: before.cos * cos - before.sin * sin,
    };
    draw();
    this.frame = before;
  }

  /**
   * Draw something that stands on a floor at height y of the current part instead of on the ground. Its walls darken towards
   * that floor, and what is solid about it ends `deep` metres below it, so that people can walk underneath.
   */
  upon(y, deep, draw) {
    const before = [this.ground, this.deep];
    [this.ground, this.deep] = [this.toWorld([0, y, 0])[1], deep];
    draw();
    [this.ground, this.deep] = before;
  }

  toWorld([x, y, z]) {
    const f = this.frame;
    return [f.x + x * f.cos + z * f.sin, f.y + y, f.z - x * f.sin + z * f.cos];
  }

  /** How high above the ground something is that lies at height y in the current part. */
  above(y) {
    return this.frame.y + y - this.ground;
  }

  /** One shade of a paint for something at height y. Walls darken towards the ground, where little light falls. */
  shade(paint, y, light = 1) {
    const mix = this.random();
    const k = light * (1 + (this.random() * 2 - 1) * paint.spread) * (1 - 0.36 * Math.exp(-Math.max(0, this.above(y)) / 4.5));
    const { from, to } = paint;
    return [(from[0] + (to[0] - from[0]) * mix) * k, (from[1] + (to[1] - from[1]) * mix) * k, (from[2] + (to[2] - from[2]) * mix) * k];
  }

  /**
   * A triangle, corners counter-clockwise as seen from outside. Those without any area are left out. `lit` is for windows: how
   * much light shines through each corner.
   */
  tri(a, b, c, color, lit = DARK) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const size = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (size < 1e-3) return;
    const { x, y, z, sin, cos } = this.frame;
    const wx = (nx * cos + nz * sin) / size, wy = ny / size, wz = (nz * cos - nx * sin) / size;
    for (const p of [a, b, c]) {
      this.positions.push(x + p[0] * cos + p[2] * sin, y + p[1], z - p[0] * sin + p[2] * cos);
      this.normals.push(wx, wy, wz);
      this.colors.push(color[0], color[1], color[2]);
    }
    for (const [now, later] of lit) this.panes.push(255 * now, 255 * later);
  }

  quad(a, b, c, d, color, lit = DARK) {
    this.tri(a, b, c, color, lit === DARK ? DARK : [lit[0], lit[1], lit[2]]);
    this.tri(a, c, d, color, lit === DARK ? DARK : [lit[0], lit[2], lit[3]]);
  }

  /** A box to bump into, from the foundations up to y1. `surface` names what it is made of when feet should sound different on it. */
  solidBox(x, z, width, depth, y1, surface) {
    const at = this.toWorld([x, y1, z]);
    const { cos, sin } = this.frame;
    this.colliders.push({ kind: 'box', x: at[0], z: at[2], hx: width / 2, hz: depth / 2, cos, sin: -sin, y0: this.ground - this.deep, y1: at[1], ...(surface ? { surface } : {}) });
  }

  /** A round tower to bump into. */
  solidRound(x, z, r, y1) {
    const at = this.toWorld([x, y1, z]);
    this.colliders.push({ kind: 'cyl', x: at[0], z: at[2], r, y0: this.ground - this.deep, y1: at[1] });
  }

  /** A flag whose upper corner is tied to a pole at this point. */
  flag(at, length, width, color) {
    const [x, y, z] = this.toWorld(at);
    this.flags.push({ x, y, z, length, width, color });
  }

  /**
   * A flame about `size` metres high that burns at this point. If there is a wall behind it, its light seems to come from `out`
   * metres in front of it, so that it falls on that wall and does not only graze it.
   */
  fire(at, size, out = 0) {
    const [x, y, z] = this.toWorld(at);
    this.fires.push({ x, y, z, size, out: [out * this.frame.sin, out * this.frame.cos] });
  }
}
