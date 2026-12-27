// Turns joints (where hips, elbows and hands are) into tables: for every boulder in every pose its place in metres and its turn in
// degrees about x, y and z, applied in the order y, x, z. Writes src/folk/poses.js.   node tools/make-poses.mjs
import { writeFile } from 'node:fs/promises';
import * as THREE from '../vendor/three/three.module.js';
import { KINDS } from './folk-joints.mjs';

const deg = 180 / Math.PI;
const V = (a) => new THREE.Vector3(...a);
const turnOf = ([p = 0, y = 0, r = 0]) => new THREE.Quaternion().setFromEuler(new THREE.Euler(p / deg, y / deg, r / deg, 'YXZ'));
/** Frame at a spot of its parent. */
const child = (parent, at, turn = [0, 0, 0]) => ({
  p: V(at).applyQuaternion(parent.q).add(parent.p),
  q: parent.q.clone().multiply(turnOf(turn)),
});
const row = ({ p, q }, scale = 1) => {
  const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
  return [...[p.x, p.y, p.z].map((v) => +(v * scale).toFixed(3)), ...[e.x, e.y, e.z].map((v) => Math.round(v * deg))].map((v) => v + 0);
};
/** A long stone between two points. Its front (-z) looks towards `front` as far as it can. */
function between(a, b, front = [0, 0, -1], slide = 0.5) {
  const up = b.clone().sub(a).normalize().negate(); // its top is at a
  const f = V(front);
  const z = f.clone().addScaledVector(up, -f.dot(up)).normalize().negate();
  const x = up.clone().cross(z).normalize();
  const m = new THREE.Matrix4().makeBasis(x, up, z);
  return { p: a.clone().lerp(b, slide), q: new THREE.Quaternion().setFromRotationMatrix(m) };
}
const mirror = (a) => a && [-a[0], a[1], a[2]];

function pose(kind, j) {
  if (j.stones) return kind.names.map((n) => j.stones[n] ?? kind.heapCore).map((r) => r.map((v, i) => (i < 3 ? +(v * (kind.scale ?? 1)).toFixed(3) : v)));
  const t = { ...kind.trunk, ...j.trunk };
  const hip = { p: V(j.hip), q: turnOf(j.hipTurn ?? []) };
  const chest = child(hip, t.chestAt, j.chestTurn);
  const head = child(chest, t.headAt, j.headTurn);
  const out = { hip, chest, hood: child(chest, t.hoodAt, [t.hoodTilt + (j.hoodTilt ?? 0), 0, j.hoodRoll ?? 0]) };
  out.brow = child(head, t.browAt, [j.look ?? 0, 0, 0]);
  out.jaw = child(head, t.jawAt, [j.gape ?? 0, 0, 0]);
  if (kind.extra) for (const [name, on, at, turn] of kind.extra) out[name] = child(out[on], at, turn);
  for (const [side, s] of [['R', 1], ['L', -1]]) {
    const own = (name) => (s < 0 ? j[`${name}L`] ?? mirror(j[name]) : j[name]);
    const shoulder = child(chest, [s * t.shoulderAt[0], t.shoulderAt[1], t.shoulderAt[2]]).p;
    const wrist = V(own('wrist'));
    const elbow = kind.names.includes(`fore${side}`) ? V(own('elbow')) : wrist;
    const outward = j.front ?? [0, 0, -1];
    if (kind.names.includes(`arm${side}`)) out[`arm${side}`] = between(shoulder, elbow, outward, t.armSlide ?? 0.5);
    if (kind.names.includes(`fore${side}`)) out[`fore${side}`] = between(elbow, wrist, outward, t.foreSlide ?? 0.52);
    // A hand is a flat stone: its fingers point along `point`, its palm looks along `palm`.
    const point = V(own('point') ?? wrist.clone().sub(elbow).toArray()).normalize();
    const palm = V(own('palm') ?? [-s, 0, 0]);
    const tip = wrist.clone().addScaledVector(point, t.hand);
    out[`hand${side}`] = between(wrist, tip, palm.toArray());
    const joint = child(hip, [s * t.legAt[0], t.legAt[1], t.legAt[2]]).p;
    const f = own('foot');
    const foot = { p: V(f), q: turnOf(s < 0 ? (j.footTurnL ?? [(j.footTurn ?? [0, 0, 0])[0], -(j.footTurn ?? [0, 0, 0])[1], -(j.footTurn ?? [0, 0, 0])[2]]) : j.footTurn ?? []) };
    out[`foot${side}`] = foot;
    const ankle = child(foot, t.ankle).p;
    if (kind.names.includes(`leg${side}`)) out[`leg${side}`] = between(joint, ankle, outward, 0.5);
  }
  // The light inside runs from the hip to the head.
  if (kind.names.includes('core')) out.core = between(chest.p.clone().lerp(head.p, 0.35), hip.p.clone().lerp(chest.p, 0.3), [0, 0, -1]);
  return kind.names.map((n) => row(out[n], kind.scale));
}

const text = [];
text.push(`// The stone folk in numbers: which boulders each kind is made of, and where they are in every pose. Made by tools/make-poses.mjs from
// the joints of the bodies; change them there, or change a number here.
//
// A row is [x, y, z, a, b, c]: the middle of a boulder in metres, with the being's feet on y = 0 and its face to -z, and its
// turn in degrees: first c about z, then a about x, then b about y ('YXZ', like the camera). Rows follow \`names\`.
`);
text.push('export const FOLK = {');
for (const [id, kind] of Object.entries(KINDS)) {
  text.push(`  ${id}: {`);
  text.push(`    names: [${kind.names.map((n) => `'${n}'`).join(', ')}],`);
  text.push(`    poses: {`);
  for (const [name, j] of Object.entries(kind.poses)) {
    const rows = pose(kind, j);
    rows.forEach((r, i) => { if (!r || r.length !== 6 || r.some((v) => !Number.isFinite(v))) throw new Error(`${id} ${name} ${kind.names[i]}: ${r}`); });
    text.push(`      ${name}: [${rows.map((r) => `[${r.join(', ')}]`).join(', ')}],`);
  }
  text.push('    },', '  },');
}
text.push('};', '');
await writeFile(new URL('../src/folk/poses.js', import.meta.url), text.join('\n'));
console.log('poses:', Object.entries(KINDS).map(([k, v]) => `${k} ${Object.keys(v.poses).length} x ${v.names.length} stones`).join(', '));
