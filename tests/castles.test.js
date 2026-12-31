// Checks on the three castles: sound shapes, walls without holes, and gates. Shut gates can be reached but not passed;
// an open one is the only way in and out.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCastle } from '../src/castles/build.js';
import { CAMERA, MOVE } from '../src/config.js';
import { CASTLES, inCastle, LEDGE } from '../src/layout.js';
import { createPlayer, stepPlayer } from '../src/player.js';
import { assertNoHolesFromOutside, assertNoHolesFromWithin, assertNoNooks, assertNothingWalkedThrough, assertOutOfFires, assertSound, assertWayBack, explore, field, footing, look } from './stones.js';
import { follow } from './walks.js';

/** Something to shut an open gate with, for a test. */
function barrier(site) {
  const [x, z] = inCastle(site, 0, 29);
  const l = Math.hypot(...site.gate);
  return { kind: 'box', x, z, hx: 5, hz: 1, cos: site.gate[1] / l, sin: -site.gate[0] / l, y0: site.y - 5, y1: site.y + 30 };
}

/** A spot `r` metres from [x, z], `turn` degrees from the front towards the right. */
const around = ([x, z], r, turn) => [x + r * Math.sin((turn * Math.PI) / 180), z + r * Math.cos((turn * Math.PI) / 180)];

/**
 * What people should find in the castles that are open. Spots are given in castle coordinates, and heights are counted from
 * the ground in front of the castle.
 *   places   [what it is, x, z, height], first of all the middle of the yard
 *   things   how high people get by climbing about on what stands in the yard, if nothing else leads up from the ground
 *   view     where people stand to look over the valley: goes along it from 0 to 1 and gives [spot, height, which way they
 *            look, in degrees from the front]
 *   tower    a tower to climb: its middle, the spot in front of its door, the heights of its foot and of its top, and which
 *            way its stairs wind: from how many degrees to how many
 *   most     how many triangles and colliders it may be made of
 */
const OPEN = {
  near: {
    places: [
      ['the middle of the yard', 1, 13, 0],
      ['the front of the stable', 19, 14, 0],
      ['the door of the keep', -9, 1.5, 2.94],
      ['the door of the chapel', -28, 15, 0],
      ['the lane beside the hall', 8, -12, 0],
      ['the garden behind the keep', -8, -28, 0],
      ['the walk on top of the wall', -6, -36, 13],
      ['the great hall', 19, 4.5, 0.24],
      ['the kitchen', 21, -15, 0.24],
      ['the bedroom in the keep', -11.5, -13, 2.94],
    ],
    view: (t) => [[-12 + 18 * t, -37.3], 13, 180],
    most: { triangles: 24000, colliders: 240 },
  },
  lake: {
    places: [
      ['the middle of the yard', 14, 19, 0],
      ['the inner end of the way in', 0, 24, 0],
      ['the corner behind the wall', 20, 28, 0],
      ['the landing by the boat', 31.5, 14, 0],
      ['the nook between the chapel and the palace', -7, 9, 0],
      ['the lane past the tower', 14.6, -8, 0],
      ['the lane behind the hall', 31, -8, 0],
      ['the garden behind the tower', 13, -25, 0],
      ['the corner behind the palace', -9, -34, 0],
      ['the great hall', 21.3, 0, 0.24],
      ['the council hall in the palace', -8.5, -5, 0.24],
      ['the chamber in the palace', -9.5, -19, 0.24],
    ],
    things: 2.4,
    most: { triangles: 24000, colliders: 220 },
  },
  high: {
    places: [
      ['the front of the court', 0, 15, 8.4],
      ['the door of the great hall', 0, 5, 9.24],
      ['the lane behind the front tower', -29, 13, 8.4],
      ['the west court', -31, -6, 8.4],
      ['the far end of the west court', -31, -17, 8.4],
      ['the top of the tower, beside its lamp', -46, -11, 43],
      ['the south edge of its top', -44, -4, 43],
      ['the great hall', 1, -7, 9.24],
      ['the guardhouse on the lane', -18.45, 17.15, 8.82],
      ['the storehouse behind the smithy', 22.57, 15.2, 8.82],
    ],
    view: (t) => [around([-44, -11], 7.2, -120 + 110 * t), 43, -120 + 110 * t],
    tower: { middle: [-44, -11], door: [-33, -11], foot: 8.4, top: 43, from: 74, to: -690 },
    most: { triangles: 24000, colliders: 300 },
  },
  watch: {
    places: [
      ['the middle of the yard', 0, 12, 0],
      ['the door of the watch hall', 7.5, 1.5, 0.24],
      ['the watch hall', 12.0, 1.5, 0.24],
      ['the door of the warden’s chamber', -7.5, 7.5, 0.24],
      ['the warden’s chamber', -11.5, 7.5, 0.24],
      ['the walk on top of the back wall', 0, -22.2, 12],
    ],
    view: (t) => [[-6 + 12 * t, -23.7], 12, 180],
    most: { triangles: 24000, colliders: 220 },
  },
};

