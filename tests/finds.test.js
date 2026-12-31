// Checks on the things to find between the castles: they are worth the way, they can be seen from the path, and nobody gets stuck in them.

import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { isAfloat, PADDLERS } from '../src/animals/family.js';
import { isOpen } from '../src/animals/ground.js';
import { HABITS } from '../src/animals/herd.js';
import { CAMERA, MOVE, TREE_KINDS } from '../src/config.js';
import { CASTLES, FINDS, inCastle, LEDGE } from '../src/layout.js';
import { createPlayer, stepPlayer } from '../src/player.js';
import { buildFalls } from '../src/water/falls.js';
import { buildSurface } from '../src/water/surface.js';
import { createWorld } from '../src/world/index.js';
import { assertNoHolesFromOutside, assertNoHolesFromWithin, assertNothingWalkedThrough, assertOutOfFires, assertSound, assertWayBack, look } from './stones.js';
import { clear, distance, follow, sees, traps } from './walks.js';

let world;
before(async () => {
  world = await createWorld();
});

const trail = (id) => world.valley.trails.find((t) => t.id === id).points;

/** One of the things to find, by its name on the map. */
function find(id) {
  const found = world.finds?.find((f) => f.id === id);
  assert.ok(found, `there is no ${id} in the world`);
  return found;
}

/** Turns [right, front] into places in the world. */
const spotsIn = (site) => ([right, front]) => {
  const [x, z] = inCastle(site, right, front);
  return { x, z };
};

/** The other way round: how far a place lies to the right of the middle of a site, and in front of it. */
function within(site, { x, z }) {
  const [sin, cos] = site.gate.map((v) => v / Math.hypot(...site.gate));
  return [(x - site.x) * cos - (z - site.z) * sin, (x - site.x) * sin + (z - site.z) * cos];
}

/** Somebody who stands at this place, in the water or on a deck, where createPlayer() would not put them. */
const standing = ({ x, z }, y = world.heightAt(x, z)) => Object.assign(createPlayer(world, { x, z }), { x, y, z });

/** How many of the points on a path, between two distances from a site, have it in sight. */
function inSight(points, site, [least, most], place) {
  const eyes = points.filter((p) => distance(p, site) > least && distance(p, site) < most);
  assert.ok(eyes.length > 5, 'the path does not come near it');
  return eyes.filter((p) => sees(world, [p.x, world.heightAt(p.x, p.z) + CAMERA.eye, p.z], place)).length / eyes.length;
}

/** Whoever picks it in the menu stands on open ground near it, and has it in sight. */
function assertCanBeVisited(site, foot, top) {
  const place = world.places.find((p) => p.id === site.id);
  assert.ok(place, `the menu does not lead to ${site.id}`);
  const player = createPlayer(world, place);
  assert.ok(distance(player, place) < 0.1, 'there is no room to stand there');
  assert.ok(distance(player, site) < 70, `it is ${distance(player, site).toFixed(0)} m away`);
  const ahead = [-Math.sin(player.yaw), -Math.cos(player.yaw)];
  const towards = [(site.x - player.x) / distance(player, site), (site.z - player.z) / distance(player, site)];
  assert.ok(ahead[0] * towards[0] + ahead[1] * towards[1] > Math.cos(0.4), 'they look the other way');
  for (const up of [foot, top]) assert.ok(sees(world, [player.x, player.y + CAMERA.eye, player.z], [site.x, site.y + up, site.z]), `something hides it ${up} m up`);
}

