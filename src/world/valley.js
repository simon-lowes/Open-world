// The shape of the valley: floor, river, lake, streams, paths, castle hills, the climbable peak and the
// ring of cliffs. Everything here is worked out from the map in src/layout.js.

import { BOUNDS, CASTLES, FINDS, inCastle, LAKE, LEDGE, LEVELS, outside, PEAK, RIDGE, RIVER, STREAMS, TARN, TRAILS } from '../layout.js';
import { Grid, outlineDistance, smoothCurve, Track, toDistance } from './curves.js';
import { clamp, fbm, lerp, noise, smooth, smoothMax } from './noise.js';
import { createStep } from './step.js';

const BANK = 0.46; // slope of the river banks, about 25 degrees
const NEAR_WATER = 46; // how far a river can shape the land around it

/** Height of the valley floor from north to south, taken from the river's own levels. */
const FLOOR = [...RIVER.filter(([, z]) => z < 200).map(([, z, y]) => [z, y]), [560, 107], [760, 103], [860, 99], [1600, 99]];

function floorLevel(z) {
  if (z <= FLOOR[0][0]) return FLOOR[0][1];
  for (let i = 1; i < FLOOR.length; i++) {
    if (z < FLOOR[i][0]) return lerp(FLOOR[i - 1][1], FLOOR[i][1], (z - FLOOR[i - 1][0]) / (FLOOR[i][0] - FLOOR[i - 1][0]));
  }
  return FLOOR[FLOOR.length - 1][1];
}

/** Rough distance to a still basin's shore in metres, negative on the water. */
function basinShore(basin, x, z) {
  let d = Infinity;
  for (const [cx, cz, rx, rz] of basin.ellipses) {
    d = Math.min(d, (Math.hypot((x - cx) / rx, (z - cz) / rz) - 1) * Math.min(rx, rz));
  }
  return d + 9 * noise(x / 75, z / 75) + 3 * noise(x / 24, z / 24);
}
export const lakeShore = (x, z) => basinShore(LAKE, x, z);
export const tarnShore = (x, z) => basinShore(TARN, x, z);

/** The rocky ledge where the game starts: distance outside its edge, negative on top. */
function ledgeEdge(x, z) {
  const along = 1482 - z; // 0 at the back wall, growing towards the tip
  const length = 1482 - (LEDGE.z - 4.2);
  const side = Math.abs(x - LEDGE.x) - (30 - 22 * clamp(along / length, 0, 1) ** 1.4) - 1.6 * noise(x / 9, z / 9);
  const front = along - length - 1.2 * noise(x / 6, 3);
  return side > 0 && front > 0 ? Math.hypot(side, front) : Math.max(side, front);
}

/** The rim of the ledge as a line of points, from its western root round the tip to its eastern one. */
function ledgeRim() {
  const points = [];
  const middle = LEDGE.z + 14;
  for (let a = -112; a <= 112; a += 4) {
    const dx = Math.sin((a * Math.PI) / 180);
    const dz = -Math.cos((a * Math.PI) / 180);
    let r = 4;
    while (r < 60 && ledgeEdge(LEDGE.x + dx * r, middle + dz * r) < 0) r += 0.25;
    points.push({ x: LEDGE.x + dx * r, z: middle + dz * r });
  }
  return points;
}

/** Cut the tops and fill the dips of a path until no part is steeper than `most`. */
function limitSlope(points, most) {
  const reach = (i, j) => most * Math.hypot(points[i].x - points[j].x, points[i].z - points[j].z);
  for (let round = 0; round < 4; round++) {
    for (let i = 1; i < points.length; i++) points[i].y = clamp(points[i].y, points[i - 1].y - reach(i, i - 1), points[i - 1].y + reach(i, i - 1));
    for (let i = points.length - 2; i >= 0; i--) points[i].y = clamp(points[i].y, points[i + 1].y - reach(i, i + 1), points[i + 1].y + reach(i, i + 1));
  }
}