for (const site of CASTLES) {
  describe(`${site.id} castle`, () => {
    const castle = buildCastle(site);
    const { positions, normals, colliders, gate } = castle;
    const open = OPEN[site.id];
    const most = open?.most ?? { triangles: 14000, colliders: 90 };
    const [fx, fz] = site.gate.map((v) => v / Math.hypot(...site.gate)); // the way the gate faces
    const ahead = (p) => (p.x - site.x) * fx + (p.z - site.z) * fz; // how far in front of the middle something is

    it('has the planned size', () => {
      let [top, bottom, reach] = [-Infinity, Infinity, 0];
      for (let i = 0; i < positions.length; i += 3) {
        top = Math.max(top, positions[i + 1]);
        bottom = Math.min(bottom, positions[i + 1]);
        if (positions[i + 1] > site.y) reach = Math.max(reach, Math.hypot(positions[i] - site.x, positions[i + 2] - site.z));
      }
      assert.ok(Math.abs(top - site.y - site.height) < 1.5, `it is ${(top - site.y).toFixed(1)} m tall`);
      assert.ok(reach < site.radius * 0.89, `it reaches ${reach.toFixed(1)} m from its middle`);
      assert.ok(site.y - bottom > (site.id === 'high' ? 24.9 : 7.9), 'its foundations are too shallow');
    });

    it('is made of sound triangles', () => assertSound(castle, most.triangles));

    it('shows neither holes nor the inside of a wall', () => {
      assertNoHolesFromOutside(castle, (turn, far, up) => {
        const [a, spread] = [turn * Math.PI * 2, Math.sqrt(far) * site.radius * 0.8];
        return [site.x + spread * Math.cos(a), site.y + 1 + up * site.height * 0.7, site.z + spread * Math.sin(a)];
      });
    });

    it('has its gate open or shut as the map says', () => assert.equal(Boolean(site.open), Boolean(open)));

    it(`cannot be entered${open ? ' except through its gate' : ''}, not even by jumping`, () => {
      assert.ok(colliders.length < most.colliders, `${colliders.length} colliders`);
      const edge = site.radius + 3;
      const outside = Array.from({ length: 16 }, (_, i) => (i / 8) * Math.PI).map((a) => [site.x + edge * Math.cos(a), site.z + edge * Math.sin(a), site.y]);
      explore(site, open ? [...colliders, barrier(site)] : colliders, outside, (x, z) => {
        assert.ok(Math.hypot(x - site.x, z - site.z) > 25, 'there is a way into the yard');
      });
    });

    it('stands behind a spot in front of its gate', () => {
      const aside = (gate.x - site.x) * fz - (gate.z - site.z) * fx;
      assert.ok(ahead(gate) > 25 && Math.abs(aside) < 0.01, 'the spot is not in front of the gate');
      assert.equal(footing(colliders, site.y, gate.x, gate.z, gate.y, 0), gate.y, 'something stands on the spot');
    });

    /** Run from the path straight at the gate, past the spot in front of it. Gives how far in front of the middle that ends. */
    function runAtGate(seconds) {
      const world = field(site, colliders);
      const player = createPlayer(world, { x: site.x + fx * (site.radius + 8), z: site.z + fz * (site.radius + 8), yaw: Math.atan2(fx, fz) });
      const input = { forward: 1, right: 0, sprint: false, walk: false, jump: false };
      let passed = Infinity;
      for (let t = 0; t < seconds; t += 1 / 60) {
        stepPlayer(player, input, 1 / 60, world);
        passed = Math.min(passed, Math.hypot(player.x - gate.x, player.y - gate.y, player.z - gate.z));
      }
      assert.ok(passed < 0.3, `the way passes the spot by ${passed.toFixed(1)} m`);
      return ahead(player);
    }

    if (!open) {
      it('lets people walk up to its gate, and no further', () => {
        const stop = ahead(gate) - runAtGate(15);
        assert.ok(Math.abs(stop - (6 - MOVE.radius)) < 0.05, `they stop ${stop.toFixed(2)} m behind the spot`);
      });
    } else {
      const inside = open.places.map(([what, x, z, y]) => [what, ...inCastle(site, x, z), site.y + y]);
      const [, ...start] = inside[0];

      it('lets people in through its gate', () => {
        const end = runAtGate(20); // it is up to 80 m to the middle, at 5 m/s, and there may be steps on the way
        assert.ok(end < 16, `they are stopped ${end.toFixed(1)} m in front of the middle`);
      });

      it('can be looked into through its gate', () => {
        for (const x of [-1.5, 0, 1.5]) {
          const eye = [gate.x, gate.y + CAMERA.eye, gate.z];
          const aim = inCastle(site, x, 14);
          const far = Math.hypot(aim[0] - eye[0], aim[1] - eye[2]);
          const { front, back } = look(positions, normals, eye, [(aim[0] - eye[0]) / far, 0, (aim[1] - eye[2]) / far]);
          assert.ok(Math.min(front, back) > far, `something is in the way after ${Math.min(front, back).toFixed(1)} m`);
        }
      });

      it('has a yard to explore, with walls that nobody gets over', () => {
        const edge = site.radius;
        const [lowest, top] = [Math.min, Math.max].map((most) => most(...inside.map(([, , , y]) => y)));
        const highest = Math.max(top, lowest + (open.things ?? 0));
        const height = explore(site, [...colliders, barrier(site)], [start], (x, z, y) => {
          assert.ok(Math.hypot(x - site.x, z - site.z) < edge, `there is a way out over the walls`);
          assert.ok(y > lowest - 0.02, `people fall through the floor at ${x.toFixed(1)}, ${z.toFixed(1)}`);
          assert.ok(y < highest + 0.02, `people get onto something ${(y - highest).toFixed(2)} m higher than the highest walk, and could jump over the wall from there`);
        }, 0.2);
        for (const [what, x, z, y] of inside) assert.ok(Math.abs(height(x, z) - y) < 0.02, `${what} is reached at ${(height(x, z) - site.y).toFixed(2)} m`);
      });

      if (open.view) it('gives a wide view over the valley from its highest walk', () => {
        let clear = 0;
        for (let i = 0; i < 400; i++) {
          // Look up to 50 degrees to either side, from the skyline down to 12 degrees below it.
          const [along, turn, tilt] = [0.6180339887, 0.755, 0.57].map((step) => (i * step) % 1);
          const [spot, y, towards] = open.view(along);
          const [x, z] = inCastle(site, ...spot);
          const [a, b] = [Math.atan2(fz, fx) - ((towards + (turn - 0.5) * 100) * Math.PI) / 180, -tilt * 0.21];
          const { front, back } = look(positions, normals, [x, site.y + y + CAMERA.eye, z], [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]);
          if (Math.min(front, back) > 30) clear++;
        }
        assert.ok(clear > 360, `the stone leaves only ${(clear / 4).toFixed(0)}% of the view open`);
      });

      it('shows neither holes nor the inside of a wall to people in it', () => assertNoHolesFromWithin(site, castle, [start]));

      it('lets nobody walk through anything they see', () => assertNothingWalkedThrough(site, castle, [start]));

      it('keeps people out of its fires', () => assertOutOfFires(site, castle, [start]));

      it('lets nobody get stuck inside', () => assertWayBack(site, castle, [start]));

      if (site.id === 'near') {
        it('has no narrow traps inside the hall, kitchen, or bedroom', () => {
          for (const [rx, rz, ry, radius] of [[19, 4.5, 0.24, 18], [-11.5, -13, 2.94, 14]]) {
            const [x, z] = inCastle(site, rx, rz);
            assertNoNooks({ ...site, x, z, y: site.y + ry, radius }, castle, [x, z]);
          }
        });

        it('lets people walk on foot through the hall, kitchen, back lane, and keep bedroom and back out', () => {
          const world = field(site, colliders);
          const spot = ([rx, rz]) => {
            const [x, z] = inCastle(site, rx, rz);
            return { x, z };
          };
          const player = createPlayer(world, spot([1, 13]));
          const hallWay = [[17.5, 11.6], [18, 9.2], [19, 4.5], [17.6, -1.6], [19.6, -9.6], [20, -11.4], [21, -15], [21.9, -19.6], [22.4, -22.1], [10, -21]];
          follow(world, player, hallWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(player.y - site.y) < 0.05, `back lane at ${(player.y - site.y).toFixed(2)} m`);
          const keepWay = [[-7.3, 7.9], [-9, 1.5], [-9.8, -2.3], [-10.7, -5.7], [-11.5, -13]];
          follow(world, player, keepWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(player.y - site.y - 2.94) < 0.02, `bedroom at ${(player.y - site.y).toFixed(2)} m`);
          follow(world, player, [...keepWay.slice(0, -1).reverse(), [1, 13]].map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(player.y - site.y) < 0.05, `yard at ${(player.y - site.y).toFixed(2)} m`);
        });
      }

      if (site.id === 'lake') {
        it('lets people walk on foot through the great hall to the garden, and into both rooms of the palace and back out', () => {
          const world = field(site, colliders);
          const spot = ([rx, rz]) => {
            const [x, z] = inCastle(site, rx, rz);
            return { x, z };
          };
          const player = createPlayer(world, spot([14, 19]));
          const hallWay = [[23.2, 13], [23.0, 10.0], [22.8, 6.0], [21.3, 0], [21.6, -8.0], [21.0, -17.9], [20.8, -21.0]];
          follow(world, player, hallWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(player.y - site.y) < 0.05, `garden lane at ${(player.y - site.y).toFixed(2)} m`);
          const palacePlayer = createPlayer(world, spot([-7, 9]));
          const palaceWay = [[-6.6, 5.0], [-6.6, 1.0], [-8.5, -5.0], [-9.0, -11.3], [-9.5, -19.0]];
          follow(world, palacePlayer, palaceWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(palacePlayer.y - site.y - 0.24) < 0.02, `lake chamber at ${(palacePlayer.y - site.y).toFixed(2)} m`);
          follow(world, palacePlayer, [...palaceWay.slice(0, -1).reverse(), [-7, 9]].map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(palacePlayer.y - site.y) < 0.05, `nook at ${(palacePlayer.y - site.y).toFixed(2)} m`);
        });
      }

      if (site.id === 'high') {
        it('has no narrow traps inside the great hall, guardhouse, or storehouse', () => {
          for (const [rx, rz, ry, radius] of [[1, -7, 9.24, 12], [-18.45, 17.15, 8.82, 8], [22.57, 15.2, 8.82, 8]]) {
            const [x, z] = inCastle(site, rx, rz);
            assertNoNooks({ ...site, x, z, y: site.y + ry, radius }, castle, [x, z]);
          }
        });

        it('lets people walk on foot into the great hall, the storehouse behind the smithy, and the guardhouse and back out', () => {
          const world = field(site, colliders);
          const spot = ([rx, rz]) => {
            const [x, z] = inCastle(site, rx, rz);
            return { x, z };
          };
          const player = createPlayer(world, { x: site.x + site.radius + 20, z: site.z });
          Object.assign(player, spot([0, 15]), { y: site.y + 8.4 });
          const hallWay = [[4.5, 10.6], [0, 6.6], [0, 5], [1, -1], [1, -7]];
          follow(world, player, hallWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(player.y - site.y - 9.24) < 0.02, `great hall at ${(player.y - site.y).toFixed(2)} m`);
          follow(world, player, [...hallWay.slice(0, -1).reverse(), [0, 15]].map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(player.y - site.y - 8.4) < 0.05, `front court at ${(player.y - site.y).toFixed(2)} m`);
          const storeWay = [[16, 16.6], [18.2, 16.3], [22.57, 15.2]];
          follow(world, player, storeWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(player.y - site.y - 8.82) < 0.02, `storehouse at ${(player.y - site.y).toFixed(2)} m`);
          follow(world, player, [...storeWay.slice(0, -1).reverse(), [0, 15]].map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(player.y - site.y - 8.4) < 0.05, `front court from storehouse at ${(player.y - site.y).toFixed(2)} m`);
          const guardPlayer = createPlayer(world, { x: site.x + site.radius + 20, z: site.z });
          Object.assign(guardPlayer, spot([-19.8, 13.4]), { y: site.y + 8.4 });
          const guardWay = [[-19.8, 14.3], [-18.45, 17.15]];
          follow(world, guardPlayer, guardWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(guardPlayer.y - site.y - 8.82) < 0.02, `guardhouse at ${(guardPlayer.y - site.y).toFixed(2)} m`);
          follow(world, guardPlayer, [...guardWay.slice(0, -1).reverse(), [-19.8, 12.6]].map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(guardPlayer.y - site.y - 8.4) < 0.05, `lane from guardhouse at ${(guardPlayer.y - site.y).toFixed(2)} m`);
        });
      }

      if (site.id === 'watch') {
        it('has no narrow traps inside the watch hall or warden’s chamber', () => {
          for (const [rx, rz, ry, radius] of [[12.0, 1.5, 0.24, 6], [-11.5, 7.5, 0.24, 5]]) {
            const [x, z] = inCastle(site, rx, rz);
            assertNoNooks({ ...site, x, z, y: site.y + ry, radius }, castle, [x, z]);
          }
        });

        it('lets people walk on foot into the watch hall and warden’s chamber and back out', () => {
          const world = field(site, colliders);
          const spot = ([rx, rz]) => {
            const [x, z] = inCastle(site, rx, rz);
            return { x, z };
          };
          const player = createPlayer(world, spot([0, 12]));
          const hallWay = [[5.2, 1.5], [7.5, 1.5], [12.0, 1.5]];
          follow(world, player, hallWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(player.y - site.y - 0.24) < 0.02, `watch hall at ${(player.y - site.y).toFixed(2)} m`);
          follow(world, player, [...hallWay.slice(0, -1).reverse(), [0, 12]].map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(player.y - site.y) < 0.05, `yard from watch hall at ${(player.y - site.y).toFixed(2)} m`);
          const chamberWay = [[-5.2, 7.5], [-7.5, 7.5], [-11.5, 7.5]];
          follow(world, player, chamberWay.map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(player.y - site.y - 0.24) < 0.02, `warden chamber at ${(player.y - site.y).toFixed(2)} m`);
          follow(world, player, [...chamberWay.slice(0, -1).reverse(), [0, 12]].map(spot), { dt: 1 / 60, ahead: 0.6 });
          assert.ok(Math.abs(player.y - site.y) < 0.05, `yard from chamber at ${(player.y - site.y).toFixed(2)} m`);
        });
      }

      if (open.tower) {
        const { middle, door, foot, top, from, to } = open.tower;
        const world = field(site, colliders);
        const spot = (at) => {
          const [x, z] = inCastle(site, ...at);
          return { x, z };
        };

        /** Run from spot to spot without ever jumping. Gives how many seconds that takes. */
        function run(player, way) {
          const input = { forward: 1, right: 0, sprint: false, walk: false, jump: false };
          let time = 0;
          for (const { x, z } of way) {
            while (Math.hypot(x - player.x, z - player.z) > 0.5) {
              player.yaw = Math.atan2(player.x - x, player.z - z);
              stepPlayer(player, input, 1 / 60, world);
              time += 1 / 60;
              assert.ok(time < 60, `stuck ${(player.y - site.y).toFixed(1)} m up`);
            }
          }
          return time;
        }

        it('has a tower to climb on foot, and to come down again, on either side of its stairs', () => {
          for (const r of [3.3, 4.4, 5.5]) {
            const stairs = [];
            for (let turn = from; turn >= to; turn -= 8) stairs.push(spot(around(middle, r, turn)));
            const player = createPlayer(world, { x: site.x + site.radius + 20, z: site.z });
            Object.assign(player, spot(door), { y: site.y + foot });
            const time = run(player, [spot(around(middle, 4.4, 90)), ...stairs]);
            assert.ok(Math.abs(player.y - site.y - top) < 0.01, `${r} m from the middle people end ${(player.y - site.y).toFixed(1)} m up`);
            assert.ok(time < 30, `it takes ${time.toFixed(0)} s`);
            run(player, [...stairs.reverse(), spot(around(middle, 4.4, 90)), spot(door)]);
            assert.ok(Math.abs(player.y - site.y - foot) < 0.01, `they come down ${(player.y - site.y).toFixed(1)} m up`);
          }
        });

        it('has a rail that stops people who walk off its stairs towards the middle', () => {
          const player = createPlayer(world, { x: site.x + site.radius + 20, z: site.z });
          Object.assign(player, spot(door), { y: site.y + foot });
          run(player, [spot(around(middle, 4.4, 90))]);
          for (let turn = from; turn >= to + 20; turn -= 8) {
            run(player, [spot(around(middle, 4.4, turn))]);
            const other = { ...player, yaw: Math.atan2(player.x - spot(middle).x, player.z - spot(middle).z) };
            for (let t = 0; t < 1.5; t += 1 / 60) stepPlayer(other, { forward: 1, right: 0, sprint: false, walk: false, jump: false }, 1 / 60, world);
            assert.ok(other.y > player.y - 0.9, `${(player.y - site.y).toFixed(1)} m up they fall to ${(other.y - site.y).toFixed(1)} m`);
          }
        });

        it('shows the ledge and the other castles from the top of its tower', () => {
          const others = CASTLES.filter((c) => c !== site && c.z > -1500).map((c) => [c.label, c.x, c.y + c.height * 0.25, c.z]);
          for (const [what, x, y, z] of [['the ledge', LEDGE.x, LEDGE.y, LEDGE.z], ...others]) {
            const seen = Array.from({ length: 36 }, (_, i) => around(middle, 7.2, i * 10)).some((at) => {
              const [ex, ez] = inCastle(site, ...at);
              const ray = [x - ex, y - site.y - top - CAMERA.eye, z - ez];
              const far = Math.hypot(...ray);
              const { front, back } = look(positions, normals, [ex, site.y + top + CAMERA.eye, ez], ray.map((v) => v / far));
              return Math.min(front, back) > 100;
            });
            assert.ok(seen, `the castle's own stone hides ${what}`);
          }
        });

        it('lets out whoever falls down the middle of the tower', () => {
          const [mx, mz] = inCastle(site, ...middle);
          const height = explore(site, colliders, [[mx, mz, site.y + foot]], () => {});
          assert.ok(height(...inCastle(site, ...door)) > -Infinity, 'there is no way from there to its door');
        });
      }
    }

    it('flies its flags on poles above the walls', () => {
      assert.ok(castle.flags.length > 0);
      for (const { x, y, z, length, width, color } of castle.flags) {
        assert.ok([x, y, z, ...color].every(Number.isFinite) && length > width && width > 0);
        assert.ok(y > site.y + 10 && y < site.y + site.height + 10);
      }
    });

    it('comes out the same every time', () => {
      assert.deepEqual(buildCastle(site), castle);
    });
  });
}