describe('the bridge', () => {
  /** The part of the path that leads over it. */
  const way = (site) => trail('near castle to lake castle').filter((p) => distance(p, site) < 75);

  it('carries people over the river with dry feet, along its middle and along both sides', () => {
    const { site } = find('bridge');
    const spot = spotsIn(site);
    for (const aside of [0, -1.5, 1.5]) {
      const points = way(site).map((p) => {
        const [right, front] = within(site, p);
        return Math.abs(front) < 28 ? spot([right + aside, front]) : p;
      });
      for (const path of [points, points.toReversed()]) {
        const player = createPlayer(world, path[0]);
        let [highest, last] = [-Infinity, player.y];
        follow(world, player, path, {
          dt: 1 / 60, ahead: 1.5,
          each({ x, y, z }) {
            assert.ok(y > world.waterAt(x, z) + 0.5, `their feet get wet at ${within(site, { x, z }).map((v) => v.toFixed(1))}`);
            assert.ok(Math.abs(y - last) < 0.25, `a step of ${(y - last).toFixed(2)} m at ${within(site, { x, z }).map((v) => v.toFixed(1))}`);
            [highest, last] = [Math.max(highest, y), y];
          },
        });
        assert.ok(highest > site.y + 6, `at its highest the way is ${(highest - site.y).toFixed(1)} m above the bed of the river`);
      }
    }
  });

  it('lets people wade through under each of its arches', () => {
    const { site } = find('bridge');
    const spot = spotsIn(site);
    for (const front of [-11.6, 0, 11.6]) {
      for (const from of [-12, 12]) {
        const player = standing(spot([from, front]));
        follow(world, player, [spot([-from, front])], { dt: 1 / 60, ahead: 0.6, each: ({ y }) => assert.ok(y < site.y + 2, 'they end up on top of something') });
      }
    }
  });

  it('holds people back at its sides', () => {
    const { site } = find('bridge');
    const spot = spotsIn(site);
    for (let front = -25; front <= 25; front += 1) {
      for (const side of [-1, 1]) {
        const at = spot([0, front]);
        const player = standing(at, site.y + 8); // let them drop onto it
        for (let t = 0; t < 1; t += 1 / 60) stepPlayer(player, { forward: 0, right: 0 }, 1 / 60, world);
        const y = player.y;
        assert.ok(y > site.y + 3.9, `there is nothing to stand on ${front} m in front of its middle`);
        const to = spot([side * 10, front]);
        player.yaw = Math.atan2(player.x - to.x, player.z - to.z);
        for (let t = 0; t < 2; t += 1 / 60) stepPlayer(player, { forward: 1, right: 0, sprint: true }, 1 / 60, world);
        assert.ok(player.y > y - 0.5, `they fall off ${front} m in front of its middle`);
      }
    }
  });

  it('can be seen from the path before people get to it, from both sides, and from the ledge', () => {
    const { site } = find('bridge');
    const rail = [site.x, site.y + 7, site.z];
    const path = trail('near castle to lake castle');
    const south = inSight(path.filter((p) => p.z > site.z), site, [40, 200], rail);
    const north = inSight(path.filter((p) => p.z < site.z), site, [40, 160], rail);
    assert.ok(south > 0.7 && north > 0.7, `it is in sight for ${(south * 100).toFixed(0)}% of the way to it from the south, and ${(north * 100).toFixed(0)}% from the north`);
    assert.ok(sees(world, [LEDGE.x, LEDGE.y + CAMERA.eye, LEDGE.z], rail), 'it is hidden from the ledge');
  });

  it('can be visited from the menu', () => assertCanBeVisited(find('bridge').site, 4, 7));

  it('points at the far castle, which stands in full sight beyond its end', () => {
    const { site } = find('bridge');
    const high = CASTLES.find((c) => c.id === 'high');
    const [right, front] = within(site, high);
    assert.ok(front < 0 && Math.abs(right / front) < 0.03, `it points ${Math.abs(right).toFixed(0)} m past the castle`);
    assert.ok(sees(world, [site.x, site.y + 6.4 + CAMERA.eye, site.z], [high.x, high.y + high.height * 0.25, high.z]), 'the castle is hidden');
  });

  it('is kept free of trees, rocks and animals', () => {
    const { site } = find('bridge');
    const { trees, rocks } = world;
    const reaches = (x, z, r) => {
      const [right, front] = within(site, { x, z });
      return Math.abs(right) < 2.6 + r && Math.abs(front) < 27 + r;
    };
    for (let i = 0; i < trees.count; i++) assert.ok(!reaches(trees.x[i], trees.z[i], 3 + TREE_KINDS[trees.kind[i]].trunk * trees.size[i]), `a tree stands at ${trees.x[i]}, ${trees.z[i]}`);
    for (let i = 0; i < rocks.count; i++) assert.ok(!reaches(rocks.x[i], rocks.z[i], rocks.size[i]), `a rock lies at ${rocks.x[i]}, ${rocks.z[i]}`);
    for (const front of [-26, -22, 22, 26]) {
      const { x, z } = spotsIn(site)([0, front]);
      for (const [kind, habits] of Object.entries(HABITS)) assert.ok(!isOpen(world, habits, x, z), `a ${kind} can stand inside its masonry`);
    }
  });

  it('lets ducks swim under its arches, but not into its piers', () => {
    const { site } = find('bridge');
    const spot = spotsIn(site);
    const afloat = (at) => isAfloat(world, PADDLERS.duck, spot(at).x, spot(at).z);
    for (const right of [-8, -4, 0, 4, 8]) assert.ok(afloat([right, 0]), `they cannot pass ${right} m to the right of the middle`);
    for (const right of [-2, 0, 2]) for (const front of [-7, 7]) assert.ok(!afloat([right, front]), 'they swim into a pier');
  });

  describe('its stones', () => {
    /** The bridge alone on a flat field, as large as it is long. */
    const alone = () => {
      const bridge = find('bridge');
      const site = { ...bridge.site, radius: 32 };
      const at = (right, front, y) => {
        const [x, z] = inCastle(site, right, front);
        return [x, z, site.y + y];
      };
      return { bridge, site, starts: [at(0, 0, 6.4), at(0, 0, 0), at(-8, 24, 0), at(8, -24, 0)] };
    };

    it('are made of sound triangles, and not too many', () => {
      const bridge = find('bridge');
      assertSound(bridge, 3600);
      assert.ok(bridge.colliders.length < 130, `${bridge.colliders.length} colliders`);
    });

    it('show neither holes nor the inside of a wall from outside', () => {
      const bridge = find('bridge');
      assertNoHolesFromOutside(bridge, (across, along, up) => {
        const [x, z] = inCastle(bridge.site, (across * 2 - 1) * 4, (along * 2 - 1) * 26);
        return [x, bridge.site.y + 0.3 + up * 7, z];
      });
    });

    it('trap nobody', () => {
      const { bridge, site, starts } = alone();
      assertWayBack(site, bridge, starts);
    });

    it('show neither holes nor the inside of a wall to people on the bridge and under it', () => {
      const { bridge, site, starts } = alone();
      assertNoHolesFromWithin(site, bridge, starts, 4000);
    });

    it('let nobody walk through anything they see', () => {
      const { bridge, site, starts } = alone();
      assertNothingWalkedThrough(site, bridge, starts);
    });
  });
});

