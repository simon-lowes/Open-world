// Keeps the game smooth: when frames take too long it draws fewer pixels, then fewer plants.

export const STEPS = [
  { pixels: 1, plants: 1, shadows: 2048, effects: 1 },
  { pixels: 0.85, plants: 1, shadows: 2048, effects: 1 },
  { pixels: 0.72, plants: 0.75, shadows: 1536, effects: 0.75 },
  { pixels: 0.6, plants: 0.5, shadows: 1024, effects: 0.4 },
  { pixels: 0.5, plants: 0.25, shadows: 1024, effects: 0 },
];
const POOREST = STEPS.length - 1;
const MOST_PIXELS = 3.7e6; // a full 1440p picture; bigger screens get a slightly softer one

/** @param onChange called with how richly to plant the ground (0..1) and the full quality tier */
export function createQuality(renderer, onChange) {
  let step = 0;
  let richest = 0; // the best step still worth trying
  let goal = 1 / 60; // seconds a frame should take
  let frameTime = goal;

  // Frames are judged a second at a time.
  let second = [];
  let elapsed = 0;
  let slow = 0; // slow seconds in a row
  let smooth = 0; // smooth seconds in a row
  let sinceRaise = Infinity; // seconds since a richer step was tried

  function apply() {
    const wanted = Math.min(devicePixelRatio, 2);
    const most = Math.sqrt(MOST_PIXELS / (innerWidth * innerHeight));
    renderer.setPixelRatio(Math.max(0.4, Math.min(wanted, most) * STEPS[step].pixels));
    renderer.setSize(innerWidth, innerHeight);
    onChange(STEPS[step].plants, STEPS[step]);
    slow = smooth = 0;
  }

  function judge() {
    // The slowest tenth is left out: a hiccup says nothing about the frames after it.
    const usual = second.sort((a, b) => a - b).slice(0, Math.ceil(second.length * 0.9));
    frameTime = usual.reduce((sum, t) => sum + t, 0) / usual.length;
    slow = frameTime > goal * 1.33 ? slow + 1 : 0;
    smooth = frameTime < goal * 1.05 ? smooth + 1 : 0;
    sinceRaise++;

    if (slow >= 2 && step < POOREST) {
      step++;
      if (sinceRaise < 12) richest = step; // the richer step did not hold
      apply();
    } else if (slow >= 2 && Math.abs(frameTime * 30 - 1) < 0.04 && goal < 1 / 30) {
      // Still 30 frames a second with almost nothing to draw: the browser is saving power, so poor pictures do not help.
      goal = 1 / 30;
      step = richest = 0;
      apply();
    } else if (smooth >= 10 && step > richest) {
      step--;
      sinceRaise = 0;
      apply();
    }
  }

  return {
    apply,
    get step() {
      return step;
    },
    get frameTime() {
      return frameTime;
    },
    /** Call once per frame with the seconds since the last one. */
    frame(seconds) {
      const time = Math.min(seconds, 0.25); // after a pause in a hidden tab, one frame seems endless
      second.push(time);
      elapsed += time;
      if (elapsed < 1) return;
      judge();
      second = [];
      elapsed = 0;
    },
  };
}
