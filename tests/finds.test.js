// Checks on the things to find between the castles: they are worth the way, they can be seen from the path, and nobody gets stuck in them.

import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { isAfloat, PADDLERS } from '../src/animals/family.js';
import { isOpen } from '../src/animals/ground.js';
import { HABITS } from '../src/animals/herd.js';
import { CAMERA, MOVE, TREE_KINDS } from '../src/config.js';
import { CASTLES, inCastle, LEDGE } from '../src/layout.js';
import { createPlayer, stepPlayer } from '../src/player.js';
import { createWorld } from '../src/world/index.js';
import { assertNoHolesFromOutside, assertNoHolesFromWithin, assertNothingWalkedThrough, assertSound } from './stones.js';
import { distance, follow, sees } from './walks.js';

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
function assertCanBeVisited(site, up) {
  const place = world.places.find((p) => p.id === site.id);
  assert.ok(place, `the menu does not lead to ${site.id}`);
  const player = createPlayer(world, place);
  assert.ok(distance(player, place) < 0.1, 'there is no room to stand there');
  assert.ok(distance(player, site) < 70, `it is ${distance(player, site).toFixed(0)} m away`);
  const ahead = [-Math.sin(player.yaw), -Math.cos(player.yaw)];
  const towards = [(site.x - player.x) / distance(player, site), (site.z - player.z) / distance(player, site)];
  assert.ok(ahead[0] * towards[0] + ahead[1] * towards[1] > Math.cos(0.4), 'they look the other way');
  assert.ok(sees(world, [player.x, player.y + CAMERA.eye, player.z], [site.x, site.y + up, site.z]), 'something hides it');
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

  it('can be visited from the menu', () => assertCanBeVisited(find('bridge').site, 7));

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