describe('the ruined hall', () => {
  const high = CASTLES.find((c) => c.id === 'high');
  const DOOR = [0, 13.6]; // the middle of its doorway
  const SILL = 4.4; // how high the great window in its back wall begins

  it('has a path of its own, which leaves the one between the castles and leads in through its doorway', () => {
    const { site } = find('ruins');
    const spot = spotsIn(site);
    const path = trail('to the ruins');
    const fork = Math.min(...trail('lake castle to high castle').map((p) => distance(p, path[0])));
    assert.ok(fork < 4, `it begins ${fork.toFixed(0)} m from the other path`);
    const door = Math.min(...path.map((p) => distance(p, spot(DOOR))));
    assert.ok(door < 3, `it passes ${door.toFixed(0)} m from the doorway`);
    const player = createPlayer(world, path[0]);
    follow(world, player, path, { ahead: 1 });
    const [right, front] = within(site, player);
    assert.ok(Math.abs(right) < 4 && Math.abs(front) < 12, `they end up at ${right.toFixed(1)}, ${front.toFixed(1)}, outside its walls`);
    assert.ok(Math.abs(player.y - site.y) < 0.2, `they end up ${(player.y - site.y).toFixed(1)} m above its floor`);
  });

  it('can be seen along the quiet stretch of the path between the castles', () => {
    const { site } = find('ruins');
    const { x, z } = spotsIn(site)([0, -13.6]);
    const seen = inSight(trail('lake castle to high castle'), site, [45, 220], [x, site.y + 13.5, z]);
    assert.ok(seen > 0.7, `it is in sight for ${(seen * 100).toFixed(0)}% of the way past it`);
  });

  it('frames the far castle in its great window for whoever comes in', () => {
    const { site, positions, normals } = find('ruins');
    const { x, z } = spotsIn(site)(DOOR);
    const eye = [x, site.y + CAMERA.eye, z];
    /** Metres to the first stone, looking this many degrees to the right of the far castle and up. */
    const free = (right, up) => {
      const [turn, tilt] = [Math.atan2(high.z - z, high.x - x) + (right * Math.PI) / 180, (up * Math.PI) / 180];
      const { front, back } = look(positions, normals, eye, [Math.cos(turn) * Math.cos(tilt), Math.sin(tilt), Math.sin(turn) * Math.cos(tilt)]);
      return Math.min(front, back);
    };
    const away = distance({ x, z }, high);
    const degrees = (height, aside = 0) => (Math.atan2(height, Math.hypot(away, aside)) * 180) / Math.PI;
    const [foot, top, side] = [degrees(high.y + 2 - eye[1]), degrees(high.y + high.height - eye[1]), degrees(high.radius * 0.86)];
    for (const [right, up] of [[0, foot], [-side, foot], [side, foot], [0, top], [-side * 0.8, foot + 3], [side * 0.8, foot + 3]]) {
      assert.ok(free(right, up) > 60, `a stone hides the castle ${right.toFixed(1)} degrees to the right and ${up.toFixed(1)} up`);
    }
    for (const [right, up] of [[0, 3], [-7.5, 9], [7.5, 9], [0, top + 7]]) assert.ok(free(right, up) < 40, `there is no window frame ${right} degrees to the right and ${up.toFixed(1)} up`);
    for (const up of [0.12, 0.4, 0.9]) assert.ok(sees(world, eye, [high.x, high.y + high.height * up, high.z]), `land or trees hide the castle at ${up} of its height`);
  });

  it('can be climbed without a jump, over its broken wall to the sill of the great window', () => {
    const { site, positions, normals } = find('ruins');
    const spot = spotsIn(site);
    const { x, z } = spot(DOOR);
    const player = createPlayer(world, { x, z });
    follow(world, player, [[0, 3], [4.2, 1.8], [5.6, 1.2], [5.6, -4], [5.6, -8], [5.6, -12.5], [3, -12.6], [0.2, -13.2]].map(spot), { dt: 1 / 60, ahead: 0.35 });
    assert.ok(Math.abs(player.y - site.y - SILL) < 0.05, `they get ${(player.y - site.y).toFixed(1)} m up`);
    const eye = [player.x, player.y + CAMERA.eye, player.z];
    const castle = [high.x, high.y + high.height * 0.1, high.z];
    const far = Math.hypot(...castle.map((v, i) => v - eye[i]));
    const { front, back } = look(positions, normals, eye, castle.map((v, i) => (v - eye[i]) / far));
    assert.ok(Math.min(front, back) > 60 && sees(world, eye, castle), 'they do not see the far castle from there');
  });

  it('can be visited from the menu', () => assertCanBeVisited(find('ruins').site, 1.2, 12));

  it('stands on level ground, kept free of trees, rocks and animals', () => {
    const { site } = find('ruins');
    const { trees, rocks } = world;
    const spot = spotsIn(site);
    for (let right = -8; right <= 8; right += 1) {
      for (let front = -16; front <= 16; front += 1) {
        const { x, z } = spot([right, front]);
        assert.ok(Math.abs(world.heightAt(x, z) - site.y) < 0.05, `the ground is ${(world.heightAt(x, z) - site.y).toFixed(2)} m off at ${right}, ${front}`);
        for (const [kind, habits] of Object.entries(HABITS)) assert.ok(!isOpen(world, habits, x, z), `a ${kind} can stand in it`);
      }
    }
    const reaches = (x, z, r) => {
      const [right, front] = within(site, { x, z });
      return Math.abs(right) < 7 + r && Math.abs(front) < 15 + r;
    };
    let own = 0; // the one that has grown up inside
    for (let i = 0; i < trees.count; i++) if (reaches(trees.x[i], trees.z[i], 8)) own++;
    assert.equal(own, 1, `${own} trees stand in it or right beside it`);
    for (let i = 0; i < rocks.count; i++) assert.ok(!reaches(rocks.x[i], rocks.z[i], rocks.size[i]), `a rock lies at ${rocks.x[i]}, ${rocks.z[i]}`);
  });

  it('has a small fire burning on its floor, out of the way of people who come in', () => {
    const { site, fires } = find('ruins');
    assert.equal(fires.length, 1);
    const [right, front] = within(site, fires[0]);
    assert.ok(Math.abs(right) < 4 && Math.abs(front) < 12, `it burns at ${right.toFixed(1)}, ${front.toFixed(1)}`);
    assert.ok(Math.abs(right) > 1.2, 'it burns in the middle of the way');
    assert.ok(fires[0].y - site.y < 0.5, 'it burns in the air');
  });

  describe('its stones', () => {
    /** The hall alone on a flat field, with everything within 19 m of its middle in question. */
    const alone = () => {
      const ruins = find('ruins');
      const site = { ...ruins.site, radius: 19 / 0.85 };
      const [x, z] = inCastle(site, 0, 18);
      return { ruins, site, starts: [[x, z, site.y]] };
    };

    it('are made of sound triangles, and not too many', () => {
      const ruins = find('ruins');
      assertSound(ruins, 6500);
      assert.ok(ruins.colliders.length < 190, `${ruins.colliders.length} colliders`);
    });

    it('show neither holes nor the inside of a wall from outside', () => {
      const ruins = find('ruins');
      assertNoHolesFromOutside(ruins, (across, along, up) => {
        const [x, z] = inCastle(ruins.site, (across * 2 - 1) * 6.4, (along * 2 - 1) * 14.4);
        return [x, ruins.site.y + 0.3 + up * 11, z];
      }, 4000);
    });

    it('show neither holes nor the inside of a wall to people in the hall and on its walls', () => {
      const { ruins, site, starts } = alone();
      assertNoHolesFromWithin(site, ruins, starts, 6000);
    });

    it('let nobody walk through anything they see', () => {
      const { ruins, site, starts } = alone();
      assertNothingWalkedThrough(site, ruins, starts);
    });

    it('trap nobody', () => {
      const { ruins, site, starts } = alone();
      assertWayBack(site, ruins, starts);
    });

    it('keep people out of the fire', () => {
      const { ruins, site, starts } = alone();
      assertOutOfFires(site, ruins, starts);
    });
  });
});

