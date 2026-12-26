// Mountains shaped the way real ones are: land is pushed up, and running water cuts it down.
// It works on the corners of the land's own triangles, so ridges and valleys follow their edges.

/**
 * Raise and wear down the land until it has ridges, spurs and side valleys.
 * `height` changes in place wherever `fixed` is 0; fixed corners are where the water runs out.
 * @param start, near  neighbours of corner i are near[start[i]] to near[start[i + 1] - 1]
 * @param area    ground area around each corner, in square metres
 * @param uplift  how strongly each corner rises: metres of slope for water from one square metre
 * @param steepest  greatest slope the rock can hold at each corner
 */
export function wearDown({ x, z, height, fixed, start, near, area, uplift, steepest, rounds }) {
  const n = height.length;
  const down = new Int32Array(n); // where the water from each corner goes
  const reach = new Float32Array(n); // and how far that is
  const order = new Int32Array(n); // corners sorted so that water always runs to an earlier one
  const flow = new Float64Array(n);
  const first = new Int32Array(n + 1);
  const above = new Int32Array(n);
  const apart = new Float32Array(near.length); // distance along each link
  for (let i = 0; i < n; i++) {
    for (let k = start[i]; k < start[i + 1]; k++) apart[k] = Math.hypot(x[i] - x[near[k]], z[i] - z[near[k]]);
  }

  for (let round = 0; round < rounds; round++) {
    first.fill(0);
    for (let i = 0; i < n; i++) {
      let best = i;
      let steep = 0;
      if (!fixed[i]) {
        for (let k = start[i]; k < start[i + 1]; k++) {
          const j = near[k];
          const drop = height[i] - height[j];
          if (drop <= 0) continue;
          if (drop > steep * apart[k]) {
            steep = drop / apart[k];
            best = j;
            reach[i] = apart[k];
          }
        }
      }
      down[i] = best;
      if (best !== i) first[best + 1]++;
    }
    // List the corners that drain into each corner, then walk up from the outlets.
    for (let i = 0; i < n; i++) first[i + 1] += first[i];
    const fill = first.slice(0, n);
    for (let i = 0; i < n; i++) if (down[i] !== i) above[fill[down[i]]++] = i;
    let count = 0;
    for (let i = 0; i < n; i++) if (down[i] === i) order[count++] = i;
    for (let at = 0; at < count; at++) {
      for (let k = first[order[at]]; k < first[order[at] + 1]; k++) order[count++] = above[k];
    }
    flow.set(area);
    for (let at = n - 1; at >= 0; at--) {
      const i = order[at];
      if (down[i] !== i) flow[down[i]] += flow[i];
    }
    for (let at = 0; at < n; at++) {
      const i = order[at];
      if (fixed[i]) continue;
      const raised = height[i] + uplift[i];
      const j = down[i];
      if (j === i) {
        height[i] = raised; // a hollow with no way out fills until it spills
        continue;
      }
      const cut = Math.sqrt(flow[i]) / reach[i];
      height[i] = Math.min((raised + cut * height[j]) / (1 + cut), height[j] + reach[i] * steepest[i]);
    }
  }
  return { down, flow };
}
