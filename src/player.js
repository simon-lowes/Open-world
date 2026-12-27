// Walking: turns keys and a direction into movement over the land, up steps, along walls and through shallow water.
// Nothing here needs a browser, so the tests can walk the valley in Node. The player walks like this, and so does everybody
// else on two feet: a body has its own width and height, and its own idea of how deep it wades.
//
// A frame is cut into steps of at most 1/120 s, so the game feels the same on a slow and a fast screen. In each step
//  1. the velocity eases towards what the keys ask for, or the player falls,
//  2. the body moves sideways, is pushed out of walls, and turns along land too steep to climb, deep water and the
//     edge of the map,
//  3. the feet are set down on whatever is under them,
//  4. the head follows on a soft spring.

import { CAMERA, MOVE } from './config.js';

const LONGEST_STEP = 1 / 120;
const STEP_UP = 0.45; // highest step taken without jumping, up or down
const REACH = 0.5; // the land is felt this far around the feet, so slopes are measured over a metre
const SKIN = 0.001; // overlap with a wall that is too small to matter
const DEEP = 0.2; // overlap that a single step sideways cannot cause

// How fast the velocity eases towards the wish, per second.
const START = 9;
const STOP = 11;
const IN_AIR = 2.2;

const LATE_JUMP = 0.1; // seconds after leaving the ground in which a jump still works
const TOP_FALL_SPEED = 50;
const GRIP = 0.6; // friction while sliding down steep land
const SLIDE_DRAG = 0.8;
const HELD = 0.3; // seconds after which someone held up on steep land has found a footing, and can jump
const ABOVE_WATER = 0.6; // from any higher, such as a bridge, the player may walk off into deep water
const LONGEST_SWIM = 4; // seconds until someone in deep water is simply put on the shore
const CLIMB_OUT = 4; // metres per second that a swimmer rises in front of a steep bank
const WAY_ON = 5; // metres of open ground that make a place a shore, and not just a ledge

const HEAD_SPRING = 18;
const HEAD_LOW = -0.45;
const HEAD_HIGH = 0.3;

// Eight directions around the player.
const AROUND_X = Array.from({ length: 8 }, (_, i) => Math.cos((i * Math.PI) / 4));
const AROUND_Z = Array.from({ length: 8 }, (_, i) => Math.sin((i * Math.PI) / 4));

// Results of the helpers below, kept here so that walking creates no garbage.
const away = { x: 0, z: 0 }; // from gapTo: direction out of the collider
const wall = { x: 0, z: 0 }; // from landWall: direction into the wall
const slope = { x: 0, z: 0 }; // from tooSteep: rise over run towards +x and +z

/** A player standing at (x, z), or at the nearest place where it is possible to stand. */
export function createPlayer(world, place) {
  const player = createBody(world, { ...place, swims: true });
  player.clearance = spaceAround(player, world);
  return player;
}

/**
 * Anybody who walks: `radius` wide on each side and `height` tall. They go into water down to `wade`. Who `swims` is carried
 * ashore from any deeper. The others sink.
 */
export function createBody(world, { x, z, yaw = 0, pitch = 0, radius = MOVE.radius, height = MOVE.height, wade = MOVE.wade, swims = false }) {
  const body = {
    radius, height, wade, swims,
    x, y: 0, z, // the feet
    vx: 0, vy: 0, vz: 0,
    yaw, pitch,
    eye: CAMERA.eye, // height of the eyes above the feet
    grounded: true,
    wading: false,
    sunk: false, // lies in deeper water than it wades in
    speed: 0, // over the ground, in metres per second
    clearance: 0, // free space between the body and the nearest wall; only known for the player
    bob: 1, // how much the head moves with each footstep; 0 for people who prefer no such motion

    airTime: 0, // seconds since the feet last stood on something
    sliding: false, // down land too steep to stand on
    heldTime: 0, // seconds that a tree or a wall has kept the player from sliding
    slopeX: 0, slopeZ: 0, // rise over run of the land underfoot
    swimTime: 0, // seconds spent in water too deep to stand in
    shoreX: x, shoreZ: z, // where deep water carries the player
    bankY: 0, // height of the land just ahead of a swimmer
    stride: 0, // footsteps taken, for the bob of the head
    sag: 0, sagSpeed: 0, // the head's spring
  };
  findPlace(world, body, canStand, Infinity);
  body.x = body.shoreX;
  body.z = body.shoreZ;
  body.y = world.heightAt(body.x, body.z);
  return body;
}

