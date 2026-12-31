// Where everything stands. This is the map: change numbers here to move things.
// Units are metres. x points east, y up, z south. The opening view looks north along -z.

/** Where the player starts: the tip of a rocky ledge at the south end of the valley. */
export const LEDGE = { x: 0, z: 1430, y: 250, yaw: 0, pitch: -0.07 };

/**
 * The three castles. The land is level at height `y` for `radius` metres around each one.
 * `gate` is the direction the main gate faces, as [x, z]. It is shut, unless the castle is `open`.
 * `yard` is the outline of the ground that people have trodden bare inside, and `trees` are the trees that stand there,
 * with their size. Both are given as spots for inCastle() below.
 */
export const CASTLES = [
  {
    id: 'near', label: 'Near castle', x: 170, z: 980, y: 165, gate: [-0.353, 0.935], radius: 56, height: 60, open: true,
    yard: [
      [-2, 39], [-4.2, 34.5], [-4.2, 18.4], [-7.6, 19.6], [-12, 22], [-18.6, 20.4], [-24, 17.4], [-29.6, 17], [-31, 13], [-25.5, 11.6],
      [-22.6, 9.6], [-17.5, 6], [-12.5, 4], [-4, 2], [1.5, 1.2], [5.4, -2.6], [6.2, -12], [6.4, -21], [7.6, -28], [8.8, -33.5],
      [12.6, -33.7], [12.8, -28], [10.6, -20], [11, -11], [11.6, 0], [10.6, 6.5], [12.5, 9], [20.6, 10.4], [22.6, 12], [25.6, 13.8],
      [25, 17.6], [14.6, 17.8], [12.6, 19.4], [8.4, 18.2], [4.2, 18.4], [4.2, 34.5], [2, 39],
    ],
    trees: [[6.5, 4, 0.74], [-16.5, -29, 0.56]],
  },
  {
    id: 'lake', label: 'Lake castle', x: -330, z: 290, y: 116, gate: [0.985, -0.174], radius: 54, height: 82, open: true,
    yard: [
      [-2.2, 46], [-4.3, 42], [-4.3, 13.4], [-9.6, 11.9], [-10.6, 8.6], [-9.6, 5.4], [-2.6, 4.4], [-2.6, -28.6], [-8, -30.6], [-12, -33],
      [-10.4, -35.6], [-4, -37], [9, -33.6], [19, -30.2], [25, -26], [28.4, -19], [32.4, -8], [34.6, -2.5], [35.6, 4], [32.4, 12], [28.6, 20],
      [24.6, 27.6], [19, 30.6], [7, 33.2], [6.2, 26], [4.3, 26], [4.3, 42], [2.2, 46],
    ],
    trees: [[9.4, -26, 0.6]],
  },
  { id: 'high', label: 'High castle', x: 230, z: -870, y: 236, gate: [-0.1, 0.995], radius: 64, height: 104, open: true },
  {
    id: 'watch', label: 'Watch castle', x: 440, z: -2160, y: 260, gate: [0.96, 0.28], radius: 51, height: 52, open: true,
    yard: [
      [-2.2, 34], [-3.8, 28], [-3.8, 16], [-7.2, 13.5], [-7.2, 3.2], [-6.8, -0.5], [-6.8, -12.5], [-4.5, -18.5],
      [8.5, -19.5], [14.5, -18.5], [14.5, -14.5], [7.8, -10.5], [7.6, -2.5], [7.4, 7.5], [6.6, 13.5], [3.8, 16], [3.8, 28], [2.2, 34],
    ],
    trees: [[6.4, -14.2, 0.62, 'pine']],
  },
];

/** Where in the world a spot in a castle is: x metres to the right of its middle and z metres towards its gate. */
export function inCastle({ x, z, gate }, right, front) {
  const [sin, cos] = gate.map((v) => v / Math.hypot(...gate));
  return [x + right * cos + front * sin, z - right * sin + front * cos];
}

/**
 * Things to find between the castles. Each has a middle and a front that faces along `gate`, like a castle, so that
 * inCastle() works here too. Rocks and animals keep out of the ground it takes up: `size` is half the width and half the
 * length of that. Trees stay `glade` metres away from it, so that people see it from afar. The menu puts people at `visit`.
 * One that comes `later` is only in the menu once people have been there.
 * One that `carries` a path has no path on the ground below it. One with a `radius` stands on level ground, like a castle.
 * All may have `trees` and `rocks` put down by hand, as [right, front, size].
 */
