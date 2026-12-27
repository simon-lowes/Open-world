// Checks on the end of the adventure: everybody follows the player up the tower, nobody gets hurt by running, and when the
// lamp burns they all sit down around it.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { turnBetween } from '../src/angles.js';
import { createGathering } from '../src/quest/gathering.js';
import { apart, DT, places, spot, visit } from './valley.js';

const { lamp, seats } = places;
const COURT = places.homes.find((h) => h.id === 'high-1').y;
const road = places.roads.find((r) => r.id === 'the tower').points;
const top = road.findIndex((p, i) => i > 90 && apart(p, lamp) > 4.5); // from here on it leads round the platform
const upstairs = road.slice(0, top);

/** The player with all three stones in the court. `lit` counts the seconds since the lamp was lit, or is -1. */
function lastRun({ from = spot('high', 0, 22, 8.4), seed = 1 } = {}) {
  let lit = -1;
  const play = visit(from, { only: 'high', stones: 3, seed, minds: () => lit < 0 });
  const gathering = createGathering(play.folk, places);
  const eight = play.group('high');
  const { tick } = play;
  play.tick = (hands) => {
    tick(hands);
    gathering.step(DT, play.player, 3, lit);
    if (lit >= 0) lit += DT;
  };
  return Object.assign(play, { gathering, eight, light: () => (lit = 0), up: () => eight.filter((f) => f.y > lamp.y - 0.3) });
}
const run = (play, each) => play.walk(upstairs, each).walk(road.slice(top, top + 3), each);

describe('the last run', () => {
  it('everybody comes up behind the player, none too near and none ahead, and running keeps the player whole', () => {
    const play = lastRun();
    let late = -1;
    run(play, () => {
      if (play.player.y < COURT + 1.2) return;
      for (const f of play.eight) if (f.y > COURT + 1) assert.ok(f.y < play.player.y + 0.4, `${f.id} is ahead`);
      if (play.player.y > COURT + 4) late = Math.max(late, play.gathering.climbing);
    });
    assert.ok(late >= 4, `only ${late} were on the stairs at once`);
    assert.ok(play.me.hp > 55, `${play.me.hp} left at the top`);
    const arrived = play.now;
    const times = [];
    play.wait(25, () => {
      while (times.length < play.up().length) times.push(play.now - arrived);
      for (const f of play.up()) assert.ok(apart(f, play.player) > 1.2, `${f.id} comes as near as ${apart(f, play.player).toFixed(1)} m`);
    });
    assert.ok(times.length >= 6, `only ${times.length} came up`);
    assert.ok(times[0] < 6 && times[5] < 18, `after ${times.map((t) => t.toFixed(0)).join()} s`);
  });

  it('even those get up again who have been beaten in the court, so that nobody climbs alone', () => {
    const play = lastRun();
    play.folk.lay(play.eight.map((f) => f.id));
    play.wait(3);
    assert.ok(play.eight.every((f) => f.act === 'heap'));
    run(play);
    play.wait(18);
    assert.ok(play.up().length >= 5, `only ${play.up().length} came up`);
  });

  it('nobody strikes on the platform', () => {
    const play = lastRun();
    run(play);
    const before = play.of('up').length;
    play.wait(20);
    assert.equal(play.of('up').length, before);
  });

  it('on the stairs, whoever is looked at stands still, and behind the player’s back they come nearer', () => {
    const play = lastRun();
    play.walk(upstairs.slice(0, 60));
    const ahead = Math.atan2(play.player.x - upstairs[60].x, play.player.z - upstairs[60].z);
    const nearest = () => Math.min(...play.eight.map((f) => f.behind));
    play.wait(1);
    for (let t = 0; t < 2; t += DT) play.tick({ yaw: ahead });
    const unseen = nearest();
    assert.ok(unseen < 4.5, `${unseen.toFixed(1)} m behind`);
    let least = 9;
    for (let t = 0; t < 6; t += DT) {
      play.tick({ yaw: ahead + Math.PI });
      if (t > 2) least = Math.min(least, nearest());
    }
    assert.ok(least > 2, `they came as near as ${least.toFixed(1)} m under the player's eyes`);
  });

  it('one that is struck rolls down the stairs, and gets up again', () => {
    const play = lastRun();
    play.walk(upstairs.slice(0, 60));
    const ahead = Math.atan2(play.player.x - upstairs[60].x, play.player.z - upstairs[60].z);
    let first = null;
    for (let t = 0; t < 12 && !play.of('hit').length; t += DT) {
      first = play.eight.reduce((a, b) => (b.behind < a.behind ? b : a));
      const near = apart(first, play.player) < 2.3;
      play.tick({ yaw: near ? Math.atan2(play.player.x - first.x, play.player.z - first.z) : ahead, strike: near });
    }
    assert.equal(play.of('hit').length, 1, 'it was near enough');
    const height = first.y;
    play.wait(1.5);
    assert.ok(first.y < height - 2, `it rolled down ${(height - first.y).toFixed(1)} m`);
    assert.notEqual(first.act, 'heap');
    play.wait(6);
    assert.equal(first.act, 'climb');
  });

  it('whoever comes down again meets them as they were before', () => {
    const play = lastRun();
    play.walk(upstairs.slice(0, 40));
    play.walk([...upstairs.slice(0, 39)].reverse().slice(0, 39 - 8), () => play.gathering.climbing > 0 || play.player.y > COURT + 0.5);
    play.player.x = spot('high', -36, 5, 8.4).x;
    play.player.z = spot('high', -36, 5, 8.4).z;
    play.player.y = COURT;
    play.wait(0.5);
    assert.equal(play.gathering.climbing, 0);
    assert.ok(play.eight.every((f) => !f.k.follows));
  });
});