/** Move the player by `dt` seconds. `input` is { forward: -1..1, right: -1..1, sprint, walk, jump }. */
export function stepPlayer(player, input, dt, world) {
  if (!(dt > 0)) return;
  stepBody(player, input, dt, world);
  player.clearance = spaceAround(player, world);
}

/** Move anybody by `dt` seconds. Their `input` may also hold a `pace` of their own, in metres per second. */
export function stepBody(body, input, dt, world) {
  const time = Math.min(dt, 0.1);
  if (!(time > 0)) return;
  const steps = Math.ceil(time / LONGEST_STEP - 0.01);
  for (let i = 0; i < steps; i++) step(body, input, time / steps, world);
}

/**
 * Could this body walk straight from one spot to another? Looks about every 0.4 m for walls, for steps and slopes that are
 * too steep, for water, and for a drop of more than `drop` metres. Returns the height of the feet at the end, or NaN when
 * something is in the way.
 */
export function walkStraight(world, body, from, to, drop = 1.5) {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const far = Math.sqrt(dx * dx + dz * dz);
  const strides = Math.ceil(far / 0.4);
  const steepest = (2 * MOVE.maxClimb * far) / strides; // over two strides, so that a short bump does not count
  let y = from.y;
  let before = Infinity;
  for (let i = 1; i <= strides; i++) {
    const x = from.x + (dx * i) / strides;
    const z = from.z + (dz * i) / strides;
    const land = world.heightAt(x, z);
    if (!world.inside(x, z) || land > y + STEP_UP || land > before + steepest) return NaN;
    const near = world.collidersNear(x, z);
    if (tooDeep(body, world, near, x, z, y)) return NaN;
    const floor = floorAt(body, near, x, z, land, y + STEP_UP);
    for (let k = 0; k < near.length; k++) {
      if (stands(near[k], y, floor + body.height) && gapTo(near[k], x, z) < body.radius - 0.02) return NaN;
    }
    if (y - floor > drop) return NaN;
    before = y;
    y = floor;
  }
  return y;
}

function step(p, input, dt, world) {
  const near = world.collidersNear(p.x, p.z);
  const oldX = p.vx;
  const oldZ = p.vz;
  steer(p, input, dt, world);

  p.airTime += dt;
  if (input.jump && p.airTime < LATE_JUMP) {
    p.vy = MOVE.jump;
    p.grounded = false;
    p.airTime = LATE_JUMP;
  }

  // Where the feet and the head go if nothing under them changes that.
  let free = p.vy;
  if (!p.grounded) free = Math.max(p.vy - MOVE.gravity * dt, -TOP_FALL_SPEED);
  let freeY = p.y + ((p.vy + free) / 2) * dt;
  const highest = free > 0 && !p.grounded ? ceilingOver(p, near) - p.height : Infinity;
  if (freeY > highest) {
    freeY = highest;
    free = 0;
  }
  p.vy = free;
  let y = p.grounded ? p.y : freeY;

  const feet = Math.max(p.y, y);
  moveAcross(p, world, near, feet, ((oldX + p.vx) / 2) * dt, ((oldZ + p.vz) / 2) * dt);
  p.speed = Math.sqrt(p.vx * p.vx + p.vz * p.vz);

  y = setDown(p, world, near, feet, y, dt);
  moveHead(p, y - freeY, p.vy - free, dt);
  p.y = y;
  const depth = world.waterAt(p.x, p.z) - y;
  p.wading = depth > 0.1;
  p.sunk = !p.swims && depth > p.wade + 0.02;
}