export const FINDS = [
  // Where the keeper of the light sits by a small fire: beside the first way down, at the edge of the drop, with the whole valley behind.
  { id: 'camp', label: 'The keeper’s fire', x: 48.5, z: 1215, y: 187, gate: [0.17, 0.985], size: [3.4, 3.4], glade: 7, visit: [2, 6], radius: 4.5, later: true },
  // Over the river on the way from the near castle to the lake. It points straight at the high castle.
  { id: 'bridge', label: 'The bridge', x: 34.25, z: 759, y: 102, gate: [-0.119, 0.993], size: [2.9, 27.5], glade: 16, visit: [22, 34], carries: true },
  // On a knoll beside the long way to the high castle. Its back wall looks straight at that castle.
  { id: 'ruins', label: 'The ruined hall', x: 318, z: -128, y: 137.5, gate: [0.118, 0.993], size: [9.5, 17.5], glade: 26, visit: [-14, 22], radius: 20, trees: [[3.7, 3.4, 0.62, 'birch']] },
  // Up the stream that the same way wades through. Its middle is where the water leaves the rock, to `drop` into a pool that
  // lies at `y`. `lip` is half the width of the water there. The step of rock is shaped in src/world/step.js.
  { id: 'waterfall', label: 'The waterfall', x: 452, z: -452, y: 144.4, gate: [-1, -0.06], drop: 12, lip: 2.8, size: [9, 14], glade: 24, visit: [10, 34],
    trees: [[9.6, -6.5, 0.8, 'pine'], [13.5, -8.5, 1.05, 'pine'], [-10.8, -8.8, 0.95, 'pine'], [19, -4.8, 0.9, 'birch'], [-17, -11, 0.85, 'birch'], [27, -9, 1.1, 'pine']],
    rocks: [[4.1, -0.9, 0.95], [-4.2, -0.7, 1.05], [5.2, 12.8, 0.85], [-5, 13.4, 1.15], [3.6, 15.3, 0.55], [-7.4, 9.9, 0.6], [15.5, 12.8, 1.7], [18.6, 14.6, 0.9], [-13.2, 9.6, 0.9], [24, 12.5, 1.3], [31.5, 13.5, 2]] },
  // Over the mountain pass trail, framing both valleys.
  { id: 'arch', label: 'The pass arch', x: 555, z: -1555, y: 268, gate: [-0.167, 0.986], size: [6.8, 4.6], glade: 24, visit: [-3, 18], radius: 9, carries: true },
  // An old ring of standing quarry stones at the head of the alpine basin beyond the tarn.
  { id: 'ring', label: 'The standing stones', x: 590, z: -2320, y: 262, gate: [-0.24, 0.97], size: [11.5, 11.5], glade: 26, visit: [4, 22], radius: 16 },
];

/** Clearings in the woods, as [x, z, radius]. Across these, people on the path see the ruined hall, and the waterfall. */
export const CLEARINGS = [[322, -204, 27], [237, -86, 18], [428, -487, 17]];

/**
 * Small things along the ways, that need no level ground.
 * `fires` are rings of stones with a cold hearth, at x, z. People who have fallen wake beside them, looking along `look`.
 * `cairns` are little piles of flat stones out in the open, as [x, z], each for a warm stone on top.
 */
export const WAYSIDE = {
  fires: [
    { id: 'bridge', x: 24, z: 806, look: [0.21, -0.98] },
    { id: 'ruins', x: 324.2, z: -109.6, look: [-0.4, -0.92] },
    { id: 'waterfall', x: 372, z: -406, look: [0.87, -0.5] },
    { id: 'high', x: 229.2, z: -811.8, look: [-0.1, -0.995] },
    { id: 'pass', x: 542, z: -1576, look: [0.42, -0.91] },
  ],
  cairns: [[17.4, 688.6], [-99, 351], [269.8, -721.6], [-640, -420], [578, -1555], [524, -2085]],
};

/** Spots with short grass and no reeds, as [x, z, radius]: around hearths and piles, where somebody practises, and over a stone in the river. */
export const OPEN = [
  [48.5, 1215, 5], [52, 1205.5, 7], [37.6, 773, 7],
  ...WAYSIDE.fires.map(({ x, z }) => [x, z, 3.5]),
  ...WAYSIDE.cairns.map(([x, z]) => [x, z, 2.5]),
];

