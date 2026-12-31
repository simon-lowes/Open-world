// Checks on the places of the adventure in the real valley: everything can be reached on foot, there is room for everybody, and
// whoever sits by the fire can point at the places they talk about.

import assert from 'node:assert/strict';
import { before, describe, it } from 'node:test';
import { turnBetween } from '../src/angles.js';
import { CAMERA, MOVE, SUN_DIR } from '../src/config.js';
import { CASTLES, FINDS, inCastle, LEDGE, PLACES } from '../src/layout.js';
import { canStand, createPlayer, stepPlayer, walkStraight } from '../src/player.js';
import { KINDS } from '../src/quest/fight.js';
import { CAIRN, DEEP_GROUPS, HOMES, inReach, PEBBLES, placesIn, towards } from '../src/quest/places.js';
import { createRoads } from '../src/quest/roads.js';
import { rockShapes } from '../src/plants/rocks.js';
import { createWorld } from '../src/world/index.js';
import { explore, field, look } from './stones.js';
import { distance, follow, sees } from './walks.js';

let world;
let places;
before(async () => {
  world = await createWorld();
  places = placesIn(world);
});

const site = (id) => [...CASTLES, ...FINDS].find((s) => s.id === id);
const building = (id) => [...world.castles, ...world.finds].find((b) => b.id === id);
const spot = (id, right, front, up = 0) => {
  const [x, z] = inCastle(site(id), right, front);
  return { x, z, y: site(id).y + up };
};
const pebble = (id) => places.pebbles.find((p) => p.id === id);
const eyes = ({ x, y, z }) => [x, y + CAMERA.eye, z];

describe('the camp', () => {
  it('lies beside the path from the ledge, and one walks to it with dry feet', () => {
    const path = world.valley.trails.find((t) => t.id === 'to the camp').points;
    const way = world.valley.trails.find((t) => t.id === 'ledge to near castle').points;
    assert.ok(Math.min(...way.map((p) => distance(p, path[0]))) < 3, 'its path does not begin at the way');
    const player = createPlayer(world, path[0]);
    const { wake } = places.fires.find((f) => f.id === 'camp');
    follow(world, player, [...path.filter((p) => distance(p, site('camp')) > 3), wake], { ahead: 1.5 });
    assert.ok(distance(player, wake) < 1.6);
  });

  it('is found by its smoke: that rises into view of the ledge', () => {
    const fire = places.fires.find((f) => f.id === 'camp');
    assert.ok([3, 6, 12, 20].some((up) => sees(world, [LEDGE.x, LEDGE.y + CAMERA.eye, LEDGE.z], [fire.x, fire.y + up, fire.z])), 'the ground hides all of the smoke');
  });

  it('has the bridge, the hall and the far tower in view for whoever talks to the keeper', () => {
    const { keeper } = places;
    const guest = { ...spot('camp', -0.75, 1.6) };
    guest.y = world.heightAt(guest.x, guest.z);
    assert.ok(distance(guest, keeper) > 2 && distance(guest, keeper) < 3.6);
    const high = spot('high', -44, -11, 45);
    for (const [name, at] of [['bridge', spot('bridge', 0, 0, 6.5)], ['ruins', spot('ruins', 0, -13, 9)], ['high', high]]) {
      assert.ok(sees(world, eyes(guest), [at.x, at.y, at.z]), `the ${name} is hidden`);
    }
  });

  it('is not in the menu from the start, because that would give it away', () => {
    assert.ok(!PLACES.some((p) => p.id === 'camp'));
    assert.equal(places.camp.label, 'The keeper’s fire');
    assert.ok(canStand(world, places.camp.x, places.camp.z));
  });
});

describe('the shut gate of the lake castle', () => {
  it('can be knocked at by whoever walks up to it', () => {
    const { gate } = places;
    const trail = world.valley.trails.find((t) => t.id === 'near castle to lake castle').points;
    const player = createPlayer(world, trail.at(-1));
    for (let i = 0; i < 240; i++) {
      player.yaw = towards(player, gate);
      stepPlayer(player, { forward: 1, right: 0 }, 1 / 60, world);
    }
    assert.ok(distance(player, gate) < 2, `${distance(player, gate).toFixed(1)} m away`);
    assert.ok(inReach(player, gate));
  });
});