/** Ease the velocity towards what the keys ask for. */
function steer(p, input, dt, world) {
  if (p.swimTime > 0) {
    swim(p, dt, world);
    return;
  }
  const sin = Math.sin(p.yaw);
  const cos = Math.cos(p.yaw);
  let wishX = input.right * cos - input.forward * sin;
  let wishZ = -input.right * sin - input.forward * cos;
  const asked = Math.sqrt(wishX * wishX + wishZ * wishZ);
  if (asked > 1) {
    wishX /= asked;
    wishZ /= asked;
  }
  const steepness = Math.sqrt(p.slopeX * p.slopeX + p.slopeZ * p.slopeZ);
  const uphill = steepness > 0 ? (wishX * p.slopeX + wishZ * p.slopeZ) / (steepness * steepness) : 0;
  let pace = input.pace ?? (input.walk ? MOVE.walk : input.sprint && input.forward > 0 ? MOVE.sprint : MOVE.run);

  if (p.sliding && uphill > 0) {
    // Nobody runs up a cliff.
    wishX -= p.slopeX * uphill;
    wishZ -= p.slopeZ * uphill;
  }
  if (p.grounded && asked > 0) {
    pace *= 1 - 0.8 * Math.abs(p.sag); // stairs and hard landings
    const land = world.heightAt(p.x, p.z);
    if (p.y <= land + SKIN) {
      const ahead = REACH / Math.min(asked, 1);
      const rise = world.heightAt(p.x + wishX * ahead, p.z + wishZ * ahead) - land;
      const climb = clamp(rise / REACH, -MOVE.maxClimb, MOVE.maxClimb);
      pace *= climb > 0 ? 1 / (1 + 0.75 * climb) : 1 / Math.sqrt(1 + climb * climb);
    }

    const depth = world.waterAt(p.x, p.z) - p.y;
    if (depth > 0) {
      pace *= 1 - 0.5 * Math.min(1, depth / p.wade);
      if (uphill < 0) {
        // The last stretch before deep water gets harder and harder.
        const hold = clamp(((depth + steepness * REACH) / p.wade - 0.4) / 0.5, 0, 1);
        wishX -= p.slopeX * uphill * hold;
        wishZ -= p.slopeZ * uphill * hold;
      }
    }
  }

  if (!p.grounded && asked === 0) return; // keep flying
  const keep = Math.exp(-(p.grounded ? (asked > 0 ? START : STOP) : IN_AIR) * dt);
  p.vx = wishX * pace + (p.vx - wishX * pace) * keep;
  p.vz = wishZ * pace + (p.vz - wishZ * pace) * keep;
  if (asked === 0 && p.vx * p.vx + p.vz * p.vz < 1e-4) p.vx = p.vz = 0;
}

/** Deep water carries the player to the shore, slower towards the end and in front of a steep bank. */
function swim(p, dt, world) {
  p.swimTime += dt;
  if (p.swimTime > LONGEST_SWIM) {
    p.x = p.shoreX;
    p.z = p.shoreZ;
    p.y = world.heightAt(p.x, p.z);
    p.vx = p.vz = p.swimTime = 0;
    return;
  }
  const dx = p.shoreX - p.x;
  const dz = p.shoreZ - p.z;
  const far = Math.sqrt(dx * dx + dz * dz) || 1;
  p.bankY = world.heightAt(p.x + (dx / far) * REACH, p.z + (dz / far) * REACH);
  const climb = Math.max(0.1, (p.bankY - world.heightAt(p.x, p.z)) / REACH);
  const pace = Math.min(clamp(1.1 * far, 2.2, 12), CLIMB_OUT / climb) / far;
  const keep = Math.exp(-4 * dt);
  p.vx = dx * pace + (p.vx - dx * pace) * keep;
  p.vz = dz * pace + (p.vz - dz * pace) * keep;
}

/** Height of the lowest thing right above the head, or Infinity. */
function ceilingOver(p, near) {
  let lowest = Infinity;
  for (let i = 0; i < near.length; i++) {
    const c = near[i];
    if (c.y0 < lowest && c.y0 >= p.y + p.height - SKIN && gapTo(c, p.x, p.z) < p.radius - SKIN) lowest = c.y0;
  }
  return lowest;
}