/** Everything that stands on level ground of its own. */
export const LEVELS = [...CASTLES, ...FINDS.filter((f) => f.radius)];

/** How far a spot lies outside the ground that a find takes up, in metres. Negative inside. */
export function outside({ x, z, gate, size }, px, pz) {
  const [sin, cos] = gate.map((v) => v / Math.hypot(...gate));
  const aside = Math.abs((px - x) * cos - (pz - z) * sin) - size[0];
  const along = Math.abs((px - x) * sin + (pz - z) * cos) - size[1];
  return aside > 0 && along > 0 ? Math.hypot(aside, along) : Math.max(aside, along);
}

/** The smaller mountain inside the valley that you can climb. */
export const PEAK = { label: 'The peak', x: -640, z: -420, y: 408, radius: 330 };

/** The ridge that ties the peak to the valley wall: from the peak's shoulder to [x, z], with crest heights at both ends. */
export const RIDGE = { x: -1180, z: -640, from: 318, to: 372 };

/** The river, from the head of the valley to the gorge: [x, z, water level, half width]. */
export const RIVER = [
  [115, -1640, 240, 6],
  [85, -1500, 224, 7],
  [55, -1340, 206, 8],
  [70, -1170, 190, 8.5],
  [30, -985, 174, 9],
  [70, -790, 160, 10],
  [190, -625, 149, 10.5],
  [265, -470, 140, 11],
  [215, -310, 131, 12],
  [70, -205, 124, 12],
  [-110, -140, 118, 12.5],
  [-262, -40, 113, 13],
  [-352, 80, 109.4, 14],
  [-385, 190, 107, 16],
  [-330, 420, 107, 20], // under the lake
  [-215, 560, 107, 17],
  [-90, 672, 105, 15],
  [30, 758, 103, 15],
  [190, 812, 101.2, 15],
  [370, 818, 99.4, 15],
  [560, 862, 97.4, 15],
  [750, 902, 95, 14],
  [930, 930, 92, 13],
  [1110, 965, 87, 12],
  [1330, 1010, 80, 12],
];

/** The lake around the lake castle, as overlapping ellipses: [x, z, radius x, radius z]. */
export const LAKE = {
  level: 107,
  ellipses: [
    [-440, 400, 262, 196],
    [-262, 470, 150, 122],
    [-560, 330, 150, 120],
  ],
};

/** The cold high tarn beyond the northern pass, as overlapping ellipses: [x, z, radius x, radius z]. */
export const TARN = {
  level: 252,
  ellipses: [
    [670, -2090, 112, 88],
    [745, -2040, 68, 56],
  ],
};

/** A spot beside one of the things to find, as inCastle(), and the height of the ground there if the map gives one. */
const beside = (id, right, front, y = null) => [...inCastle(FINDS.find((f) => f.id === id), right, front), y];

/**
 * Streams that tumble off the valley walls and run down to the river: [x, z] from source to mouth. One stream ends where it
 * drops `over` a waterfall. The next comes `from` there, out of a pool as wide as it says.
 */
export const STREAMS = [
  { id: 'west', half: 3, points: [[-1250, 10], [-1080, 50], [-900, 90], [-770, 160], [-690, 250], [-640, 330]] },
  { id: 'northwest', half: 2.8, points: [[-1000, -1330], [-820, -1130], [-690, -1010], [-520, -930], [-350, -860], [-180, -880], [36, -936]] },
  { id: 'northeast', half: 2.8, over: 'waterfall', points: [[1220, -830], [1010, -690], [810, -560], [660, -500], [540, -484], beside('waterfall', 0, -31), beside('waterfall', 0, 0)] },
  { id: 'below the waterfall', half: 3.2, from: 'waterfall', pool: 5.9, points: [beside('waterfall', 0, 9.2), beside('waterfall', 0, 28), [390, -440], [262, -440]] },
  { id: 'east', half: 3.2, points: [[1270, 60], [1060, 180], [870, 260], [720, 370], [600, 480], [500, 610], [430, 730], [385, 818]] },
  { id: 'tarn', half: 2.6, points: [[740, -2520], [725, -2390], [705, -2275], [685, -2160]] },
];

