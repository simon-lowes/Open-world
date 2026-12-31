// The joints of the stone folk, in metres. x is their right, y up, and they face -z. Only the right side is given where both sides match.
const man = {
  names: ['hood', 'chest', 'hip', 'brow', 'jaw', 'armR', 'armL', 'foreR', 'foreL', 'handR', 'handL', 'legR', 'legL', 'footR', 'footL', 'bitA', 'bitB', 'core'],
  heapCore: [0.05, 0.3, -0.1, 84, 40, 0],
  trunk: {
    chestAt: [0, 0.44, -0.12], headAt: [0.02, 0.27, -0.33], hoodAt: [0.02, 0.33, 0.13], hoodTilt: -40,
    browAt: [0, 0.09, 0], jawAt: [0.01, -0.13, 0.03], shoulderAt: [0.53, 0.13, -0.02], legAt: [0.21, -0.12, 0], ankle: [0, 0.08, 0.05], hand: 0.3,
  },
  // Two loose stones that belong to no limb: on the left shoulder and at the right flank.
  extra: [['bitA', 'chest', [-0.42, 0.37, -0.06], [10, 30, 20]], ['bitB', 'hip', [0.35, 0.16, 0.06], [0, 20, 10]]],
  poses: {
    // A heap of stones. The slab from its back lies on top, with its moss up.
    asleep: { stones: {
      hood: [0.1, 0.5, 0.05, -64, 24, 10], chest: [0.08, 0.27, 0.3, 74, 16, 6], hip: [-0.5, 0.17, 0.26, 10, 40, -10],
      brow: [0.12, 0.14, -0.62, -6, 28, 6], jaw: [-0.27, 0.08, -0.66, 0, 70, 0],
      armR: [0.72, 0.14, 0.0, 84, 24, 0], armL: [-0.6, 0.15, -0.26, 80, -34, 0],
      foreR: [0.62, 0.17, 0.52, 80, 60, 10], foreL: [-0.24, 0.17, -0.36, 82, 66, 0],
      handR: [0.52, 0.11, -0.46, 74, -34, 0], handL: [-0.93, 0.1, 0.02, 76, 14, 0],
      legR: [0.2, 0.17, 0.8, 86, 80, 0], legL: [-0.24, 0.17, 0.74, 84, -60, 0], footR: [0.98, 0.09, 0.3, 0, 60, 4], footL: [-0.74, 0.09, 0.62, 0, -24, 0],
      bitA: [0.86, 0.08, -0.4, 0, 40, 0], bitB: [-0.6, 0.07, -0.72, 10, 0, 0],
    } },
    // Cold: it hugs itself.
    cold: {
      hip: [0, 0.55, 0.1], hipTurn: [-4, 0, 0], chestTurn: [-24, 0, 2], headTurn: [6, 0, 0], look: -8, hoodTilt: -4,
      elbow: [0.6, 0.76, -0.24], elbowL: [-0.62, 0.72, -0.18], wrist: [0.16, 0.96, -0.6], wristL: [-0.12, 0.78, -0.58], point: [-1, 0.16, 0.12], pointL: [1, 0.05, 0.1], palm: [0, 0, 1],
      foot: [0.25, 0.1, 0.02], footTurn: [0, -8, 0],
    },
    // On its knuckles, bent under the boulder on its back.
    stand: {
      hip: [0, 0.6, 0.3], hipTurn: [-16, 0, 0], chestTurn: [-28, 0, 2], headTurn: [36, 0, 0], hoodTilt: 18, hoodRoll: -3, trunk: { headAt: [0.02, 0.42, -0.27] },
      elbow: [0.76, 0.74, -0.2], elbowL: [-0.77, 0.72, -0.1], wrist: [0.68, 0.37, -0.42], wristL: [-0.7, 0.36, -0.28], point: [-0.05, -1, -0.2], palm: [-0.3, 0, 1],
      foot: [0.29, 0.1, 0.18], footL: [-0.28, 0.1, 0.34], footTurn: [0, -14, 0],
    },
    // It has felt your warmth, and holds out a hand for it.
    reach: {
      hip: [0, 0.58, 0.26], hipTurn: [-14, 0, 0], chestTurn: [-24, 12, 6], headTurn: [34, -12, -4], gape: 8, hoodTilt: 14, trunk: { headAt: [0.02, 0.42, -0.27] },
      elbow: [0.62, 0.86, -0.5], wrist: [0.4, 0.96, -0.9], point: [-0.1, 0.12, -1], palm: [-0.2, 1, 0],
      elbowL: [-0.78, 0.7, -0.14], wristL: [-0.7, 0.36, -0.36], pointL: [0.05, -1, -0.2], palmL: [0.3, 0, 1],
      foot: [0.29, 0.1, 0.28], footTurn: [0, -8, 0], footL: [-0.27, 0.1, 0.1],
    },
    // On the way up to a blow, and down again: arms out in front.
    lift: {
      hip: [0, 0.6, 0.2], hipTurn: [-6, 0, 0], chestTurn: [-12, 0, 1], headTurn: [14, 0, 0], hoodTilt: 10,
      elbow: [0.7, 1.12, -0.46], wrist: [0.44, 1.2, -0.84], point: [-0.25, 0.1, -1], palm: [-0.6, -0.8, 0],
      foot: [0.31, 0.1, 0.1], footTurn: [0, -16, 0], footL: [-0.31, 0.1, 0.2],
    },
    // About to strike: both fists together, high above its head.
    raise: {
      hip: [0, 0.58, 0.08], hipTurn: [8, 0, 0], chestTurn: [6, 0, 0], headTurn: [-10, 0, 0], gape: 10, hoodTilt: 4,
      elbow: [0.6, 1.48, -0.2], wrist: [0.12, 1.84, -0.12], wristL: [-0.1, 1.86, 0.08], point: [-0.12, 1, 0.06], pointL: [0.12, 1, 0.06], palm: [0, 0, 1], palmL: [0, 0, -1],
      foot: [0.32, 0.1, 0.0], footTurn: [0, -18, 0],
    },
    // The blow has landed.
    strike: {
      hip: [0, 0.52, 0.02], hipTurn: [-22, 0, 0], chestTurn: [-32, 0, 0], headTurn: [34, 0, 0], gape: 0,
      elbow: [0.48, 0.62, -0.74], wrist: [0.18, 0.34, -1.04], point: [-0.1, -0.7, -0.6], palm: [-1, 0, 0],
      foot: [0.3, 0.1, -0.2], footTurn: [0, -8, 0], footL: [-0.3, 0.1, 0.24],
    },
    // Struck: thrown back.
    hurt: {
      hip: [0, 0.58, 0.16], hipTurn: [12, 6, 0], chestTurn: [6, 10, -8], headTurn: [16, -14, 8], gape: 14, hoodTilt: 16, hoodRoll: 8,
      elbow: [0.82, 0.96, 0.12], wrist: [1.0, 0.72, -0.12], elbowL: [-0.8, 1.02, 0.02], wristL: [-0.98, 0.9, -0.3], point: [0.4, -0.6, -0.6], palm: [-0.4, 0, -1],
      foot: [0.29, 0.1, 0.12], footTurn: [0, -14, 0], footL: [-0.29, 0.1, -0.1],
    },
    // By a fire, with its palms to the warmth.
    sit: {
      hip: [0, 0.2, 0.2], hipTurn: [4, 0, 0], chestTurn: [-16, 0, 2], headTurn: [10, 0, 0], hoodTilt: 2, trunk: { legAt: [0.21, -0.02, -0.2] },
      elbow: [0.6, 0.6, -0.42], wrist: [0.42, 0.84, -0.86], point: [0, 0.92, -0.4], palm: [0, -0.4, -1],
      foot: [0.34, 0.16, -0.72], footTurn: [58, -18, 0],
    },
  },
};