/** Move sideways by (dx, dz) as far as walls allow, sliding along them. A few rounds settle corners. */
function moveAcross(p, world, near, feet, dx, dz) {
  if (dx === 0 && dz === 0) return;
  let x = p.x + dx;
  let z = p.z + dz;
  for (let round = 0; round < 5; round++) {
    let hit = false;
    const floor = Math.max(feet, floorAt(p, near, x, z, world.heightAt(x, z), feet + STEP_UP));
    for (let i = 0; i < near.length; i++) {
      const c = near[i];
      if (!stands(c, feet, floor + p.height)) continue;
      const gap = gapTo(c, x, z);
      if (gap > p.radius - SKIN) continue;
      const push = p.radius - gap;
      if (push > DEEP && !stands(c, feet, p.y + p.height)) {
        // The ground rises here under a low ceiling.
        p.vx = p.vz = 0;
        return;
      }
      x += away.x * push;
      z += away.z * push;
      stopTowards(p, -away.x, -away.z);
      hit = true;
    }
    if (p.swimTime === 0 && landWall(p, world, near, x, Math.max(feet, world.heightAt(x, z)), z)) {
      const into = (x - p.x) * wall.x + (z - p.z) * wall.z;
      if (into > 1e-9) {
        x -= wall.x * into;
        z -= wall.z * into;
        stopTowards(p, wall.x, wall.z);
        hit = true;
      }
    }
    if (hit) continue;
    if (!world.inside(x, z) || world.heightAt(x, z) > feet + STEP_UP || (p.grounded && tooDeep(p, world, near, x, z, feet))) break;
    p.x = x;
    p.z = z;
    return;
  }
  p.vx = p.vz = 0; // no way through, so stay
}

/** Put the feet on the ground, let them slide or float, or let the player fall. Returns the new height of the feet. */
function setDown(p, world, near, feet, y, dt) {
  const land = world.heightAt(p.x, p.z);
  const floor = floorAt(p, near, p.x, p.z, land, feet + STEP_UP);
  const afloat = world.waterAt(p.x, p.z) - p.wade;
  if (p.swims && p.swimTime === 0 && afloat > floor && y <= afloat) {
    findPlace(world, p, isShore, afloat);
    p.swimTime = dt;
    p.bankY = afloat;
  }
  if (p.swimTime > 0 && !isShore(world, p.x, p.z, p)) {
    p.grounded = p.sliding = false;
    const lowest = Math.min(Math.max(floor, afloat, p.bankY), p.y + CLIMB_OUT * dt);
    if (y > lowest) return y;
    p.vy = Math.max(0, (lowest - p.y) / dt);
    return lowest;
  }
  p.swimTime = 0;

  // Feet stay on the ground over small drops, unless the land falls away like a cliff.
  let follows = p.grounded && y - floor < STEP_UP;
  if (follows && floor === land && p.speed > 0) {
    const ahead = REACH / p.speed;
    follows = land - world.heightAt(p.x + p.vx * ahead, p.z + p.vz * ahead) < MOVE.maxClimb * REACH;
  }
  if (y > floor && !follows) {
    if (p.grounded) p.vy = Math.min(p.vy, 0);
    p.grounded = p.sliding = false;
    p.heldTime = 0;
    return y;
  }

  const steep = floor === land && tooSteep(world, p.x, land, p.z);
  p.heldTime = steep && p.speed < 0.2 ? p.heldTime + dt : 0;
  p.sliding = steep && p.heldTime < HELD;
  p.slopeX = floor === land ? slope.x : 0;
  p.slopeZ = floor === land ? slope.z : 0;
  p.grounded = !p.sliding;
  if (p.sliding) {
    slide(p, dt);
  } else {
    p.airTime = 0;
    const fastest = MOVE.maxClimb * p.speed;
    p.vy = clamp((floor - p.y) / dt, -fastest, fastest);
  }
  return floor;
}

/** On steep land the velocity turns along the ground, and friction slows it. */
function slide(p, dt) {
  const len = Math.sqrt(1 + slope.x * slope.x + slope.z * slope.z);
  const into = Math.min(0, (p.vy - slope.x * p.vx - slope.z * p.vz) / len);
  p.vx += (slope.x / len) * into;
  p.vy -= into / len;
  p.vz += (slope.z / len) * into;
  const speed = Math.sqrt(p.vx * p.vx + p.vy * p.vy + p.vz * p.vz);
  if (speed === 0) return;
  const keep = Math.max(0, 1 - (GRIP * MOVE.gravity * dt) / len / speed) * Math.exp(-SLIDE_DRAG * dt);
  p.vx *= keep;
  p.vy *= keep;
  p.vz *= keep;
}

/**
 * The head is a weight on a soft spring above the feet, so steps, bumps and landings reach the eyes gently.
 * `moved` and `jolt` are how much further and faster the feet went than the head expected.
 */