describe('the waterfall', () => {
  /**
   * Where it is on the map, the water that drops there, and the middle line of that water: how far it is in front of the
   * edge it leaves, and how high, all the way down.
   */
  function falling() {
    const site = FINDS.find((f) => f.id === 'waterfall');
    assert.ok(site, 'there is no waterfall on the map');
    const fall = world.water.falls.find((f) => distance(f, site) < 1);
    assert.ok(fall, 'no water drops there');
    const { position, water, mist } = buildFalls({ ...world, water: { ...world.water, falls: [fall] } });
    const line = [];
    for (let i = 0; i < mist.length; i++) {
      if (!mist[i] && water[i * 4] === 0) line.push([within(site, { x: position[i * 3], z: position[i * 3 + 2] })[1], position[i * 3 + 1]]);
    }
    return { site, fall, line };
  }

  /** The place on its path where people are right behind the water. */
  function behindIt(site, fall) {
    const low = trail('to the waterfall').filter((p) => world.heightAt(p.x, p.z) < fall.bottom + 3);
    return low.reduce((a, b) => (Math.hypot(...within(site, b)) < Math.hypot(...within(site, a)) ? b : a));
  }

  it('drops twelve metres from one stream into the pool of the next, clear of the rock', () => {
    const { site, fall, line } = falling();
    const spot = spotsIn(site);
    const tall = fall.top - fall.bottom;
    assert.ok(tall > 11 && tall < 13, `it is ${tall.toFixed(1)} m tall`);
    const { channels } = world.water;
    assert.ok(channels.some(({ points }) => distance(points.at(-1), fall) < 0.5 && Math.abs(points.at(-1).y - fall.top) < 0.1), 'no stream ends at its top');
    assert.ok(channels.some(({ points }) => distance(points[0], fall) < 12 && Math.abs(points[0].y - fall.bottom) < 0.1), 'no stream begins at its foot');
    for (const [front, y] of line) {
      if (front < 1.5 || y < fall.bottom + 1.5) continue;
      const { x, z } = spot([0, front]);
      assert.ok(y - world.heightAt(x, z) > 1, `it strikes rock ${front.toFixed(1)} m out and ${(y - fall.bottom).toFixed(1)} m up`);
    }
    const foot = spot([0, line.at(-1)[0]]);
    assert.ok(world.waterAt(foot.x, foot.z) - world.heightAt(foot.x, foot.z) > 0.3, 'it lands beside the pool');
  });

  it('curves down smoothly', () => {
    const { fall, line } = falling();
    const drawn = line.filter(([, y]) => y >= fall.bottom);
    const down = drawn.slice(1).map(([front, y], i) => Math.atan2(drawn[i][1] - y, front - drawn[i][0]) * (180 / Math.PI));
    down.slice(1).forEach((angle, i) => assert.ok(angle - down[i] < 14, `it bends by ${(angle - down[i]).toFixed(0)} degrees ${(drawn[i + 1][1] - fall.bottom).toFixed(1)} m up`));
  });

  it('leaves the rock through a notch, so that no edge of the stream shows beside it', () => {
    const { site, fall } = falling();
    const { position } = buildSurface(world);
    const spot = spotsIn(site);
    let last = 0;
    for (let i = 0; i < position.length; i += 3) {
      const [right, front] = within(site, { x: position[i], z: position[i + 2] });
      if (Math.abs(right) > 8 || front < -1 || front > 1 || position[i + 1] < fall.bottom + 1) continue;
      last++;
      assert.ok(Math.abs(position[i + 1] - fall.top) < 0.05, `the stream reaches the edge ${(fall.top - position[i + 1]).toFixed(1)} m too low`);
      assert.ok(Math.abs(front) < 0.05, `the stream ends ${front.toFixed(2)} m in front of the edge`);
      if (Math.abs(right) < 0.43 * fall.width + 0.1) continue; // here the falling water covers it
      const { x, z } = spot([right, front + 0.2]);
      assert.ok(world.heightAt(x, z) > position[i + 1], `the stream sticks out of the rock ${right.toFixed(1)} m to the right of its middle`);
    }
    assert.ok(last > 5, 'the stream does not reach the edge');
  });

  it('has a path of its own, which leads behind the falling water with dry feet, and up to where it leaves the rock', () => {
    const { site, fall, line } = falling();
    const path = trail('to the waterfall');
    const fork = Math.min(...trail('lake castle to high castle').map((p) => distance(p, path[0])));
    assert.ok(fork < 4, `it begins ${fork.toFixed(0)} m from the other path`);
    const player = createPlayer(world, path[0]);
    let behind = 0;
    follow(world, player, path, {
      dt: 1 / 60, ahead: 0.8,
      each(p) {
        const [right, front] = within(site, p);
        assert.ok(p.y > world.waterAt(p.x, p.z) - 0.02, `their feet get wet at ${right.toFixed(1)}, ${front.toFixed(1)}`);
        const eyes = p.y + CAMERA.eye;
        if (Math.abs(right) > fall.width / 2 || front > 12 || eyes > fall.top - 4) return;
        const next = line.findIndex(([, y]) => y < eyes);
        const [a, b] = [line[next - 1], line[next]];
        const water = a[0] + ((b[0] - a[0]) * (a[1] - eyes)) / (a[1] - b[1]);
        assert.ok(water - front > 1, `the water falls ${(water - front).toFixed(1)} m in front of their eyes`);
        behind += 1 / 60;
      },
    });
    assert.ok(behind > 0.8, `it is behind the water for ${behind.toFixed(1)} s`);
    const [right, front] = within(site, player);
    assert.ok(player.y > fall.top && Math.hypot(right, front) < 14, `it ends at ${right.toFixed(0)}, ${front.toFixed(0)}, ${(player.y - fall.top).toFixed(1)} m above its top`);
  });

  it('lets people behind it look out, back to the path they came from', () => {
    const { site, fall } = falling();
    const { x, z } = behindIt(site, fall);
    const from = trail('to the waterfall')[0];
    assert.ok(clear(world, [x, world.heightAt(x, z) + CAMERA.eye, z], [from.x, world.heightAt(from.x, from.z) + 1, from.z]), 'they are in a hole');
  });

  it('lets whoever runs off its top land in the pool, and walk out again', () => {
    const { site, fall } = falling();
    const player = standing(spotsIn(site)([0, -3]));
    player.yaw = Math.atan2(-site.gate[0], -site.gate[1]);
    let splash = false;
    for (let t = 0; t < 4 && !splash; t += 1 / 60) {
      stepPlayer(player, { forward: 1, right: 0 }, 1 / 60, world);
      splash = player.grounded && player.y < fall.bottom + 2;
    }
    const where = within(site, player).map((v) => v.toFixed(1));
    assert.ok(splash, `they are still ${(player.y - fall.bottom).toFixed(1)} m up at ${where}`);
    assert.ok(player.wading, `they land beside the water, at ${where}`);
    const path = trail('to the waterfall');
    follow(world, player, path.slice(0, path.indexOf(behindIt(site, fall))).toReversed(), { dt: 1 / 60, ahead: 1.5 });
  });

  it('has a view from its top, over the river to the lake castle and the far castle', () => {
    falling();
    const { x, z } = trail('to the waterfall').at(-1);
    const eye = [x, world.heightAt(x, z) + CAMERA.eye, z];
    for (const c of CASTLES) if (c.id === 'lake' || c.id === 'high') assert.ok(sees(world, eye, [c.x, c.y + c.height * 0.5, c.z]), `${c.label} is hidden`);
  });

  it('can be seen from the path between the castles, from both sides', () => {
    const { site } = falling();
    const { x, z } = spotsIn(site)([0, 3]);
    const path = trail('lake castle to high castle');
    const south = inSight(path.filter((p) => p.z > site.z), site, [60, 260], [x, site.y + 8, z]);
    const north = inSight(path.filter((p) => p.z < site.z), site, [60, 200], [x, site.y + 8, z]);
    assert.ok(south > 0.7 && north > 0.7, `it is in sight for ${(south * 100).toFixed(0)}% of the way to it from the south, and ${(north * 100).toFixed(0)}% from the north`);
  });

  it('can be visited from the menu', () => assertCanBeVisited(falling().site, 2, 8));

  it('pours over rock that nobody can climb', () => {
    const { site, fall } = falling();
    const spot = spotsIn(site);
    for (let right = -10; right <= 34; right += 2) {
      const player = standing(spot([right, 13]));
      const to = spot([right, -20]);
      player.yaw = Math.atan2(player.x - to.x, player.z - to.z);
      let highest = 0;
      for (let t = 0; t < 6; t += 1 / 60) {
        stepPlayer(player, { forward: 1, right: 0, sprint: true, jump: Math.floor(t * 3) % 2 === 0 }, 1 / 60, world);
        highest = Math.max(highest, player.y);
      }
      assert.ok(highest < fall.bottom + 5, `they get ${(highest - fall.bottom).toFixed(1)} m up, ${right} m to its right`);
    }
  });

  it('traps nobody, above or below', () => {
    const { site } = falling();
    const stuck = traps(world, site, 70, trail('to the waterfall')[8]);
    assert.equal(stuck.length, 0, `there is no way out of ${stuck.length} places, like ${stuck.slice(0, 3).map((p) => within(site, p).map((v) => v.toFixed(0)).join(', ')).join(' and ')}`);
  });

  it('is left alone by animals, and has no trees between it and the path', () => {
    const { site } = falling();
    const spot = spotsIn(site);
    for (const place of [[0, 2], [6, 4], [-6, 4], [8, 10], [-8, 10], [5, -4], [-5, -4]]) {
      const { x, z } = spot(place);
      for (const [kind, habits] of Object.entries(HABITS)) assert.ok(!isOpen(world, habits, x, z), `a ${kind} can stand at ${place}`);
    }
    const { trees } = world;
    for (let i = 0; i < trees.count; i++) {
      const [right, front] = within(site, { x: trees.x[i], z: trees.z[i] });
      assert.ok(front < -2 || Math.hypot(right, front) > 24, `a tree stands ${right.toFixed(0)} m to its right and ${front.toFixed(0)} m in front of it`);
    }
  });
});