/** The spot this many metres from the middle of a castle, straight out through its gate. */
const before = (id, distance) => {
  const { x, z, y, gate } = CASTLES.find((c) => c.id === id);
  return [x + gate[0] * distance, z + gate[1] * distance, y];
};

const aroundPeak = (degrees, distance) => [
  PEAK.x + distance * Math.cos((degrees * Math.PI) / 180),
  PEAK.z - distance * Math.sin((degrees * Math.PI) / 180),
  null,
];

/**
 * Paths, from place to place: [x, z, height]. Where the height is null the path follows the land;
 * where it is given, the land is shaped into a ramp that carries the path.
 */
export const TRAILS = [
  {
    id: 'ledge to near castle',
    half: 1.7,
    points: [[4, 1437, 250], [40, 1453, 248.5], [92, 1446, 241], [138, 1410, 229], [146, 1352, 215], [108, 1300, 203], [62, 1246, 192], [52, 1180, 182], [88, 1122, 173], [134, 1078, 166.5], [150, 1034, 165], before('near', 33)],
  },
  {
    id: 'to the camp',
    half: 1.5,
    points: [[58.5, 1234, 189.9], [55, 1226, 188.4], [51.5, 1220, 187], [49.2, 1216.5, 186.75], [48.6, 1213.2, 186.75]], // up to the fire, and round it
  },
  {
    id: 'near castle to lake castle',
    half: 1.7,
    points: [[150, 1034, 165], [112, 1034, 163], [82, 988, 156], [68, 925, 143], [56, 862, 124.5], [39, 826, 113.5], [28.6, 806, 106.5], [31, 786, 105.8], [34.25, 759, 105.2], [37.5, 732, 105.5], [39.9, 712, 107], [24, 672, null], [-22, 600, null], [-55, 480, null], [-108, 345, null], [-160, 272, 111], [-205, 268, 111.5], [-245, 275, 114], before('lake', 54), before('lake', 40)],
  },
  {
    id: 'lake castle to high castle',
    half: 1.7,
    points: [[-108, 345, null], [-25, 235, null], [90, 100, null], [190, -40, null], [290, -190, null], [345, -330, null], [374, -460, null], [388, -560, 168], [374, -640, 184], [326, -692, 200], [276, -712, 213], [236, -742, 224], [221, -778, 232.5], before('high', 62), before('high', 55)], // the foot of its steps
  },
  {
    id: 'to the ruins',
    half: 1.2,
    points: [[242.8, -115, null], [257, -109, null], [276, -99, 125.8], [296, -91, 131.8], [313, -89, 136.9], [321, -97, 137.9], [320.6, -106, 137.5], [319.6, -114.5, 137.5], [318.2, -126, 137.5]], // in through the doorway, and up to the fire
  },
  {
    id: 'to the waterfall',
    half: 1.2,
    points: [[366, -416, null], [380, -424, null], [402, -429, null], ...[
      [14, 16], [9.4, 11.5], [6.9, 7], [4.5, 3.4], [0, 2.1], [-4.5, 3.4], [-6.9, 7], [-9.4, 11.5], [-15, 15.5], // round the pool, behind the water
      [-25, 19], [-36, 21], [-46, 17], [-52, 8], [-49, -2], [-39, -7], [-26, -5.5], [-14, -3.6], [-6.2, -2.6], // and up the slope to its top
    ].map((spot) => beside('waterfall', ...spot))],
  },
  {
    id: 'to the peak',
    half: 1.3,
    steepest: 0.44,
    lookout: true, // up on the peak, the land to the right stays below the path, so there is always a view
    points: [[90, 100, null], [10, -40, null], [-22, -170, 122], [-110, -240, null], [-230, -292, null], [-340, -326, null], ...[
      [10, 285], [40, 262], [70, 240], [100, 218], [130, 197], [160, 176], [190, 156], [220, 136], [250, 117], [280, 98], [310, 78], [340, 56], [370, 32], [395, 8],
    ].map(([degrees, distance]) => aroundPeak(degrees, distance))],
  },
  {
    id: 'through the pass',
    half: 1.5,
    steepest: 0.34,
    points: [
      [390, -560, null], [425, -560, null], [435, -670, null], [418, -790, null], [405, -910, null], [412, -1040, null],
      [448, -1180, null], [495, -1330, null], [535, -1465, null], [555, -1555, 268],
      [568, -1660, 271], [562, -1780, 266], [540, -1910, null], [515, -2035, null], [514, -2125, null],
      before('watch', 54), before('watch', 42),
    ],
  },
  {
    id: 'to the standing stones',
    half: 1.3,
    steepest: 0.34,
    points: [[514, -2125, null], [536, -2195, null], [562, -2260, null], [584, -2300, 262]],
  },
];