function moveHead(p, moved, jolt, dt) {
  const sag = p.sag - moved;
  const speed = p.sagSpeed - jolt;
  const pull = speed + HEAD_SPRING * sag;
  const fade = Math.exp(-HEAD_SPRING * dt);
  p.sag = clamp((sag + pull * dt) * fade, HEAD_LOW, HEAD_HIGH);
  p.sagSpeed = (speed - HEAD_SPRING * pull * dt) * fade;

  if (p.grounded) p.stride = (p.stride + (p.speed * dt) / (0.55 + 0.21 * p.speed)) % 1;
  const nod = 0.005 * Math.min(p.speed, 8) * Math.cos(p.stride * 2 * Math.PI);
  p.eye = CAMERA.eye + p.sag + nod * p.bob;
}

/** Take away the part of the velocity that points towards a wall. */
function stopTowards(p, dx, dz) {
  const into = p.vx * dx + p.vz * dz;
  if (into <= 0) return;
  p.vx -= dx * into;
  p.vz -= dz * into;
}

/** Distance in plan view from a point to the outside of a collider, negative inside. Leaves the way out in `away`. */
function gapTo(c, x, z) {
  const dx = x - c.x;
  const dz = z - c.z;
  if (c.kind === 'cyl') {
    const d = Math.sqrt(dx * dx + dz * dz);
    away.x = d > 0 ? dx / d : 1;
    away.z = d > 0 ? dz / d : 0;
    return d - c.r;
  }
  const along = dx * c.cos + dz * c.sin;
  const across = dz * c.cos - dx * c.sin;
  const a = Math.abs(along) - c.hx;
  const b = Math.abs(across) - c.hz;
  const corner = a > 0 && b > 0;
  const gap = corner ? Math.sqrt(a * a + b * b) : Math.max(a, b);
  const u = (corner ? a / gap : a > b ? 1 : 0) * (along < 0 ? -1 : 1);
  const v = (corner ? b / gap : a > b ? 0 : 1) * (across < 0 ? -1 : 1);
  away.x = u * c.cos - v * c.sin;
  away.z = u * c.sin + v * c.cos;
  return gap;
}

/** True if a collider is in the way of a body between these heights: neither a step nor overhead. */
function stands(c, feet, head) {
  return c.y1 > feet + STEP_UP && c.y0 < head;
}

/** What the feet stand on: the land, or the highest top under the body that is not above `highest`. */
function floorAt(p, near, x, z, land, highest) {
  let floor = land;
  for (let i = 0; i < near.length; i++) {
    const c = near[i];
    if (c.y1 > floor && c.y1 <= highest && gapTo(c, x, z) < p.radius - SKIN) floor = c.y1;
  }
  return floor;
}

/** True where someone walking with their feet at this height would sink in too deep. Only swimmers walk off a bridge. */
function tooDeep(p, world, near, x, z, feet) {
  const level = world.waterAt(x, z);
  if (p.swims && level < feet - ABOVE_WATER) return false;
  const land = world.heightAt(x, z);
  return level - land > p.wade && level - floorAt(p, near, x, z, land, feet + STEP_UP) > p.wade;
}

/**
 * True if steep land, deep water or the edge of the map lies next to feet at (x, y, z). Leaves its direction in `wall`.
 * It asks in eight directions, and then once more in the direction those answers point to.
 */
function landWall(p, world, near, x, y, z) {
  let sumX = 0;
  let sumZ = 0;
  for (let i = 0; i < 8; i++) {
    const shut = shutness(p, world, near, x, y, z, AROUND_X[i], AROUND_Z[i], 0.92 * MOVE.maxClimb);
    sumX += AROUND_X[i] * shut;
    sumZ += AROUND_Z[i] * shut;
  }
  const len = Math.sqrt(sumX * sumX + sumZ * sumZ);
  if (len < 1e-6) return false;
  wall.x = sumX / len;
  wall.z = sumZ / len;
  return shutness(p, world, near, x, y, z, wall.x, wall.z, MOVE.maxClimb) > 0;
}

/** How firmly the way from (x, y, z) in one direction is shut, from 0 (open) to 1. */
function shutness(p, world, near, x, y, z, dx, dz, steepest) {
  const ax = x + dx * REACH;
  const az = z + dz * REACH;
  if (!world.inside(ax, az)) return 1;
  if (p.grounded && tooDeep(p, world, near, ax, az, y)) return 1;
  const climb = (world.heightAt(ax, az) - y) / REACH;
  if (climb <= steepest) return 0;
  // Look twice as far, so that a bump shorter than a metre does not count.
  const further = (world.heightAt(ax + dx * REACH, az + dz * REACH) - y) / (2 * REACH);
  return clamp(Math.min(climb, further) - steepest, 0, 1);
}

