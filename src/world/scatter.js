// Decides where woods grow and where rocks lie.

import { TREE_KINDS } from '../config.js';
import { CASTLES, CLEARINGS, FINDS, inCastle, LEDGE, LEDGE_PINES, LEDGE_ROCKS, LEVELS, outside, PEAK, PLACES } from '../layout.js';
import { clamp, fbm, hash, lerp, noise, smooth } from './noise.js';

/** Returns a function that says how wooded a spot is, from 0 (open) to 1 (dense). */
export function createWoods(valley) {
  return (x, z) => {
    const out = valley.edge(x, z);
    if (out > 60) return 0;
    // Dense along the foot of the valley walls, in patches on the floor, open down the middle.
    const sides = smooth(-330, -120, out + 90 * noise(x / 170 + 9, z / 170)) * 0.95;
    const patches = smooth(0.1, 0.32, fbm(x / 340 + 20, z / 340 + 3, 3) + 0.04);
    const middle = 1 - 0.85 * Math.exp(-(((x - 60 - 0.06 * z) / 190) ** 2)) * smooth(-900, -500, z);
    let wood = Math.max(sides, patches * middle);

    // Open meadow between the ledge and the first castle, so the view starts right below your feet.
    wood *= 1 - smooth(1010, 1090, z) * smooth(210, 110, Math.abs(x - 40) + 45 * noise(x / 70, z / 70));
    for (const c of LEVELS) wood *= smooth(c.radius + 12, c.radius + 75, Math.hypot(x - c.x, z - c.z));
    for (const [cx, cz, radius] of CLEARINGS) wood *= smooth(0.9 * radius, 1.3 * radius, Math.hypot(x - cx, z - cz));
    wood *= smooth(26, 60, Math.hypot(x - LEDGE.x, z - LEDGE.z));
    const peak = Math.hypot(x - PEAK.x, z - PEAK.z);
    wood *= lerp(smooth(0.35, 0.75, peak / PEAK.radius), 1, smooth(0.8, 1.1, peak / PEAK.radius));
    wood *= smooth(42, 110, Math.hypot(x - 555, z + 1570));
    if (z < -1500) wood *= 0.58;
    return wood;
  };
}

/** Is this spot within `room` metres of the level ground around a castle or a ruin, or `clear` metres from where the player may appear? */
const taken = (x, z, room, clear) =>
  LEVELS.some((c) => Math.hypot(x - c.x, z - c.z) < c.radius + room) ||
  PLACES.some((p) => Math.hypot(p.x - x, p.z - z) < clear);

/** Would a tree with its top here stand in front of the opening view? */
function blocksView(x, z, top) {
  const ahead = LEDGE.z - z;
  if (ahead < -4) return false;
  const away = Math.hypot(x - LEDGE.x, ahead);
  const aside = Math.abs(Math.atan2(x - LEDGE.x, ahead)); // 0 is straight ahead
  if (away > 700) return false;
  return top > LEDGE.y - away * lerp(0.36, 0.08, smooth(0.35, 0.78, aside));
}

/** A growing list of things with a place, size and turn, stored as plain columns of numbers. */
class List {
  constructor(columns, room) {
    this.count = 0;
    this.columns = columns;
    for (const [name, Type] of Object.entries(columns)) this[name] = new Type(room);
  }

  add(values) {
    if (this.count === this.x.length) return;
    for (const name in values) this[name][this.count] = values[name];
    this.count++;
  }

  trim() {
    for (const name of Object.keys(this.columns)) this[name] = this[name].slice(0, this.count);
    delete this.columns;
    return this;
  }
}

const TREE = { x: Float32Array, y: Float32Array, z: Float32Array, size: Float32Array, turn: Float32Array, kind: Uint8Array, tint: Float32Array };
const ROCK = { x: Float32Array, y: Float32Array, z: Float32Array, size: Float32Array, turn: Float32Array, tint: Float32Array };
const [PINE, FIR, OAK, BIRCH] = TREE_KINDS.map((_, i) => i);