describe('the fires beside the way', () => {
  it('are spread over the valley, and whoever wakes there stands free, on dry and level ground, facing the fire', () => {
    assert.deepEqual(places.fires.map((f) => f.id), ['camp', 'bridge', 'ruins', 'waterfall', 'high', 'pass']);
    for (const fire of places.fires) {
      const { wake } = fire;
      const player = createPlayer(world, wake);
      assert.ok(distance(player, wake) < 0.05, `there is no room at the ${fire.id}`);
      assert.ok(distance(wake, fire) > 1.4 && distance(wake, fire) < 3, `they wake ${distance(wake, fire).toFixed(1)} m from the ${fire.id} fire`);
      assert.ok(world.normalAt(wake.x, wake.z)[1] > 0.93, `the ground slopes at the ${fire.id}`);
      const ahead = [-Math.sin(wake.yaw), -Math.cos(wake.yaw)];
      assert.ok(((fire.x - wake.x) * ahead[0] + (fire.z - wake.z) * ahead[1]) / distance(wake, fire) > 0.98, `they look away from the ${fire.id} fire`);
      assert.ok(Math.abs(fire.y - world.heightAt(fire.x, fire.z)) < 0.3, `the ${fire.id} fire does not burn on the ground`);
      for (const h of places.homes) assert.ok(fire.id === 'camp' || Math.hypot(h.x - wake.x, h.z - wake.z) > 24, `${h.id} lies too near the ${fire.id} fire`);
    }
  });
});

describe('the summerstones', () => {
  const stone = (id) => places.stones.find((s) => s.id === id);

  it('are three: one at the bridge, one in the hall, one at the waterfall', () => {
    assert.deepEqual(places.stones.map((s) => s.id), ['bridge', 'ruins', 'waterfall']);
  });

  it('the first lies under water that people can wade through, and not under the bridge', () => {
    const { x, y, z } = stone('bridge');
    assert.ok(Math.abs(y - world.heightAt(x, z)) < 0.1, 'it does not lie on the bed');
    const deep = world.waterAt(x, z) - world.heightAt(x, z);
    assert.ok(deep > 0.35 && deep < 0.9, `the water is ${deep.toFixed(2)} m deep`);
    const bank = spot('bridge', 8, 24);
    const player = createPlayer(world, bank);
    follow(world, player, [{ x, z }], { ahead: 0.8 });
    assert.ok(inReach(player, stone('bridge')), 'they cannot reach it');
    // Whoever comes down the path from the near castle sees it shine.
    const deck = building('bridge');
    const from = world.valley.trails.find((t) => t.id === 'near castle to lake castle').points.filter((p) => p.z > 815 && distance(p, { x, z }) < 70);
    const seen = from.filter((p) => {
      const eye = eyes({ ...p, y: world.heightAt(p.x, p.z) });
      const to = [x - eye[0], y - eye[1], z - eye[2]];
      const far = Math.hypot(...to);
      const hit = look(deck.positions, deck.normals, eye, to.map((v) => v / far));
      return Math.min(hit.front, hit.back) > far && sees(world, eye, [x, y + 0.3, z]);
    });
    assert.ok(seen.length > 4, `it is seen from ${seen.length} of ${from.length} spots`);
  });

  it('the second lies in the great window, in the sun, and the broken wall leads up to it', () => {
    const hall = building('ruins');
    const { x, y, z } = stone('ruins');
    const { front, back } = look(hall.positions, hall.normals, [x, y + 0.15, z], SUN_DIR);
    assert.ok(Math.min(front, back) > 1e3, 'it lies in the shade');
    const down = look(hall.positions, hall.normals, [x, y + 0.3, z], [0, -1, 0]);
    assert.ok(Math.abs(Math.min(down.front, down.back) - 0.3) < 0.05, 'it does not lie on the sill');
    const player = createPlayer(world, spot('ruins', 0, 3));
    follow(world, player, places.roads.find((r) => r.id === 'the climb').points, { dt: 1 / 60, ahead: 0.5 });
    assert.ok(player.y > site('ruins').y + 4, `they are ${(player.y - site('ruins').y).toFixed(1)} m up`);
    assert.ok(inReach(player, stone('ruins')), 'they cannot reach it');
  });

  it('the third lies behind the falling water, as high as a hand', () => {
    const { x, y, z } = stone('waterfall');
    const player = createPlayer(world, spot('waterfall', 6.5, 12));
    follow(world, player, [spot('waterfall', 5.2, 2.6), spot('waterfall', 3, 1.6), spot('waterfall', 0.4, 1.7)], { dt: 1 / 60, ahead: 0.5 });
    assert.ok(inReach(player, stone('waterfall')), 'they cannot reach it');
    assert.ok(y > player.y + 0.5 && y < player.y + 1.7, `it lies ${(y - player.y).toFixed(1)} m above their feet`);
    assert.ok(world.heightAt(x, z) < y + 0.05, 'it is buried in the rock');
  });
});

