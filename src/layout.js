// Where everything stands. This is the map: change numbers here to move things.
// Units are metres. x points east, y up, z south. The opening view looks north along -z.

/** Where the player starts: the tip of a rocky ledge at the south end of the valley. */
export const LEDGE = { x: 0, z: 1430, y: 250, yaw: 0, pitch: -0.07 };

/**
 * The three castles. The land is level at height `y` for `radius` metres around each one.
 * `gate` is the direction the main gate faces, as [x, z].
 */
export const CASTLES = [
  { id: 'near', label: 'Near castle', x: 170, z: 980, y: 165, gate: [-0.353, 0.935], radius: 56, height: 60 },
  { id: 'lake', label: 'Lake castle', x: -330, z: 290, y: 116, gate: [0.985, -0.174], radius: 54, height: 82 },
  { id: 'high', label: 'High castle', x: 230, z: -870, y: 236, gate: [-0.1, 0.995], radius: 64, height: 104 },
];

/** The smaller mountain inside the valley that you can climb. */
export const PEAK = { label: 'The peak', x: -640, z: -420, y: 408, radius: 330 };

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

/** Streams that tumble off the valley walls and run down to the river: [x, z] from source to mouth. */
export const STREAMS = [
  { id: 'west', half: 3, points: [[-985, 60], [-880, 90], [-770, 160], [-690, 250], [-640, 330]] },
  { id: 'northwest', half: 2.8, points: [[-800, -1130], [-690, -1010], [-520, -930], [-350, -860], [-180, -880], [20, -930]] },
  { id: 'northeast', half: 2.8, points: [[930, -640], [800, -560], [660, -500], [520, -470], [390, -440], [262, -440]] },
  { id: 'east', half: 3.2, points: [[985, 210], [860, 260], [720, 370], [600, 480], [500, 610], [430, 730], [385, 818]] },
];

/** Outline of the ground the player can reach. A ring of cliffs follows it. */
export const BOUNDS = [
  [-960, 900], [-1010, 500], [-985, 100], [-1040, -300], [-1010, -700], [-860, -1100], [-560, -1420],
  [-150, -1600], [250, -1630], [600, -1490], [860, -1180], [980, -800], [1015, -400], [960, 0], [1005, 400],
  [975, 760], [935, 1080], [760, 1300], [450, 1440], [150, 1478], [-60, 1470], [-350, 1420], [-700, 1250],
];

/** Big peaks beyond the valley: [x, z, height, radius]. Scenery only. */
export const MOUNTAINS = [
  [-980, -5600, 1980, 2300], // the hero peak, a little left of the middle of the opening view
  [900, -6900, 1720, 2100],
  [2600, -5200, 1500, 1800],
  [-3100, -4700, 1560, 1800],
  [4700, -3900, 1650, 1900],
  [-5000, -2600, 1500, 1900],
  [-2300, -8200, 1850, 2300],
  [3400, -8600, 1900, 2300],
  [6800, -6500, 1750, 2300],
  [-6600, -6400, 1750, 2300],
  [3300, -900, 980, 1500],
  [-3300, -500, 760, 1500],
  [4300, 2600, 1250, 1900],
  [-4200, 3000, 900, 1900],
  [600, 4700, 1250, 2000],
];
