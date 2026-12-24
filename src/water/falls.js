// Shapes the waterfalls and the mist at their feet. Runs without a browser.
//
// A fall is one sheet hung on a middle line. The shader spreads it to both sides, and never thinner than the eye can
// see. Mist is made of soft squares that turn to face the eye. Every corner carries:
//   position  a place on the middle line, or the middle of a puff of mist
//   side      direction (x, z) across the sheet, or the corner of the puff's square
//   water     how far across the sheet (-1 to 1), seconds since leaving the lip, strength 0 to 1, half width in metres;
//             for mist: 0, where in its life the puff starts, strength, size in metres
//   mist      1 for mist, 0 for the sheet

const GRAVITY = 9.8;
const LEAP = 3.4; // m/s outwards
const FASTEST = 26; // m/s, where air holds falling water back
const CLEAR = 0.7; // how far the water keeps off the rock
const STEP = 0.02; // seconds
const COLUMNS = 7;
const ROW = 3; // metres between rows
const PUFFS = 7;

export function buildFalls(world) {
  const mesh = { position: [], side: [], water: [], mist: [], index: [] };
  const heads = world.water.channels.map((c) => c.points[0]);
  let seed = 5;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (const fall of world.water.falls) {
    const away = Math.min(...heads.map((p) => Math.hypot(p.x - fall.x, p.z - fall.z)));
    const path = tumble(fall, away < 120 ? away : 20, world.heightAt);
    addSheet(mesh, fall, path);
    addMist(mesh, fall, path, random);
  }
  return mesh;
}

/** Follow the water from the lip: it leaps out, falls, and tumbles on over any rock it meets, down to the stream. */
function tumble({ x, z, dir, top, bottom, width }, reach, heightAt) {
  const rock = (s) => {
    let y = -Infinity;
    for (const u of [-0.4, 0, 0.4]) y = Math.max(y, heightAt(x + dir[0] * s - dir[1] * u * width, z + dir[1] * s + dir[0] * u * width));
    return y + CLEAR;
  };
  // Where there is a cliff, the lip sits on it.
  let y = rock(0) > (top + bottom) / 2 ? Math.min(top, rock(0)) : top;
  let s = 0;
  let fall = 0;
  const path = [{ s, y, seconds: 0 }];
  for (let seconds = STEP; s < reach && y > bottom; seconds += STEP) {
    s += LEAP * STEP;
    fall = Math.min(FASTEST, fall + GRAVITY * STEP);
    const before = y;
    y = Math.max(y - fall * STEP, Math.min(y, rock(s)), bottom);
    fall = (before - y) / STEP;
    const last = path[path.length - 1];
    if (Math.hypot(s - last.s, y - last.y) > ROW) path.push({ s, y, seconds });
  }
  return path;
}

function addSheet(mesh, { x, z, dir, width }, path) {
  const across = [-dir[1], dir[0]];
  path.forEach(({ s, y, seconds }, i) => {
    const strength = Math.min(1, (i + 0.5) / 2, (path.length - 1 - i) / 2);
    const half = (width / 2) * (0.85 + 0.3 * (i / path.length));
    for (let k = 0; k < COLUMNS; k++) {
      const u = (k / (COLUMNS - 1)) * 2 - 1;
      const bow = s + 0.12 * width * (1 - u * u) * Math.min(1, i / 4); // the middle leaps further than the sides
      mesh.position.push(x + dir[0] * bow, y, z + dir[1] * bow);
      mesh.side.push(...across);
      mesh.water.push(u, seconds, strength, half);
      mesh.mist.push(0);
      if (!i || !k) continue;
      const n = mesh.mist.length - 1;
      mesh.index.push(n - COLUMNS - 1, n - 1, n - COLUMNS, n - COLUMNS, n - 1, n);
    }
  });
}

/** Mist rises where the water first strikes: at the foot of its longest free drop. */
function addMist(mesh, { x, z, dir, width }, path, random) {
  let foot = path.length - 1;
  while (foot > 1 && path[foot - 1].y - path[foot].y < (path[foot].s - path[foot - 1].s) * 1.5) foot--;
  const { s, y } = path[foot];
  for (let i = 0; i < PUFFS; i++) {
    const out = s + 2 + (random() - 0.3) * width;
    const aside = (random() - 0.5) * width * 1.4;
    const size = width * (0.7 + 0.6 * random()) + 1.5;
    const first = mesh.mist.length;
    const phase = (i + random() * 0.5) / PUFFS;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      mesh.position.push(x + dir[0] * out - dir[1] * aside, y + size * 0.3, z + dir[1] * out + dir[0] * aside);
      mesh.side.push(u, v);
      mesh.water.push(0, phase, 1, size);
      mesh.mist.push(1);
    }
    mesh.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
}