describe('the lamp on the tower', () => {
  it('stands in the middle of the platform, where people cannot walk through it', () => {
    const { x, y, z } = places.lamp;
    const high = building('high');
    const down = look(high.positions, high.normals, [x + 0.3, y + 0.5, z], [0, -1, 0]);
    assert.ok(Math.abs(Math.min(down.front, down.back) - 0.5) < 0.05, 'it does not stand on the floor of the platform');
    const solid = high.colliders.filter((c) => c.kind === 'cyl' && Math.hypot(c.x - x, c.z - z) < 0.01 && c.y1 > y + 1.5 && c.y0 > y - 1);
    assert.equal(solid.length, 1);
    assert.ok(solid[0].r > 0.85 && solid[0].r < 1.2);
    assert.ok(high.flags.every((f) => Math.hypot(f.x - x, f.z - z) > 3), 'a flag flies out of the lamp');
  });

  it('leaves room for the keeper in a corner, out of the way of those who walk round it, with the valley behind', () => {
    const { perch, lamp, seats } = places;
    assert.ok(Math.abs(perch.y - lamp.y) < 0.01);
    // The keeper's seat is solid, so people walk up to it: from halfway to an arm's length in front of it.
    const share = (s) => ({ ...lamp, x: lamp.x + (perch.x - lamp.x) * s, z: lamp.z + (perch.z - lamp.z) * s });
    const far = distance(perch, lamp);
    assert.equal(Number.isNaN(walkStraight(world, createPlayer(world, share(0.5)), share(0.5), share(1 - 1.3 / far))), false, 'something is in the way');
    assert.ok(far > 4.4 + 0.55 + 0.6, 'they would bump into the keeper');
    for (const seat of seats) assert.ok(distance(perch, seat) > 2.2);
    assert.ok(perch.z - lamp.z > 4, 'the valley lies to the south');
    assert.ok(Math.abs(turnBetween(perch.yaw, towards(perch, lamp))) < 1e-9);
  });

  it('can be reached from everywhere around it', () => {
    for (let turn = 0; turn < 360; turn += 30) {
      const [s, c] = [Math.sin((turn * Math.PI) / 180), Math.cos((turn * Math.PI) / 180)];
      const r = 1.05 + MOVE.radius + 0.1;
      assert.ok(inReach({ x: places.lamp.x + s * r, y: places.lamp.y, z: places.lamp.z + c * r }, places.lamp));
    }
  });
});