/** Outline of the ground the player can reach. A ring of cliffs follows it. */
export const BOUNDS = [
  [-930, 930], [-1090, 760], [-1060, 590], [-905, 470], [-1000, 300], [-1120, 80], [-1060, -130], [-1020, -270],
  [-1130, -450], [-1090, -700], [-930, -830], [-960, -1010], [-830, -1200], [-640, -1290], [-560, -1480], [-330, -1500],
  [-160, -1640], [60, -1690], [250, -1640], [380, -1500],
  [435, -1575], [340, -1740], [250, -1960], [270, -2210], [410, -2410], [620, -2490], [830, -2430], [980, -2240], [1010, -1980], [910, -1760], [685, -1575],
  [800, -1350], [800, -1150], [960, -960],
  [1080, -740], [960, -560], [880, -380], [1010, -210], [1120, -20], [1010, 190], [1060, 420], [930, 600],
  [1010, 780], [985, 1010], [860, 1180], [760, 1330], [540, 1360], [420, 1470], [150, 1482], [-60, 1474],
  [-250, 1370], [-430, 1440], [-640, 1290], [-800, 1180],
];

/** Big peaks beyond the valley: [x, z, height, radius]. Scenery only. */
export const MOUNTAINS = [
  // Far away, straight ahead in the opening view.
  [-960, -5700, 2350, 2300], // the hero peak, a little left of the middle
  [1150, -7000, 1850, 2100],
  [2900, -5400, 1700, 1900],
  [-3000, -5000, 1650, 1800],
  [-2300, -8300, 2100, 2300],
  [3600, -8600, 2150, 2300],
  // Both sides, framing the valley.
  [2450, -700, 1080, 1350],
  [2900, -2700, 1380, 1600],
  [-2500, -1700, 1000, 1350],
  [-2900, 300, 820, 1350],
  [2500, 1500, 900, 1300],
  [5000, -3300, 1750, 2000],
  [-5100, -2800, 1600, 2000],
  [6900, -6500, 1850, 2300],
  [-6600, -6400, 1850, 2300],
  // Behind the ledge.
  [-3400, 2900, 900, 1700],
  [900, 4400, 1250, 2000],
  [4500, 3600, 1300, 2000],
];

/** A few things placed by hand on the ledge, to frame the opening view: rocks as [x, z, size], pines as [x, z, size]. */
export const LEDGE_ROCKS = [[-3.7, 1425.5, 0.62], [-4.9, 1427, 0.55], [2.9, 1425.3, 0.5], [6.6, 1427.4, 1.3], [7.6, 1429.3, 0.7], [-7.8, 1432.5, 1.1]];
export const LEDGE_PINES = [[-5.6, 1425.4, 0.42], [-12.5, 1439, 0.75], [11.4, 1432.6, 0.8]];

/**
 * Where animals live: the middle of their home, how many there are, and how far they wander if not as usual.
 * Rabbits keep the grass short around theirs; see src/plants/cover.js.
 */
