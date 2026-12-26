// A small stand-in for the real world, so castles, plants, water and walking can be built and tested on their own.
// It offers the same functions and data as src/world/index.js, on a simple rolling valley about 600 m across.

import { GROUND, lin, PALETTE } from '../src/config.js';

const HALF = 9;

export function fakeWorld() {
  const riverX = (z) => 45 * Math.sin(z / 110);
  const riverY = (z) => 100 - z * 0.03; // flows towards +z (south)
  const lake = { x: -150, z: 60, rx: 70, rz: 48, level: riverY(60) - 0.6 };
  const channel = [];
  for (let z = -320; z <= 320; z += 6) channel.push({ x: riverX(z), z, y: riverY(z), half: HALF, depth: 0.9 });
  const stream = [];
  for (let i = 0; i <= 30; i++) {
    const t = i / 30;
    const x = 200 - t * (200 - riverX(-40));
    const z = -90 + t * 50 + 8 * Math.sin(t * 14);
    stream.push({ x, z, y: riverY(-40) + 16 * (1 - t) ** 1.3 + 0.05 * (1 - t), half: 2.6, depth: 0.45 });
  }

  const nearChannel = (pts, x, z) => {
    let best = 1e9;
    let at = pts[0];
    for (const p of pts) {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) {
        best = d;
        at = p;
      }
    }
    return [Math.sqrt(best), at];
  };
  const smooth = (a, b, v) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  const carve = (h, d, p) => {
    if (d > p.half + 26) return h;
    const bank = d < p.half ? p.y - p.depth * (1 - (d / p.half) ** 2 * 0.8) : p.y - 0.2 * p.depth + (d - p.half) * 0.45;
    return d < p.half + 5 ? bank : bank + (h - bank) * smooth(p.half + 5, p.half + 26, d);
  };

  const heightAt = (x, z) => {
    let h = riverY(z) + 5 + 3 * Math.sin(x / 37 + z / 61) + 2 * Math.sin(z / 29 - x / 83) + 40 * smooth(90, 280, Math.abs(x));
    const e = Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz);
    if (e < 1.5) h = lake.level + (e - 1) * 9 + (h - lake.level - (e - 1) * 9) * smooth(1.1, 1.5, e);
    const s = nearChannel(stream, x, z);
    h = carve(h, s[0], s[1]);
    const r = nearChannel(channel, x, z);
    return carve(h, r[0], r[1]);
  };
  const waterAt = (x, z) => {
    if (Math.hypot((x - lake.x) / lake.rx, (z - lake.z) / lake.rz) < 1.2) return lake.level;
    const r = nearChannel(channel, x, z);
    if (r[0] < r[1].half + 3) return r[1].y;
    const s = nearChannel(stream, x, z);
    if (s[0] < s[1].half + 2) return s[1].y;
    return -Infinity;
  };
  const normalAt = (x, z, out = [0, 1, 0]) => {
    const e = 0.5;
    const nx = heightAt(x - e, z) - heightAt(x + e, z);
    const nz = heightAt(x, z - e) - heightAt(x, z + e);
    const l = Math.hypot(nx, 2 * e, nz);
    out[0] = nx / l;
    out[1] = (2 * e) / l;
    out[2] = nz / l;
    return out;
  };
  const green = lin(PALETTE.grassLow);
  const shore = lin(PALETTE.sand);
  const groundAt = (x, z, out = {}) => {
    out.y = heightAt(x, z);
    out.normal = normalAt(x, z, out.normal);
    const wet = out.y < waterAt(x, z) + 0.6;
    out.kind = wet ? GROUND.shore : GROUND.grass;
    out.color = wet ? shore : green;
    return out;
  };

  // Woods on the slopes and a few trees by the river, in the same form as the real world.
  const trees = { count: 0, x: [], y: [], z: [], size: [], turn: [], kind: [], tint: [] };
  let seed = 11;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  for (let i = 0; i < 1500; i++) {
    const x = (rand() - 0.5) * 560;
    const z = (rand() - 0.5) * 560;
    const y = heightAt(x, z);
    if (y < waterAt(x, z) + 1 || Math.hypot(x, z) < 26) continue;
    if (Math.abs(x) < 110 && rand() > 0.12) continue;
    trees.x.push(x);
    trees.y.push(y);
    trees.z.push(z);
    trees.size.push(0.7 + rand() * 0.6);
    trees.turn.push(rand() * Math.PI * 2);
    trees.kind.push(Math.abs(x) > 150 ? (rand() < 0.6 ? 1 : 0) : rand() < 0.5 ? 2 : 3);
    trees.tint.push(rand());
    trees.count++;
  }
  const rocks = { count: 0, x: [], y: [], z: [], size: [], turn: [], tint: [] };
  for (let i = 0; i < 160; i++) {
    const x = (rand() - 0.5) * 400;
    const z = (rand() - 0.5) * 400;
    rocks.x.push(x);
    rocks.y.push(heightAt(x, z));
    rocks.z.push(z);
    rocks.size.push(0.3 + rand() ** 3 * 3);
    rocks.turn.push(rand() * Math.PI * 2);
    rocks.tint.push(rand());
    rocks.count++;
  }

  return {
    fake: true,
    size: 300,
    heightAt,
    normalAt,
    groundAt,
    waterAt,
    inside: (x, z) => Math.abs(x) < 290 && Math.abs(z) < 290,
    collidersNear: () => [],
    trees,
    farTrees: { count: 0, x: [], y: [], z: [], size: [], turn: [], kind: [], tint: [] },
    rocks,
    water: {
      channels: [
        { id: 'river', points: channel },
        { id: 'stream', points: stream },
      ],
      lakes: [{ level: lake.level, outline: Array.from({ length: 72 }, (_, i) => {
        const a = (i / 72) * Math.PI * 2;
        return [lake.x + Math.cos(a) * lake.rx, lake.z + Math.sin(a) * lake.rz];
      }) }],
      falls: [{ x: 214, z: -98, top: stream[0].y + 34, bottom: stream[0].y, dir: [-0.98, 0.17], width: 6 }],
    },
  };
}