describe('the pass arch', () => {
  it('carries the pass trail straight through its vault with dry feet', () => {
    const { site } = find('arch');
    const path = trail('through the pass').filter((p) => distance(p, site) < 120);
    assert.ok(path.length >= 2, 'pass trail skips the arch');
    const player = createPlayer(world, path[0]);
    follow(world, player, path, { dt: 1 / 60, ahead: 1.5 });
    assert.ok(player.z < site.z - 40, `stopped at z=${player.z.toFixed(1)}`);
  });

  it('can be visited from the menu', () => assertCanBeVisited(find('arch').site, 2, 7));

  it('has clean stones and lets nobody walk through its piers', () => {
    const arch = find('arch');
    const site = { ...arch.site, radius: 14 };
    const [x, z] = inCastle(site, 0, 10);
    const starts = [[x, z, site.y]];
    assertSound(arch, 2000);
    assert.ok(arch.colliders.length < 40, `${arch.colliders.length} colliders`);
    assertNoHolesFromOutside(arch, (across, along, up) => {
      const [px, pz] = inCastle(arch.site, (across * 2 - 1) * 5.2, (along * 2 - 1) * 2.0);
      return [px, arch.site.y + 0.3 + up * 7.5, pz];
    });
    assertNoHolesFromWithin(site, arch, starts, 3000);
    assertNothingWalkedThrough(site, arch, starts);
    assertWayBack(site, arch, starts);
  });

  it('keeps trees, rocks and animals out of its piers', () => {
    const { site } = find('arch');
    const { trees, rocks } = world;
    const inside = (x, z, r = 0) => {
      const [right, front] = within(site, { x, z });
      return Math.abs(right) < 6.4 + r && Math.abs(front) < 2.8 + r;
    };
    for (let i = 0; i < trees.count; i++) assert.ok(!inside(trees.x[i], trees.z[i], 3), `a tree stands inside at ${trees.x[i]}, ${trees.z[i]}`);
    for (let i = 0; i < rocks.count; i++) assert.ok(!inside(rocks.x[i], rocks.z[i], rocks.size[i]), `a rock lies inside at ${rocks.x[i]}, ${rocks.z[i]}`);
  });
});