// Knee-high, on all fours like a hare. No legs or elbows: one stone for each arm, hand and foot.
const small = {
  names: ['hood', 'chest', 'brow', 'jaw', 'armR', 'armL', 'handR', 'handL', 'footR', 'footL', 'core'],
  heapCore: [0, 0.12, 0, 84, 40, 0],
  trunk: {
    chestAt: [0, 0.15, -0.07], headAt: [0, 0.18, -0.19], hoodAt: [0, 0.14, 0.12], hoodTilt: -20,
    browAt: [0, 0.045, 0], jawAt: [0, -0.07, 0.015], shoulderAt: [0.22, 0.03, -0.06], legAt: [0.13, -0.05, 0], ankle: [0, 0.05, 0.02], hand: 0.16,
  },
  poses: {
    asleep: { stones: {
      hood: [0.02, 0.23, 0.02, -72, 20, 8], chest: [0.05, 0.14, 0.2, 70, 24, 0], brow: [0.02, 0.09, -0.32, -8, 20, 4], jaw: [-0.2, 0.05, -0.26, 0, 60, 0],
      armR: [0.33, 0.08, 0.05, 86, 30, 0], armL: [-0.3, 0.08, 0.1, 84, -30, 0], handR: [0.27, 0.06, -0.2, 80, -20, 0], handL: [-0.38, 0.06, -0.1, 78, 40, 0],
      footR: [0.32, 0.06, 0.32, 0, 60, 4], footL: [-0.2, 0.06, 0.38, 0, -24, 0],
    } },
    // Sits up and hugs itself.
    cold: {
      hip: [0, 0.2, 0.06], chestTurn: [-10, 0, 3], headTurn: [2, 0, 0], look: -6, hoodTilt: -14,
      wrist: [0.12, 0.33, -0.27], wristL: [-0.09, 0.26, -0.27], point: [-1, 0.1, 0.1], pointL: [1, 0.05, 0.1], palm: [0, 0, 1], foot: [0.15, 0.065, -0.04], footTurn: [0, -14, 0],
    },
    stand: {
      hip: [0, 0.25, 0.17], hipTurn: [-16, 0, 0], chestTurn: [-28, 0, 3], headTurn: [40, 0, 0], hoodTilt: -4, hoodRoll: -4,
      wrist: [0.25, 0.13, -0.19], wristL: [-0.24, 0.13, -0.13], point: [0.05, -0.32, -1], palm: [0, -1, 0.3], foot: [0.19, 0.065, 0.22], footTurn: [0, -20, 0],
    },
    // Up on its feet to see you, one hand held out.
    reach: {
      hip: [0, 0.21, 0.08], chestTurn: [-6, 0, 2], headTurn: [16, 0, 0], gape: 10, hoodTilt: -8,
      wrist: [0.2, 0.42, -0.38], point: [0, 0.2, -1], palm: [0, 1, 0.1], wristL: [-0.28, 0.25, -0.1], pointL: [-0.1, -0.8, -0.5], palmL: [1, 0, 0], foot: [0.15, 0.065, 0.02], footTurn: [0, -14, 0], footL: [-0.15, 0.065, 0.12],
    },
    lift: {
      hip: [0, 0.24, 0.14], hipTurn: [-4, 0, 0], chestTurn: [-10, 0, 0], headTurn: [18, 0, 0], hoodTilt: -6,
      wrist: [0.3, 0.4, -0.2], point: [0.2, 0.5, -0.8], palm: [-0.3, -0.7, -0.6], foot: [0.17, 0.065, 0.12], footTurn: [0, -16, 0],
    },
    // About to leap: as tall as it can be, hands up.
    raise: {
      hip: [0, 0.22, 0.1], hipTurn: [8, 0, 0], chestTurn: [10, 0, 0], headTurn: [-4, 0, 0], gape: 16, hoodTilt: 0,
      wrist: [0.32, 0.6, 0.0], point: [0.2, 1, 0.1], palm: [-0.2, 0, -1], foot: [0.18, 0.065, 0.06], footTurn: [0, -20, 0],
    },
    // It has thrown itself at your shins.
    strike: {
      hip: [0, 0.3, 0.1], hipTurn: [-40, 0, 0], chestTurn: [-30, 0, 0], headTurn: [44, 0, 0], hoodTilt: 0,
      wrist: [0.18, 0.32, -0.42], point: [-0.1, -0.1, -1], palm: [0, -1, 0], foot: [0.16, 0.2, 0.42], footTurn: [-50, -10, 0],
    },
    hurt: {
      hip: [0, 0.26, 0.2], hipTurn: [26, 10, 0], chestTurn: [16, 12, -10], headTurn: [10, -16, 10], gape: 20, hoodTilt: 14, hoodRoll: 10,
      wrist: [0.42, 0.44, -0.08], point: [1, 0.3, -0.3], palm: [0, 0, -1], wristL: [-0.38, 0.52, -0.1], pointL: [-0.7, 0.8, 0], palmL: [0, 0, -1], foot: [0.2, 0.12, -0.12], footTurn: [30, -18, 0], footL: [-0.17, 0.07, 0.1],
    },
    sit: {
      hip: [0, 0.13, 0.08], hipTurn: [6, 0, 0], chestTurn: [-8, 0, 3], headTurn: [6, 0, 0], hoodTilt: -10,
      wrist: [0.2, 0.4, -0.38], point: [0, 0.95, -0.35], palm: [0, -0.35, -1], foot: [0.17, 0.09, -0.24], footTurn: [54, -16, 0],
    },
  },
};

