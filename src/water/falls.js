// Shapes the waterfalls and the mist at their feet. Runs without a browser.
//
// A fall is one sheet hung on a middle line. The shader spreads it to both sides, and never thinner than the eye can
// see. Mist is made of soft squares that turn to face the eye. Every corner carries:
//   position  a place on the middle line, or the spot that a puff of mist rises from
//   side      direction (x, z) across the sheet, or the corner of the puff's square
//   water     how far across the sheet (-1 to 1), seconds since leaving the lip, how dense it is (1 for most of the way,
//             2 where it shatters), half width in metres;
//             for mist: 0, where in its life the puff starts, 1, size in metres
//   mist      1 for mist, 0 for the sheet

const GRAVITY = 9.8;
const LEAP = 3.4; // m/s outwards
const FASTEST = 26; // m/s, where air holds falling water back
const CLEAR = 0.7; // how far the water keeps off the rock
const STEP = 0.02; // seconds
const COLUMNS = 7;
const ROW = 3; // metres between rows, at most
const BEND = 0.2; // how far the water may turn from one row to the next, in radians
const PUFFS = 10; // large and slow
const SPLASHES = 20; // small and quick

export function buildFalls(world) {
  const mesh = { position: [], side: [], water: [], mist: [], index: [] };
  const heads = world.water.channels.map((c) => c.points[0]);
  const ends = world.water.channels.map((c) => c.points[c.points.length - 1]);
  let seed = 5;
  const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (const fall of world.water.falls) {
    const away = Math.min(...heads.map((p) => Math.hypot(p.x - fall.x, p.z - fall.z)));
    const small = Math.min(1, (fall.top - fall.bottom) / 40); // everything about a low fall is finer
    const path = tumble(fall, Math.min(away, 120) + 20, ROW * small, world);
    addSheet(mesh, fall, path, small, ends.some((p) => Math.hypot(p.x - fall.x, p.z - fall.z) < 0.5));
    addMist(mesh, fall, path, small, world.waterAt, random);
  }
  return mesh;
}

/** Follow the water from the lip: it leaps out, falls, and tumbles on over any rock it meets, down to the stream. */
function tumble({ x, z, dir, top, bottom, width }, reach, row, { heightAt, waterAt }) {
  // What the water meets below it: the stream, or rock, which it clears by a little across its whole width.
  const floor = (s) => {
    const spot = (u) => [x + dir[0] * s - dir[1] * u * width, z + dir[1] * s + dir[0] * u * width];
    const stream = waterAt(...spot(0));
    const rock = heightAt(...spot(0));
    if (rock < stream) return { y: stream, wet: true };
    return { y: CLEAR + Math.max(rock, heightAt(...spot(-0.4)), heightAt(...spot(0.4))), wet: false };
  };
  // Where there is a cliff, the lip sits on it.
  let y = floor(0).y > (top + bottom) / 2 ? Math.min(top, floor(0).y) : top;
  let s = 0;
  let fall = 0;
  let landed = false;
  let heading = 0;
  const path = [{ s, y, seconds: 0, landed }];
  for (let seconds = STEP; s < reach && !landed; seconds += STEP) {
    s += LEAP * STEP;
    fall = Math.min(FASTEST, fall + GRAVITY * STEP);
    const before = y;
    const below = floor(s);
    y = Math.max(y - fall * STEP, Math.min(y, below.y));
    fall = (before - y) / STEP;
    landed = below.wet && y <= below.y;
    const last = path[path.length - 1];
    const turned = Math.abs(Math.atan2(last.y - y, s - last.s) - heading);
    if (!landed && Math.hypot(s - last.s, y - last.y) < row && turned < BEND) continue;
    heading = Math.atan2(last.y - y, s - last.s);
    path.push({ s, y, seconds, landed });
  }
  return path;
}

/** `fed`: a stream runs over its lip. Other falls fade in, for want of water above them. */
function addSheet(mesh, { x, z, dir, width }, path, small, fed) {
  const across = [-dir[1], dir[0]];
  const foot = path[path.length - 1];
  const rows = foot.landed ? [...path, { ...foot, y: foot.y - 1 }] : path; // on into the stream, so no gap shows
  let gone = 0; // metres since the lip
  rows.forEach(({ s, y, seconds }, i) => {
    if (i) gone += Math.hypot(s - rows[i - 1].s, y - rows[i - 1].y);
    // The sheet shatters just above the stream. Where it only meets rocks, it fades out.
    const end = foot.landed ? 1 + Math.max(0, 1 - (y - foot.y) / (8 * small)) : Math.min(1, (path.length - 1 - i) / 2);
    const dense = (fed ? 1 : Math.min(1, 0.25 + gone / (2 * ROW * small))) * end;
    const half = (width / 2) * (0.85 + 0.3 * (i / path.length));
    for (let k = 0; k < COLUMNS; k++) {
      const u = (k / (COLUMNS - 1)) * 2 - 1;
      const bow = s + 0.12 * width * (1 - u * u) * Math.min(1, gone / (4 * ROW * small)); // the middle leaps further than the sides
      mesh.position.push(x + dir[0] * bow, y, z + dir[1] * bow);
      mesh.side.push(...across);
      mesh.water.push(u, seconds, dense, half);
      mesh.mist.push(0);
      if (!i || !k) continue;
      const n = mesh.mist.length - 1;
      mesh.index.push(n - COLUMNS - 1, n - 1, n - COLUMNS, n - COLUMNS, n - 1, n);
    }
  });
}

/** Mist and splashes rise where the water strikes: at the foot of its longest drop, and where it meets the stream. */
function addMist(mesh, { x, z, dir, width }, path, small, waterAt, random) {
  const end = path.length - 1;
  let foot = end;
  while (foot > 1 && path[foot - 1].y - path[foot].y < (path[foot].s - path[foot - 1].s) * 1.5) foot--;
  for (let i = 0; i < PUFFS + SPLASHES; i++) {
    const { s, y } = path[i % 2 ? end : foot];
    const splash = i >= PUFFS;
    const out = s + small * (splash ? 4 * random() : 2 + (random() - 0.3) * width);
    const aside = (random() - 0.5) * width * (splash ? 0.9 : 1.4);
    const size = small * (splash ? 1 + width * (0.1 + 0.15 * random()) : 1.5 + width * (0.7 + 0.6 * random()));
    const phase = random();
    const [px, pz] = [x + dir[0] * out - dir[1] * aside, z + dir[1] * out + dir[0] * aside];
    const stream = waterAt(px, pz);
    const from = y - stream < 3 ? Math.min(y, stream) : y; // a stream that slopes away takes its splashes along
    const first = mesh.mist.length;
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      mesh.position.push(px, from, pz);
      mesh.side.push(u, v);
      mesh.water.push(0, phase, 1, size);
      mesh.mist.push(1);
    }
    mesh.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
}