describe('the standing stones', () => {
  it('has a spur trail branching from the pass trail into the ring', () => {
    const { site } = find('ring');
    const path = trail('to the standing stones');
    const fork = Math.min(...trail('through the pass').map((p) => distance(p, path[0])));
    assert.ok(fork < 4, `spur begins ${fork.toFixed(0)} m from the pass trail`);
    const player = createPlayer(world, path[0]);
    follow(world, player, [...path, { x: site.x, z: site.z }], { ahead: 1 });
    assert.ok(distance(player, site) < 4, `stopped ${distance(player, site).toFixed(1)} m from ring center`);
  });

  it('can be visited from the menu', () => assertCanBeVisited(find('ring').site, 1, 6));

  it('has clean stones and an open central ring with no traps', () => {
    const ring = find('ring');
    const site = { ...ring.site, radius: 16 };
    const [x, z] = inCastle(site, 0, 14);
    const starts = [[x, z, site.y], [site.x, site.z, site.y + 0.05]];
    assertSound(ring, 1500);
    assert.ok(ring.colliders.length < 40, `${ring.colliders.length} colliders`);
    assertNoHolesFromOutside(ring, (across, along, up) => {
      const [px, pz] = inCastle(ring.site, (across * 2 - 1) * 10, (along * 2 - 1) * 10);
      return [px, ring.site.y + 0.3 + up * 7.5, pz];
    });
    assertNoHolesFromWithin(site, ring, starts, 3000);
    assertNothingWalkedThrough(site, ring, starts);
    assertWayBack(site, ring, starts);
  });
});