/**
 * True where the land at (x, y, z) is too steep to stand on. The land has to rise on one side and fall on the other,
 * so the top and the foot of a cliff are safe. Leaves the slope in `slope`.
 */
function tooSteep(world, x, y, z) {
  slope.x = (world.heightAt(x + REACH, z) - world.heightAt(x - REACH, z)) / (2 * REACH);
  slope.z = (world.heightAt(x, z + REACH) - world.heightAt(x, z - REACH)) / (2 * REACH);
  const steepness = Math.sqrt(slope.x * slope.x + slope.z * slope.z);
  if (steepness <= MOVE.maxClimb) return false;
  const dx = (slope.x / steepness) * REACH;
  const dz = (slope.z / steepness) * REACH;
  const rise = world.heightAt(x + dx, z + dz) - y;
  const fall = y - world.heightAt(x - dx, z - dz);
  return Math.min(rise, fall) > MOVE.maxClimb * REACH;
}

/** True on open, dry ground, where this body has room. */
export function canStand(world, x, z, body = MOVE) {
  if (!world.inside(x, z)) return false;
  const y = world.heightAt(x, z);
  if (world.waterAt(x, z) > y || tooSteep(world, x, y, z)) return false;
  const near = world.collidersNear(x, z);
  for (let i = 0; i < near.length; i++) {
    if (stands(near[i], y, y + body.height) && gapTo(near[i], x, z) < body.radius) return false;
  }
  return true;
}

/** True on dry ground that leads on in some direction, so that deep water cannot keep the player there. */
function isShore(world, x, z, body) {
  if (!canStand(world, x, z, body)) return false;
  for (let i = 0; i < 8; i++) {
    let r = 1;
    while (r <= WAY_ON && canStand(world, x + AROUND_X[i] * r, z + AROUND_Z[i] * r, body)) r++;
    if (r > WAY_ON) return true;
  }
  return false;
}

/**
 * Set the body's shore to the nearest place that passes `test`. A metre up from `level` counts like three metres
 * along, so a low shore can win against a high one. Searches in growing circles.
 */
function findPlace(world, p, test, level) {
  let best = 500;
  for (let r = 0; r < best; r += 0.5 + 0.06 * r) {
    const spots = r === 0 ? 1 : Math.min(64, Math.ceil(8 + 2 * r));
    for (let i = 0; i < spots; i++) {
      const x = p.x + r * Math.cos((i / spots) * 2 * Math.PI);
      const z = p.z + r * Math.sin((i / spots) * 2 * Math.PI);
      const way = r + 3 * Math.max(0, world.heightAt(x, z) - level);
      if (way >= best || !test(world, x, z, p)) continue;
      best = way;
      p.shoreX = x;
      p.shoreZ = z;
    }
  }
}

/** Free space between the body and the nearest wall, ceiling or cliff, as seen from the eyes; at most 3 m. */
function spaceAround(p, world) {
  const eyes = p.y + p.eye;
  let nearest = 3 + p.radius;
  const near = world.collidersNear(p.x, p.z);
  for (let i = 0; i < near.length; i++) {
    const c = near[i];
    if (c.y1 <= p.y + STEP_UP) continue;
    const side = Math.max(0, gapTo(c, p.x, p.z));
    const up = Math.max(0, c.y0 - eyes, eyes - c.y1);
    nearest = Math.min(nearest, Math.sqrt(side * side + up * up));
  }
  for (let i = 0; i < 16; i++) {
    const r = i < 8 ? REACH : 2 * REACH;
    const land = world.heightAt(p.x + AROUND_X[i % 8] * r, p.z + AROUND_Z[i % 8] * r);
    if (land - p.y <= MOVE.maxClimb * r) continue;
    const up = Math.max(0, eyes - land);
    nearest = Math.min(nearest, Math.sqrt(r * r + up * up));
  }
  return Math.max(0, nearest - p.radius);
}

function clamp(v, low, high) {
  return v < low ? low : v > high ? high : v;
}
