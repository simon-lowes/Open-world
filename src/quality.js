// Keeps the game smooth: when frames take too long it draws fewer pixels, then fewer plants.

const STEPS = [
  { pixels: 1, plants: 1 },
  { pixels: 0.85, plants: 1 },
  { pixels: 0.72, plants: 0.75 },
  { pixels: 0.6, plants: 0.5 },
  { pixels: 0.5, plants: 0.25 },
];
const MOST_PIXELS = 3.7e6; // a full 1440p picture; bigger screens get a slightly softer one
const SLOW = 1 / 45;
const FAST = 1 / 57;

/** @param onChange called with a number from 0 to 1: how richly to plant the ground */
export function createQuality(renderer, onChange) {
  let step = 0;
  let best = 0; // the richest step still worth trying
  let average = 1 / 60;
  let calm = 0; // seconds since the last change
  let good = 0; // seconds of smooth running

  function apply() {
    const wanted = Math.min(devicePixelRatio, 2);
    const most = Math.sqrt(MOST_PIXELS / (innerWidth * innerHeight));
    renderer.setPixelRatio(Math.max(0.4, Math.min(wanted, most) * STEPS[step].pixels));
    renderer.setSize(innerWidth, innerHeight);
    onChange(STEPS[step].plants);
    calm = 0;
    good = 0;
  }

  return {
    apply,
    get step() {
      return step;
    },
    get frameTime() {
      return average;
    },
    /** Call once per frame with the seconds since the last one. */
    frame(seconds) {
      const dt = Math.min(seconds, 0.25); // after a pause in a hidden tab, one frame seems endless
      average += (dt - average) * 0.05;
      calm += dt;
      good = average < FAST ? good + dt : 0;
      if (average > SLOW && calm > 1.5 && step < STEPS.length - 1) {
        if (calm < 12) best = step + 1; // a richer step was tried and did not hold
        step++;
        apply();
      } else if (good > 10 && step > best) {
        step--;
        apply();
      }
    },
  };
}
