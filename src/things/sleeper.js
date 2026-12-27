// The small one of the stone folk that has come in through the gate of the lake castle and gone to sleep there, once the light
// burns again, with Pip's hat on. It does not move any more, so it is one shape. Nothing here needs a browser.

import { bodyOf, STONE } from '../folk/bodies.js';
import { NAMES, POSES, quaternion } from '../folk/motion.js';
import { cross } from '../plants/shape.js';
import { hatShape } from './person.js';

/** What is different from how they sit by a fire, as in poses.js: the head has sunk, and the hands lie in the lap. */
const ASLEEP = {
  hood: [-0.007, 0.415, 0.12, -38, -2, 4], brow: [-0.02, 0.462, -0.2, -26, 6, 7], jaw: [-0.012, 0.352, -0.158, -26, 6, 7],
  armR: [0.215, 0.262, -0.09, 24, 16, 14], armL: [-0.215, 0.258, -0.085, 22, -14, -14],
  handR: [0.105, 0.155, -0.262, -78, 30, 0], handL: [-0.105, 0.15, -0.268, -80, -34, 0],
};
const HAT = { at: [-0.028, 0.49, -0.185], turn: [-24, 8, 10], size: 1.22 };

const turned = ([x, y, z, w], v) => {
  const t = cross([x, y, z], v).map((c, i) => c + w * v[i]);
  return cross([x, y, z], t).map((c, i) => v[i] + 2 * c);
};

/** { position, normal, color }, sitting on the ground at 0 and facing -z. */
export function sleeperShape() {
  const names = NAMES.small;
  const pose = POSES.small.sit.map((b, i) => (ASLEEP[names[i]] ? { at: ASLEEP[names[i]].slice(0, 3), turn: quaternion(...ASLEEP[names[i]].slice(3)) } : b));
  const body = bodyOf('small', names);
  const out = { position: [], normal: [], color: [] };
  const put = (from, i, { at, turn }, size, paint) => {
    out.position.push(...turned(turn, from.position.slice(i * 3, i * 3 + 3).map((v) => v * size)).map((v, k) => v + at[k]));
    out.normal.push(...turned(turn, from.normal.slice(i * 3, i * 3 + 3)));
    out.color.push(...from.color.slice(i * 3, i * 3 + 3).map((v, k) => v * paint[k]));
  };
  for (let i = 0; i < body.position.length / 3; i++) {
    const [boulder, own] = [body.stone[i * 2], body.stone[i * 2 + 1]];
    if (own < 2) put(body, i, pose[boulder], 1, own ? STONE.slope : [1, 1, 1]); // the light inside has gone out
  }
  const hat = hatShape();
  const on = { at: HAT.at, turn: quaternion(...HAT.turn) };
  for (let i = 0; i < hat.part.length; i++) put(hat, i, on, HAT.size, [1, 1, 1]);
  return out;
}