describe('the pocketstones', () => {
  it('have names of their own that never change, because they are saved', () => {
    assert.equal(new Set(PEBBLES.map((p) => p.id)).size, PEBBLES.length);
    assert.equal(places.pebbles.length, PEBBLES.length);
    assert.ok(PEBBLES.length >= 20);
  });

  it('that lie on a rock lie on its top', () => {
    const { rocks } = world;
    const shapes = rockShapes().map((levels) => levels[0]);
    let checked = 0;
    for (const p of PEBBLES.filter((q) => q.on === 'rock')) {
      const { x, y, z } = pebble(p.id);
      const i = [...rocks.x].findIndex((rx, k) => Math.hypot(rx - x, rocks.z[k] - z) < 0.4 * rocks.size[k]);
      assert.ok(i >= 0, `there is no rock under ${p.id}`);
      assert.ok(rocks.size[i] >= 0.6, `the rock under ${p.id} is not solid`);
      assert.ok(y > rocks.y[i] + 0.35 * rocks.size[i] && y < rocks.y[i] + 0.85 * rocks.size[i], `${p.id} lies ${(y - rocks.y[i]).toFixed(2)} m above the ground, on a rock of ${rocks.size[i].toFixed(2)} m`);
      checked++;
    }
    assert.ok(checked >= 9 && shapes.length === 4);
  });

  it('that lie in the grass lie on a little pile of stones, so that people see them', () => {
    const wayside = building('wayside');
    const piles = PEBBLES.filter((q) => q.on === 'cairn');
    assert.ok(piles.length >= 3);
    for (const { id } of piles) {
      const { x, y, z } = pebble(id);
      assert.ok(Math.abs(y - world.heightAt(x, z) - CAIRN) < 0.08, `${id} floats`);
      const down = look(wayside.positions, wayside.normals, [x, y + 0.3, z], [0, -1, 0]);
      assert.ok(Math.abs(Math.min(down.front, down.back) - 0.3) < 0.06, `${id} lies on nothing`);
      assert.ok(wayside.colliders.some((c) => Math.hypot(c.x - x, c.z - z) < 0.1), `people walk through the pile of ${id}`);
    }
  });

  it('out in the valley can be touched by somebody who stands beside them', () => {
    for (const p of PEBBLES.filter((q) => q.on === 'rock' || q.on === 'cairn')) {
      const at = pebble(p.id);
      let best = null;
      for (let turn = 0; turn < 360 && !best; turn += 15) {
        for (const r of [0.6, 0.9, 1.2, at.reach - 0.1]) {
          const feet = { x: at.x + r * Math.sin((turn * Math.PI) / 180), z: at.z + r * Math.cos((turn * Math.PI) / 180) };
          feet.y = world.heightAt(feet.x, feet.z);
          if (canStand(world, feet.x, feet.z) && inReach(feet, at, at.reach)) { best = feet; break; }
        }
      }
      assert.ok(best, `nobody can touch ${p.id}`);
    }
  });

  it('on and in buildings can be touched from where people get to', () => {
    const starts = {
      near: [[1, 13, 0]], ruins: [[0, 0, 0]], high: [[0, 15, 8.4]], bridge: [[0, 0, 6.4], [-8, 24, 0], [8, -24, 0]], lake: [[0, 58, 0]],
    };
    for (const [id, from] of Object.entries(starts)) {
      const wanted = PEBBLES.filter((p) => p.site === id);
      if (!wanted.length) continue;
      const left = new Set(wanted.map((p) => p.id));
      const { colliders } = building(id);
      explore({ ...site(id), radius: site(id).radius ?? 32 }, colliders, from.map(([r, f, y]) => { const p = spot(id, r, f, y); return [p.x, p.z, p.y]; }), (x, z, y) => {
        for (const p of wanted) if (left.has(p.id) && inReach({ x, y, z }, pebble(p.id), pebble(p.id).reach)) left.delete(p.id);
      });
      assert.deepEqual([...left], [], `out of reach at the ${id}`);
      for (const p of wanted) {
        const { x, y, z } = pebble(p.id);
        const { positions, normals } = building(id);
        const down = look(positions, normals, [x, y + 0.25, z], [0, -1, 0]);
        const ground = Math.min(down.front, down.back, y + 0.25 - world.heightAt(x, z));
        assert.ok(Math.abs(ground - 0.25) < 0.06, `${p.id} lies ${(ground - 0.25).toFixed(2)} m above whatever is below it`);
      }
    }
  });
});