export function plantTrees(valley, woods, land) {
  const trees = new List(TREE, 32000);
  const far = new List(TREE, 12000);
  const plant = (x, z, size, kind) => trees.add({ x, y: land.heightAt(x, z) - 0.2, z, size, turn: x, kind, tint: 0.7 });
  for (const [x, z, size] of LEDGE_PINES) plant(x, z, size, PINE);
  for (const c of [...CASTLES, ...FINDS]) {
    for (const [right, front, size, kind = 'oak'] of c.trees ?? []) plant(...inCastle(c, right, front), size, TREE_KINDS.findIndex((k) => k.id === kind));
  }
  const step = 9;
  for (let j = -275; j < 170; j++) {
    for (let i = -132; i < 132; i++) {
      const x = (i + 0.12 + 0.76 * hash(i, j)) * step;
      const z = (j + 0.12 + 0.76 * hash(j, i + 999)) * step;
      const out = valley.edge(x, z);
      const chance = hash(i + 7000, j + 333);
      if (out > -3) continue;
      if (CLEARINGS.some(([cx, cz, radius]) => Math.hypot(x - cx, z - cz) < radius)) continue; // not even a lone tree
      const wood = woods(x, z);
      const wet = valley.toWater(x, z);
      const byWater = smooth(34, 8, wet);
      if (chance > Math.max(wood * 0.92, 0.008 + 0.075 * byWater)) continue;
      if (wet < 3.5 || valley.toTrail(x, z) < 2.6 || taken(x, z, 6, 12) || FINDS.some((f) => outside(f, x, z) < f.glade)) continue;
      const t = land.find(x, z);
      const up = land.normals[t * 3 + 1];
      if (up < 0.74) continue; // too steep
      const y = land.heightOn(t, x, z);

      // Firs and pines on high and shaded ground, broadleaf trees low down and near water, in groves of one mind.
      const grove = noise(x / 150 + 60, z / 150);
      const cool = smooth(-260, -60, out) * 0.7 + smooth(150, 260, y) * 0.5 + 0.45 * smooth(-1450, -1650, z) - byWater * 0.6 + 0.9 * grove + 0.35 * (hash(i, j + 5555) - 0.5);
      const pick = hash(i + 31, j + 77);
      const kind = cool > 0.42 ? (pick < 0.78 ? FIR : PINE) : cool > 0.08 ? (pick < 0.62 ? PINE : pick < 0.8 ? FIR : BIRCH) : pick < 0.55 ? OAK : BIRCH;
      const alone = wood < 0.25;
      const size = lerp(alone ? 0.85 : 0.8, alone ? 1.35 : 1.4, hash(i + 8, j + 80) ** 1.2) * (0.92 + 0.16 * wood) * lerp(1, 0.82, smooth(-1480, -1720, z));
      if (blocksView(x, z, y + TREE_KINDS[kind].height * size)) continue;
      trees.add({
        x,
        y: y - 0.25 - 0.8 * (1 - up),
        z,
        size,
        turn: hash(i + 1, j + 2) * Math.PI * 2,
        kind,
        tint: clamp(0.5 * hash(i + 3, j + 4) + 0.5 * (0.5 + 0.9 * noise(x / 120 + 8, z / 120)), 0, 1),
      });
    }
  }

  // Trees on the slopes above the cliffs. Nobody can get there, so they are only ever seen from a distance.
  const wide = 21;
  for (let j = -128; j < 86; j++) {
    for (let i = -70; i < 70; i++) {
      const x = (i + hash(i, j + 40000)) * wide;
      const z = (j + hash(j, i + 40000)) * wide;
      const out = valley.edge(x, z) - valley.cliff(x, z).wide;
      if (out < 10 || out > 400 || hash(i + 5, j + 41000) > lerp(0.95, 0.35, out / 400)) continue;
      if (valley.toWater(x, z) < 34) continue; // the gorge where the river leaves
      const t = land.find(x, z);
      const y = land.heightOn(t, x, z);
      if (land.normals[t * 3 + 1] < 0.72 || y > 620) continue;
      far.add({ x, y: y - 0.6, z, size: 1 + 0.6 * hash(i, j + 42000), turn: hash(i, j + 43000) * 6.28, kind: hash(i, j + 44000) < 0.8 ? FIR : PINE, tint: hash(i, j + 45000) });
    }
  }
  return { trees: trees.trim(), farTrees: far.trim() };
}

export function layRocks(valley, land) {
  const rocks = new List(ROCK, 3000);
  const lay = (x, z, size) => rocks.add({ x, y: land.heightAt(x, z), z, size, turn: x * 7, tint: 0.5 });
  for (const [x, z, size] of LEDGE_ROCKS) lay(x, z, size);
  for (const f of FINDS) for (const [right, front, size] of f.rocks ?? []) lay(...inCastle(f, right, front), size);
  const step = 13;
  for (let j = -192; j < 116; j++) {
    for (let i = -92; i < 92; i++) {
      const x = (i + hash(i, j + 50000)) * step;
      const z = (j + hash(j, i + 50000)) * step;
      const out = valley.edge(x, z);
      if (out > -2 || valley.toTrail(x, z) < 2.5) continue;
      if (taken(x, z, 1, 9) || FINDS.some((f) => outside(f, x, z) < 1)) continue;
      const wet = valley.toWater(x, z);
      if (wet < -1.5) continue;
      const scree = smooth(-75, -5, out);
      const chance = 0.02 + 0.42 * scree + 0.16 * smooth(16, 2, wet) + 0.2 * smooth(PEAK.radius, 60, Math.hypot(x - PEAK.x, z - PEAK.z));
      if (hash(i + 9, j + 51000) > chance) continue;
      const big = hash(i, j + 52000);
      const size = 0.35 + 1.1 * big ** 3 + 3.4 * scree * big ** 5 + (big > 0.985 ? 1.6 : 0);
      rocks.add({ x, y: land.heightAt(x, z), z, size, turn: hash(i, j + 53000) * 6.28, tint: hash(i, j + 54000) });
    }
  }
  return rocks.trim();
}
