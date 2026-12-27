// Small made-up worlds of level ground, walls and floors, for checks on people who walk. Not a test by itself.

/** A world of land, water and things that stand on it. `inside` says where it ends. */
export const makeWorld = (heightAt = () => 0, { waterAt = () => -Infinity, inside = () => true, colliders = [] } = {}) =>
  ({ heightAt, waterAt, inside, collidersNear: () => colliders });

/** A wall, a step or a floor: `y1` is its top and `y0` its underside. */
export const box = (x, z, hx, hz, y1, { y0 = -1, turn = 0 } = {}) =>
  ({ kind: 'box', x, z, hx, hz, cos: Math.cos(turn), sin: Math.sin(turn), y0, y1 });

/** What the keys ask for. */
export const keys = (pressed = {}) => ({ forward: 0, right: 0, sprint: false, walk: false, jump: false, ...pressed });