describe('the homes of the stone folk', () => {
  it('have names of their own that never change, because they are saved', () => {
    assert.equal(new Set(HOMES.map((h) => h.id)).size, HOMES.length);
    for (const group of ['camp', 'bridge', 'ruins', 'waterfall', 'road', 'high']) assert.ok(HOMES.some((h) => h.group === group), `nobody at the ${group}`);
    for (const group of DEEP_GROUPS) assert.ok(HOMES.some((h) => h.group === group && h.deep), `no deep group at the ${group}`);
  });

  it('keep the deep-cold ones out of sight of the tower lamp', () => {
    const { lamp } = places;
    const from = [lamp.x, lamp.y + 1.2, lamp.z];
    const solid = [...world.castles, ...world.finds];
    for (const h of places.homes.filter((f) => f.deep)) {
      const to = [h.x, h.y + 1.0, h.z];
      const byLand = !sees(world, from, to);
      const dir = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
      const far = Math.hypot(...dir);
      const d = dir.map((v) => v / far);
      const byWall = solid.some((b) => {
        const hit = look(b.positions, b.normals, from, d);
        return Math.min(hit.front, hit.back) < far;
      });
      assert.ok(byLand || byWall, `${h.id} can be seen from the lamp`);
    }
  });

  it('have room to stand up, on dry ground or on a floor', () => {
    for (const h of places.homes) {
      const { radius, height } = KINDS[h.kind];
      const near = world.collidersNear(h.x, h.z).filter((c) => c.y1 > h.y + MOVE.maxClimb * radius && c.y0 < h.y + height);
      for (const c of near) {
        const [dx, dz] = [h.x - c.x, h.z - c.z];
        const [a, b] = c.kind === 'cyl' ? [0, 0] : [Math.abs(dx * c.cos + dz * c.sin) - c.hx, Math.abs(dz * c.cos - dx * c.sin) - c.hz];
        const gap = c.kind === 'cyl' ? Math.hypot(dx, dz) - c.r : a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b);
        assert.ok(gap > radius - 0.02, `${h.id} lies ${gap.toFixed(2)} m from something solid`);
      }
      assert.ok(h.y > world.waterAt(h.x, h.z) + 0.1, `${h.id} lies in the water`);
    }
  });

  it('lie apart from each other', () => {
    for (const a of places.homes) for (const b of places.homes) {
      if (a.id >= b.id || Math.abs(a.y - b.y) > 2) continue;
      assert.ok(Math.hypot(a.x - b.x, a.z - b.z) > KINDS[a.kind].radius + KINDS[b.kind].radius, `${a.id} and ${b.id} lie in each other`);
    }
  });

  it('lie so far from the lake castle that nobody is followed into its yard', () => {
    for (const h of places.homes) {
      const away = distance(h, site('lake')) - site('lake').radius;
      assert.ok(away > 2 * KINDS[h.kind].leash, `${h.id} lies ${away.toFixed(0)} m from its walls`);
    }
  });
});

describe('the ways laid beforehand', () => {
  it('can be walked, every one of them', () => {
    const roads = createRoads(world, places.roads);
    assert.ok(roads.fixed > 300, `${roads.fixed} prints`);
  });

  it('lead from the great fire up the tower to the lamp', () => {
    const roads = createRoads(world, places.roads);
    const top = roads.prints.filter((p) => p.y > places.lamp.y - 0.3);
    assert.ok(top.length > 10);
    const player = createPlayer(world, spot('high', 0, 18));
    Object.assign(player, { x: top.at(-1).x, y: top.at(-1).y, z: top.at(-1).z });
    roads.count(player);
    const court = spot('high', 0, 18, 8.4);
    const start = roads.prints.findIndex((p) => Math.hypot(p.x - court.x, p.z - court.z) < 1 && Math.abs(p.y - court.y) < 1);
    assert.ok(roads.toGo(start) < 400, 'there is no way from the court to the lamp');
  });
});

describe('the seats round the lamp', () => {
  it('have room for everybody who comes up, and leave the stairs and the player free', () => {
    const high = field({ y: places.lamp.y }, building('high').colliders);
    assert.ok(places.seats.length >= 8);
    for (const s of places.seats) {
      const far = Math.hypot(s.x - places.lamp.x, s.z - places.lamp.z);
      assert.ok(far > 2 && far < 5, `a seat is ${far.toFixed(1)} m from the lamp`);
      for (const c of high.collidersNear(s.x, s.z).filter((k) => k.y1 > places.lamp.y + 0.5 && k.y0 < places.lamp.y + 1.5 && k.kind === 'cyl')) assert.ok(Math.hypot(s.x - c.x, s.z - c.z) > c.r + 0.5, 'a seat is in the lamp');
      for (const o of places.seats) if (o !== s) assert.ok(Math.hypot(s.x - o.x, s.z - o.z) > 1.0, 'two seats overlap');
    }
  });
});