describe('the windows after dark', () => {
  const castles = Object.fromEntries(CASTLES.map((site) => [site.id, buildCastle(site)]));
  /** The lit windows of a castle: the middle of each pane. `when` is 0 while everybody hides in the lake castle, and 1 once the great light burns. */
  function lit({ positions, panes }, when) {
    const found = [];
    for (let i = 0; i < positions.length / 3; i += 3) {
      if (panes[2 * i + when] < 60) continue;
      found.push([0, 1, 2].map((c) => (positions[3 * i + c] + positions[3 * (i + 2) + c]) / 2));
      i += 3; // a pane is two triangles
    }
    return found;
  }

  it('says of every corner how much light comes through it, now and once the great light burns', () => {
    for (const { id, positions, panes } of Object.values(castles)) {
      assert.ok(panes instanceof Uint8Array, id);
      assert.equal(panes.length, (positions.length / 3) * 2, id);
    }
  });

  it('are lit where the people are: in the lake castle', () => {
    assert.ok(lit(castles.lake, 0).length > 30, `${lit(castles.lake, 0).length} windows`);
    assert.deepEqual(['near', 'high', 'watch'].map((id) => lit(castles[id], 0).length), [0, 0, 0]);
  });

  it('are lit in all castles once everybody is back at home, but never all of them', () => {
    for (const [id, least] of [['near', 25], ['lake', 30], ['high', 15], ['watch', 15]]) {
      const [now, later] = [0, 1].map((when) => lit(castles[id], when).length);
      assert.ok(later >= least, `${id}: ${later}`);
      assert.ok(later >= now, id);
    }
  });

  it('are the same ones every time', () => {
    const [near] = CASTLES;
    assert.deepEqual(buildCastle(near).panes, castles[near.id].panes);
  });

  it('spills a little of that light on the stones around it, and nowhere else', () => {
    const { panes } = castles.lake;
    const values = [...panes].filter((v) => v > 0);
    assert.ok(values.some((v) => v < 60), 'the stones around a pane catch some of it');
    assert.ok(values.length < 0.2 * panes.length, 'most of the castle is wall');
  });
});