export const HERDS = [
  // Below the ledge, for the opening view.
  { kind: 'deer', x: 72, z: 1272, count: 6, home: 12 },
  { kind: 'deer', x: 64, z: 1158, count: 8, home: 14 },
  { kind: 'deer', x: -70, z: 990, count: 10 },
  // Along the way through the valley.
  { kind: 'deer', x: 30, z: 440, count: 9 },
  { kind: 'deer', x: 60, z: -70, count: 8 },
  { kind: 'deer', x: 450, z: -620, count: 8 },
  { kind: 'deer', x: -110, z: -1010, count: 9 },
  { kind: 'deer', x: -590, z: 760, count: 8 },
  { kind: 'deer', x: 560, z: 280, count: 8 },
  // Beside the paths.
  { kind: 'rabbit', x: 3, z: 1457, count: 6 },
  { kind: 'rabbit', x: 106, z: 1114, count: 6 },
  { kind: 'rabbit', x: 20, z: 800, count: 5 },
  { kind: 'rabbit', x: -20, z: 500, count: 6 },
  { kind: 'rabbit', x: -200, z: 240, count: 6 },
  { kind: 'rabbit', x: 60, z: 160, count: 5 },
  { kind: 'rabbit', x: 20, z: -80, count: 6 },
  { kind: 'rabbit', x: 320, z: -220, count: 5 },
  { kind: 'rabbit', x: 400, z: -560, count: 6 },
  { kind: 'rabbit', x: -740, z: -300, count: 5 },
  // Along the edges of the woods, where they can be seen from the paths.
  { kind: 'fox', x: 216, z: 1410, count: 1, home: 30 },
  { kind: 'fox', x: -72, z: 546, count: 1 },
  { kind: 'fox', x: -90, z: 258, count: 1 },
  { kind: 'fox', x: 90, z: 6, count: 1 },
  { kind: 'fox', x: -252, z: -264, count: 1 },
  { kind: 'fox', x: 306, z: -300, count: 1 },
  // On the peak, along the way up.
  { kind: 'goat', x: -514, z: -654, count: 5 },
  { kind: 'goat', x: -658, z: -666, count: 6 },
  { kind: 'goat', x: -742, z: -426, count: 6 },
  { kind: 'goat', x: -586, z: -306, count: 7 },
  // Over the northern pass and around the high tarn.
  { kind: 'goat', x: 510, z: -1630, count: 6 },
  { kind: 'goat', x: 875, z: -2140, count: 6 },
  { kind: 'deer', x: 430, z: -1920, count: 8 },
  { kind: 'fox', x: 390, z: -1800, count: 1 },
  { kind: 'rabbit', x: 505, z: -1995, count: 5 },
];

/** Swans and ducks: the middle of their home on the water, how many are grown, and how many young follow them. */
export const FAMILIES = [
  // On the lake: in the bay beside the castle's gate, along the east shore, and far out.
  { kind: 'swan', x: -234, z: 305, count: 2, young: 4, home: 9 },
  { kind: 'swan', x: -125, z: 437, count: 5, home: 11 },
  { kind: 'swan', x: -420, z: 520, count: 4 },
  { kind: 'duck', x: -132, z: 474, count: 7 },
  { kind: 'duck', x: -206, z: 338, count: 6, home: 10 },
  // On the river, above and below the bridge.
  { kind: 'duck', x: 2, z: 733, count: 5, home: 9 },
  { kind: 'duck', x: 52, z: 777, count: 2, young: 6, home: 8 },
  // On the high tarn.
  { kind: 'swan', x: 660, z: -2095, count: 3, home: 10 },
  { kind: 'duck', x: 725, z: -2045, count: 5, home: 9 },
];

/** The angle to turn to at (x, z) to look towards (tx, tz). */
const facing = (x, z, tx, tz) => Math.atan2(x - tx, z - tz);

function visit(find) {
  const [x, z] = inCastle(find, ...find.visit);
  return { id: find.id, label: find.label, x, z, yaw: facing(x, z, find.x, find.z), pitch: 0.03 };
}

/** Viewpoint overlooking the high tarn beyond the northern pass. */
export const TARN_VIEW = { id: 'tarn', label: 'The high tarn', x: 520, z: -2055 };

/** Spots the "Go to" menu offers: where to stand and which way to look. */
export const PLACES = [
  { id: 'ledge', label: 'The ledge', x: LEDGE.x, z: LEDGE.z, yaw: LEDGE.yaw, pitch: LEDGE.pitch },
  ...CASTLES.map((c) => {
    const x = c.x + c.gate[0] * (c.radius + 26);
    const z = c.z + c.gate[1] * (c.radius + 26);
    return { id: c.id, label: c.label, x, z, yaw: facing(x, z, c.x, c.z), pitch: 0.16 };
  }),
  { id: 'peak', label: PEAK.label, x: PEAK.x, z: PEAK.z, yaw: facing(PEAK.x, PEAK.z, 0, 700), pitch: -0.1 },
  { ...TARN_VIEW, yaw: facing(TARN_VIEW.x, TARN_VIEW.z, 670, -2090), pitch: -0.05 },
  ...FINDS.filter((f) => !f.later).map(visit),
];

/** Spots that join the menu once people have been there. */
export const LATER = FINDS.filter((f) => f.later).map(visit);