function smoothHeights(points, rounds) {
  for (let round = 0; round < rounds; round++) {
    const y = points.map((p) => p.y);
    for (let i = 1; i + 1 < points.length; i++) points[i].y = (y[i - 1] + 2 * y[i] + y[i + 1]) / 4;
  }
}

export function createValley() {
  const outline = smoothCurve(BOUNDS, 28, true);
  const river = smoothCurve(RIVER, 6).map(([x, z, y, half]) => ({ x, z, y, half, depth: 0.9 }));
  for (let i = 1; i < river.length; i++) river[i].y = Math.min(river[i].y, river[i - 1].y);

  // Coarse maps of two distances that are needed everywhere but change slowly.
  const mapSize = [-1500, -2720, 16, 188, 283];
  const edgeMap = toDistance(
    new Grid(...mapSize).fill((x, z) => outlineDistance(outline, x, z) + 30 * noise(x / 190, z / 190) + 9 * noise(x / 60, z / 60)),
  );
  const riverMap = new Grid(...mapSize).fill((x, z) => {
    let best = Infinity;
    for (let i = 0; i < river.length; i += 4) best = Math.min(best, (river[i].x - x) ** 2 + (river[i].z - z) ** 2);
    return Math.sqrt(best);
  });

  /** Distance beyond the edge of the playable ground, negative inside. */
  const edge = (x, z) => edgeMap.at(x, z);

  const waterfall = FINDS.find((f) => f.id === 'waterfall');
  const step = createStep(waterfall);

  const falls = [];
  const nearFalls = (x, z) => {
    let k = 0;
    for (const f of falls) k = Math.max(k, 1 - smooth(8, 34, Math.hypot(f.x - x, f.z - z)));
    return k;
  };

  /**
   * Height and width of the cliff face here. The sunny eastern wall is the tallest. A sheer one stands behind the
   * ledge, but it dips to the west so that the sun reaches whoever stands there.
   */
  function cliff(x, z) {
    const south = smooth(1330, 1430, z);
    const behind = south * smooth(-50, 40, x) * smooth(420, 240, x);
    const sunny = south * smooth(-330, -250, x) * smooth(0, -70, x);
    const tall = Math.max(92 + 43 * behind, 128 + 40 * smooth(-500, 900, x) + 95 * noise(x / 380 + 2, z / 380) + 24 * noise(x / 120, z / 120));
    const kept = lerp(tall, Math.min(tall, 74), sunny);
    return { tall: kept, wide: kept / lerp(2.8 + 1.1 * Math.max(behind, sunny), 5, nearFalls(x, z)) };
  }

  /** The land before water and paths are cut into it. */
  function base(x, z) {
    const out = edge(x, z);
    const toRiver = riverMap.at(x, z);

    // The floor follows the river and rises gently to both sides, with rolling ground on top.
    let h = floorLevel(z) + 2.4 + 0.02 * toRiver + 34 * smooth(170, 900, toRiver);
    h += smooth(14, 170, toRiver) * (lerp(24, 58, smooth(260, 800, toRiver)) * fbm(x / 470 + 5, z / 470, 3) + 4.5 * noise(x / 105, z / 105));
    h += lerp(48, 105, smooth(-0.4, 0.5, noise(x / 420, z / 420 + 9))) * smooth(-330, 10, out) ** 1.8;

    // The high alpine basin beyond the northern pass, and the broad saddle that leads over into it.
    const basin = Math.hypot((x - 630) / 360, (z + 2080) / 380);
    if (basin < 1.35) {
      const alpine = 255 + 14 * basin * basin + 6 * fbm(x / 260 + 11, z / 260, 2);
      h = lerp(alpine, h, smooth(0.55, 1.35, basin));
    }
    const pass = Math.hypot((x - 555) / 115, (z + 1570) / 160);
    if (pass < 1) {
      h = lerp(268 + 1.2 * noise(x / 90, z / 90) * smooth(0.18, 0.65, pass), h, smooth(0.22, 1, pass));
    }

    // The hillside below the ledge, at the south end.
    const south = 98 + 108 * smooth(925, 1462, z + 48 * noise(x / 260, 7.3)) + 5 * noise(x / 70, z / 70);
    h = smoothMax(h, south, 14);

    // The ridge from the valley wall, and at its end the peak that can be climbed.
    const along = clamp(((x - PEAK.x) * (RIDGE.x - PEAK.x) + (z - PEAK.z) * (RIDGE.z - PEAK.z)) / ((RIDGE.x - PEAK.x) ** 2 + (RIDGE.z - PEAK.z) ** 2), 0, 1);
    const aside = Math.hypot(x - lerp(PEAK.x, RIDGE.x, along), z - lerp(PEAK.z, RIDGE.z, along));
    if (aside < 330) {
      const crest = lerp(RIDGE.from, RIDGE.to, along) + 26 * noise(x / 120, z / 120 + 4) - 0.62 * Math.max(0, aside - 8) * (1 + 0.35 * noise(x / 80, z / 80));
      h = lerp(smoothMax(h, crest, 30), h, smooth(230, 330, aside));
    }
    const px = x - PEAK.x;
    const pz = z - PEAK.z;
    const pr = Math.hypot(px, pz);
    if (pr < PEAK.radius * 1.3) {
      const angle = Math.atan2(pz, px);
      const ribs = 1 - 2 * Math.abs(noise(Math.cos(angle) * 1.9 + 11, Math.sin(angle) * 1.9 + pr / 420));
      const up = clamp(1 - pr / (PEAK.radius * (1 + 0.2 * ribs)), 0, 1);
      const rise = up ** 1.25 * (1 + 0.16 * Math.sin(up * Math.PI) * ribs);
      h += (PEAK.y + 1 - h) * clamp(rise, 0, 1) + 7 * noise(x / 40, z / 40) * smooth(0, 0.2, up) * smooth(16, 70, pr);
    }

    if (lakeShore(x, z) < 90) {
      const shore = lakeShore(x, z);
      const bed = shore < 0 ? LAKE.level - Math.min(5.5, -shore * 0.2) : LAKE.level + shore * 0.24;
      h = shore < 6 ? bed : lerp(bed, Math.max(h, lerp(LAKE.level + 1.5, h, smooth(40, 90, shore))), smooth(6, 90, shore));
    }
    if (tarnShore(x, z) < 80) {
      const shore = tarnShore(x, z);
      const bed = shore < 0 ? TARN.level - Math.min(4.8, -shore * 0.22) : TARN.level + shore * 0.22;
      h = shore < 5 ? bed : lerp(bed, Math.max(h, lerp(TARN.level + 1.4, h, smooth(34, 80, shore))), smooth(5, 80, shore));
    }

    // The ledge, with a cliff below its rim.
    const rim = ledgeEdge(x, z);
    if (rim < 60 && z > 1330) h = Math.max(h, LEDGE.y + 0.5 * noise(x / 7, z / 7) * smooth(0, -6, rim) + 0.35 * smooth(-3.2, -0.6, rim) - 0.35 * smooth(-0.6, 0.4, rim) - 47 * clamp(rim / 15, 0, 1) - 0.4 * Math.max(0, rim - 15));

    for (const c of LEVELS) {
      const r = Math.hypot(x - c.x, z - c.z);
      if (r > c.radius + 200) continue;
      const u = r - c.radius + 5 * noise(x / 21, z / 21);
      if (r < c.radius + 1) {
        h = c.y;
      } else if (c.id === 'watch' && h > c.y) {
        h = lerp(c.y, h, smooth(c.radius + 1, c.radius + 18, r));
      } else if (c.id === 'lake') {
        h = Math.max(h, c.y - 15 * smooth(0, 13, u));
      } else if (c.id === 'high') {
        h = Math.max(h, c.y - 42 * smooth(0, 27, u) - 26 * smooth(16, 105, u) - 40 * smooth(105, 195, u));
      } else if (c.id === 'ruins') {
        h = Math.max(h, c.y - 14 * smooth(0, 46, u) - 45 * smooth(15, 160, u));
      } else if (c.id === 'camp') { // hardly more than a doorstep: the slope is almost level there
        if (r < c.radius + 34) h = Math.max(h, c.y - 60 * smooth(0, 34, u));
      } else {
        h = Math.max(h, c.y - 16 * smooth(0, 22, u) - 50 * smooth(8, 150, u));
      }
    }

    h += step.raised(x, z);

    // Cliffs all round, broken into buttresses, with a ledge or two on the way up.
    if (out > -30) {
      const { tall, wide } = cliff(x, z);
      const u = clamp((out + (1 - nearFalls(x, z)) * 17 * noise(x / 62, z / 62)) / wide, 0, 1);
      h += tall * (u + 0.06 * smooth(0, 0.12, u) * Math.sin(u * 4 * Math.PI + 2 * noise(x / 150, z / 150))) + 0.35 * Math.max(0, out - wide);
    }
    return h;
  }

  // Paths. Their height follows the land, smoothed, unless the map gives one.
  const trails = TRAILS.map(({ id, half, steepest = 0.3, lookout = false, points }) => {
    const pts = smoothCurve(points, 5).map(([x, z, y]) => ({
      x, z,
      y: y ?? base(x, z),
      ramp: y === null ? 0 : 1,
      open: lookout ? smooth(1, 0.92, Math.hypot(x - PEAK.x, z - PEAK.z) / PEAK.radius) : 0,
      soft: lerp(1, 6.5, smooth(3, 14, step.near(x, z))), // how gently the land beside it meets it; the waterfall's rock stands right next to the path
    }));
    limitSlope(pts, steepest);
    smoothHeights(pts, 10);
    return { id, half, points: pts, track: new Track(pts, 90) };
  });

  function withTrails(x, z, h) {
    for (const trail of trails) {
      const d = trail.track.nearest(x, z);
      if (d === Infinity) continue;
      const y = trail.track.value('y');
      // Where the map asks for a ramp, raise the land into a natural-looking spur.
      if (trail.track.value('ramp') > 0.5) h = lerp(Math.max(h, y - 0.42 * Math.max(0, d - 6) - 0.0022 * Math.max(0, d - 6) ** 2), h, smooth(55, 90, d));
      const open = trail.track.value('open') * smooth(0, 4, trail.track.side(x, z)) * smooth(90, 55, d);
      if (open > 0) h = lerp(h, Math.min(h, y - 0.4 * Math.max(0, d - trail.half - 2)), open);
      h = lerp(y, h, smooth(trail.half + 0.6, trail.half + trail.track.value('soft'), d));
    }
    return h;
  }

  // Rivers and streams.
  const channels = [];
  const lakeIn = river.findIndex((p) => lakeShore(p.x, p.z) < -14);
  const lakeOut = river.findLastIndex((p) => lakeShore(p.x, p.z) < -30);
  river.forEach((p) => {
    p.depth = lerp(0.9, 4, smooth(870, 950, p.x)); // too deep to follow out through the gorge
  });
  // The river leaves the lake at the lake's own level, and begins to fall a little further on.
  for (let i = lakeOut, y = LAKE.level; i < river.length; i++) {
    y = river[i].y = Math.min(y, lerp(LAKE.level, river[i].y, smooth(25, 90, lakeShore(river[i].x, river[i].z))));
  }
  channels.push({ id: 'upper river', points: river.slice(0, lakeIn + 1) }, { id: 'lower river', points: river.slice(lakeOut) });
  const riverTrack = new Track(river, 60);

  for (const { id, half, over, from, pool = 0, points } of STREAMS) {
    const line = smoothCurve(points, 6).map(([x, z], i, all) => {
      const t = i / (all.length - 1);
      const wander = Math.sin(t * Math.PI) * 9 * noise(i / 7, half * 31 + points[0][0]);
      return { x: x + wander, z: z + wander * 0.6 };
    });
    // Stop just inside the river's edge, or a lake's or tarn's.
    const end = line.findIndex((p) => lakeShore(p.x, p.z) < -8 || tarnShore(p.x, p.z) < -8 || (riverTrack.nearest(p.x, p.z) < Infinity && riverTrack.distance < riverTrack.value('half') * 0.6));
    if (end > 0) line.length = end + 1;
    while (edge(line[0].x, line[0].z) > -5) line.shift(); // start at the foot of the cliff
    const mouth = line[line.length - 1];
    const intoLake = lakeShore(mouth.x, mouth.z) < 0;
    const intoTarn = tarnShore(mouth.x, mouth.z) < 0;
    riverTrack.nearest(mouth.x, mouth.z);
    const low = over ? waterfall.y + waterfall.drop : intoLake ? LAKE.level : intoTarn ? TARN.level : riverTrack.value('y');
    let y = from ? waterfall.y + 0.02 : Infinity;
    line.forEach((p, i) => {
      y = Math.min(y - 0.02, withTrails(p.x, p.z, base(p.x, p.z)) - 0.7);
      p.y = Math.max(y, low + 0.03 * (line.length - 1 - i));
      const narrow = pool ? smooth(5, 19, Math.hypot(p.x - line[0].x, p.z - line[0].z)) : 1;
      p.half = lerp(pool, half * lerp(0.75, 1.15, i / line.length) * (1 + 0.16 * noise(i / 5, 4)), narrow);
      if (over) p.half = lerp(waterfall.lip, p.half, smooth(4, 24, Math.hypot(p.x - mouth.x, p.z - mouth.z)));
      p.depth = from ? lerp(0.95, 0.55, narrow) : 0.45;
    });
    smoothHeights(line, 6);
    // Come down to the water it joins before reaching its edge, in rapids if need be.
    let most = low;
    for (let i = line.length - 1; i >= 0; i--) {
      const { x, z } = line[i];
      line[i].y = Math.min(line[i].y, most);
      const joined = lakeShore(x, z) < 0 || tarnShore(x, z) < 0 || riverTrack.nearest(x, z) < riverTrack.value('half');
      if (i && !joined) most += 0.3 * Math.hypot(line[i - 1].x - x, line[i - 1].z - z);
    }
    channels.push({ id, points: line, level: over ? 'above' : from ? 'below' : undefined });
    if (over) falls.push({ x: mouth.x, z: mouth.z, dir: waterfall.gate, bottom: waterfall.y, top: low, width: mouth.half * 2.3 });
  }

  // Water drops over the cliffs at the head of the river and of every stream.
  for (const { points } of channels) {
    const [p, q] = [points[0], points[2]];
    if (edge(p.x, p.z) < -60) continue; // this one starts at the lake
    const l = Math.hypot(q.x - p.x, q.z - p.z);
    const dir = [(q.x - p.x) / l, (q.z - p.z) / l];
    let [x, z] = [p.x, p.z];
    for (let i = 0; i < 120 && edge(x, z) < cliff(x, z).wide / 1.9; i++) {
      x -= dir[0];
      z -= dir[1];
    }
    falls.push({ x, z, dir, bottom: p.y, width: p.half * 2.1 });
  }
  for (const f of falls) f.top ??= base(f.x, f.z) + 0.6;

  channels.forEach((c) => {
    c.track = new Track(c.points, NEAR_WATER);
  });
  /** Distance to the middle of a channel. The one above the waterfall ends at the edge of the rock, and the one below begins at its foot. */
  const nearest = (c, x, z) => (c.level && step.level(x, z) !== c.level ? Infinity : c.track.nearest(x, z));

  /** The finished ground: land, then paths, then water cut through both. */
  function ground(x, z) {
    const land = withTrails(x, z, base(x, z));
    let lowest = -Infinity; // banks hold the water in
    let highest = Infinity; // and beds are cut out, also where one water runs into another
    const ashore = lakeShore(x, z) > 0 && tarnShore(x, z) > 0; // lakes need no banks inside them
    for (const c of channels) {
      const d = nearest(c, x, z);
      if (d === Infinity) continue;
      const y = c.track.value('y');
      const half = c.track.value('half');
      if (d < half) {
        const depth = c.track.value('depth');
        const bed = y - depth * (1 - (d / half) ** (2 + 16 * smooth(1, 3.5, depth))); // deep water drops off at once
        if (ashore) lowest = Math.max(lowest, bed);
        highest = Math.min(highest, bed);
        continue;
      }
      // Gentle banks in the valley; sheer walls where the river leaves through the gorge, and behind waterfalls.
      const past = d - half;
      const bank = c.track.index < 2 ? 3 : lerp(BANK, 5, smooth(-34, -8, edge(x, z)) * smooth(850, 950, x));
      const low = y + Math.min(past * BANK, 0.9) - Math.max(0, past - 9) * 0.4;
      if (ashore) lowest = Math.max(lowest, low);
      highest = Math.min(highest, Math.max(low, y + past * bank * (1 + past * 0.02)));
    }
    return Math.min(Math.max(land, lowest), highest);
  }

  /** Height of the water surface here, or -Infinity on dry land. */
  function waterAt(x, z) {
    const shore = lakeShore(x, z);
    if (shore < 0) return LAKE.level;
    const tarn = tarnShore(x, z);
    if (tarn < 0) return TARN.level;
    let y = shore < 8 ? LAKE.level : tarn < 8 ? TARN.level : -Infinity;
    for (const c of channels) { // the river comes first, and a stream ends where it meets it
      const d = nearest(c, x, z);
      if (d === Infinity) continue;
      if (d < c.track.value('half')) return c.track.value('y');
      if (d < c.track.value('half') + 3) y = Math.max(y, c.track.value('y'));
    }
    return y;
  }

  /** Distance from the water's edge of the nearest river, stream, lake or tarn, negative in the water. */
  function toWater(x, z) {
    let best = Math.min(lakeShore(x, z), tarnShore(x, z));
    for (const c of channels) {
      const d = nearest(c, x, z);
      if (d !== Infinity) best = Math.min(best, d - c.track.value('half'));
    }
    return best;
  }

  const yards = CASTLES.filter((c) => c.yard).map((c) => ({ ...c, outline: c.yard.map(([right, front]) => inCastle(c, right, front)) }));

  /** Distance from the edge of the nearest path or castle yard, negative on it. Below a bridge there is no path. */
  function toTrail(x, z) {
    let best = Infinity;
    const carried = FINDS.some((f) => f.carries && outside(f, x, z) < -0.5);
    if (!carried) for (const t of trails) best = Math.min(best, t.track.nearest(x, z) - t.half);
    for (const c of yards) if (Math.hypot(x - c.x, z - c.z) < c.radius) best = Math.min(best, outlineDistance(c.outline, x, z));
    return best;
  }

  return {
    base, ground, edge, cliff, waterAt, toWater, toTrail, channels, trails, yards, falls, outline,
    lakeOutline: basinOutline([-420, 405], lakeShore, 60, 480),
    tarnOutline: basinOutline([685, -2080], tarnShore, 24, 240),
    ledgeRim: ledgeRim(), stepCorners: step.corners(),
  };
}

/** A basin shore as a closed line, seen from a point in the middle of it. */
function basinOutline([cx, cz], shoreAt, start, most) {
  return Array.from({ length: 180 }, (_, i) => {
    const a = (i / 180) * Math.PI * 2;
    let r = start;
    while (r < most && shoreAt(cx + Math.cos(a) * r, cz + Math.sin(a) * r) < 0) r += 2;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  });
}