// The one from the waterfall: the same joints, much larger, with a young tree on its back.
const big = {
  ...man,
  scale: 1.75,
  poses: {
    ...man.poses,
    asleep: { stones: {
      ...man.poses.asleep.stones,
      hood: [0.06, 0.42, 0.02, -78, 20, 6], brow: [0.1, 0.16, -0.72, -6, 28, 6],
    } },
  },
};

// Upright guardian with broad flat slabs for forearms and hands, held across its chest until it raises them to strike.
const ward = {
  ...man,
  scale: 1.15,
  poses: {
    ...man.poses,
    cold: {
      hip: [0, 0.56, 0.08], hipTurn: [-4, 0, 0], chestTurn: [-14, 0, 2], headTurn: [8, 0, 0], look: -6, hoodTilt: -4,
      elbow: [0.58, 0.8, -0.28], elbowL: [-0.58, 0.8, -0.28], wrist: [0.18, 1.0, -0.5], wristL: [-0.18, 1.0, -0.5],
      point: [-0.3, 0.9, -0.1], palm: [0, 0, -1],
      foot: [0.26, 0.1, 0.04], footTurn: [0, -10, 0],
    },
    stand: {
      hip: [0, 0.58, 0.12], hipTurn: [-8, 0, 0], chestTurn: [-14, 0, 1], headTurn: [16, 0, 0], hoodTilt: 8, hoodRoll: -2,
      elbow: [0.62, 0.84, -0.32], elbowL: [-0.62, 0.84, -0.32], wrist: [0.22, 1.04, -0.52], wristL: [-0.22, 1.04, -0.52],
      point: [-0.25, 0.92, -0.1], palm: [0, 0, -1],
      foot: [0.28, 0.1, 0.06], footL: [-0.28, 0.1, 0.18], footTurn: [0, -12, 0],
    },
  },
};

// From deep mountain shade: taller than the waterfall giant, frost-split and angular.
const elder = {
  ...man,
  scale: 2.0,
  poses: {
    ...man.poses,
    asleep: { stones: {
      ...man.poses.asleep.stones,
      hood: [0.06, 0.42, 0.02, -78, 20, 6], brow: [0.1, 0.16, -0.72, -6, 28, 6],
    } },
  },
};

export const KINDS = { man, small, ward, big, elder };