describe('when the lamp burns', () => {
  const seated = (play) => play.eight.filter((f) => f.act === 'sit');

  function lightUp(play) {
    play.light();
    let nearest = 9;
    const starts = [];
    play.wait(40, () => {
      for (const f of play.eight) {
        if (f.y > lamp.y - 0.3) nearest = Math.min(nearest, apart(f, play.player) - f.k.radius);
        else assert.ok(f.y > COURT - 0.1, `${f.id} fell to ${f.y.toFixed(1)}`);
        if (f.act === 'walk' && f.gait && !starts.includes(f.id)) starts.push(f.id);
      }
      return seated(play).length < 8;
    });
    return { nearest };
  }
  function sit(play) {
    assert.equal(seated(play).length, 8, play.eight.map((f) => `${f.id} ${f.act} ${f.y.toFixed(1)}`).join());
    const taken = new Set();
    for (const f of play.eight) {
      const seat = seats.reduce((a, b) => (apart(f, b) < apart(f, a) ? b : a));
      taken.add(seat);
      assert.ok(apart(f, seat) < 1, `${f.id} sits ${apart(f, seat).toFixed(1)} m beside its seat`);
      assert.ok(Math.abs(f.y - lamp.y) < 0.3);
      assert.ok(Math.abs(turnBetween(f.yaw, Math.atan2(f.x - lamp.x, f.z - lamp.z))) < 0.5, `${f.id} looks away from the lamp`);
    }
    assert.equal(taken.size, 8, 'two share a seat');
  }

  it('they all walk past the player and sit down', () => {
    const play = lastRun();
    run(play);
    play.wait(6);
    const began = play.now;
    const { nearest } = lightUp(play);
    sit(play);
    assert.ok(play.now - began < 22, `after ${(play.now - began).toFixed(0)} s`);
    assert.ok(nearest > 0.3, `one goes through the player: ${nearest.toFixed(2)} m`);
    const strikes = play.of('hurt').filter((e) => e.now > began);
    assert.equal(strikes.length, 0);
  });

  it('those come as well who have fallen to pieces again', () => {
    const play = lastRun();
    run(play);
    play.folk.lay(play.eight.map((f) => f.id));
    lightUp(play);
    sit(play);
  });

  it('they sit where the player stands, and let the player stand there', () => {
    const play = lastRun();
    run(play);
    play.walk([seats[4]], () => apart(play.player, seats[4]) > 0.6);
    const { nearest } = lightUp(play);
    assert.equal(seated(play).length, 8);
    assert.ok(nearest > 0.2, `${nearest.toFixed(2)}`);
  });

  it('and in a game that was finished before, they sit there from the start', () => {
    const play = lastRun({ from: { x: seats[0].x, y: lamp.y, z: seats[0].z + 1.5 } });
    play.gathering.sitDown();
    play.light();
    play.wait(2);
    sit(play);
    assert.equal(play.up().length, 8);
  });

  it('they stay when the player goes down and comes back', () => {
    const play = lastRun({ from: spot('high', 0, 22, 8.4) });
    play.gathering.sitDown();
    play.light();
    Object.assign(play.player, { x: 0, y: 250, z: 1430 });
    play.wait(3);
    sit(play);
  });
});
