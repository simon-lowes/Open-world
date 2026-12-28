// Checks on the weather: how mist and rain come over the valley and go again, and when they have to stay away.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createWeather, falling, MIST, mistAt, staysClear, WEATHERS } from '../src/weather.js';

const TICK = 0.1; // seconds
const MINUTE = 60;
const VISITS = Array.from({ length: 40 }, (_, i) => i + 1);

/** Lets so many seconds pass, and has a look after every step. */
function pass(weather, seconds, clear = false, look = () => {}) {
  for (let i = 0; i < Math.round(seconds / TICK); i++) {
    weather.step(TICK, clear);
    look(weather, i * TICK);
  }
  return weather;
}

/** The kinds of weather that follow each other in so many seconds. */
function spells(weather, seconds) {
  const list = [weather.kind];
  pass(weather, seconds, false, ({ kind }) => kind !== list.at(-1) && list.push(kind));
  return list;
}
const amounts = ({ mist, rain }) => ({ mist, rain });
const raining = (seed = 1) => {
  const weather = createWeather({ seed });
  while (weather.rain < 1) weather.step(TICK);
  return weather;
};

describe('the weather', () => {
  it('is clear when the game opens, and for the first three minutes', () => {
    for (const seed of VISITS) {
      const weather = createWeather({ seed });
      assert.equal(weather.kind, 'clear');
      pass(weather, 3 * MINUTE, false, (w) => assert.deepEqual(amounts(w), WEATHERS.clear));
    }
  });

  it('brings both mist and rain before long, in turns, and clears up again', () => {
    const first = new Set();
    for (const seed of VISITS) {
      const list = spells(createWeather({ seed }), 60 * MINUTE);
      first.add(list[1]);
      assert.deepEqual(new Set(spells(createWeather({ seed }), 20 * MINUTE)), new Set(['clear', 'mist', 'rain']), `visit ${seed}`);
      const bad = list.filter((kind) => kind !== 'clear');
      bad.forEach((kind, i) => i && assert.notEqual(kind, bad[i - 1], `visit ${seed}: ${list}`));
      list.forEach((kind, i) => kind === 'rain' && assert.ok(i === 0 || list[i - 1] === 'clear', `it rains only out of a clear valley: ${list}`));
    }
    assert.deepEqual(first, new Set(['mist', 'rain']), 'and either of them can be the first');
  });

  it('leaves the valley clear for more than half of the time', () => {
    let clear = 0;
    let all = 0;
    for (const seed of VISITS) {
      pass(createWeather({ seed }), 60 * MINUTE, false, ({ mist, rain }) => {
        all++;
        if (mist + rain === 0) clear++;
      });
    }
    assert.ok(clear / all > 0.5 && clear / all < 0.7, `it is clear for ${Math.round((100 * clear) / all)}% of the time`);
  });

  it('comes and goes slowly', () => {
    const weather = createWeather({ seed: 3 });
    let before = amounts(weather);
    pass(weather, 40 * MINUTE, false, (w) => {
      for (const what of ['mist', 'rain']) {
        assert.ok(w[what] >= 0 && w[what] <= 1);
        assert.ok(Math.abs(w[what] - before[what]) <= TICK / 30 + 1e-9, `${what} goes from ${before[what]} to ${w[what]} in one step`);
      }
      before = amounts(w);
    });
  });

  it('stays for a while when it has come', () => {
    for (const seed of VISITS) {
      const full = { mist: 0, rain: 0 };
      const weather = createWeather({ seed });
      pass(weather, 20 * MINUTE, false, ({ mist, rain }) => {
        if (mist === 1) full.mist += TICK;
        if (rain === 1) full.rain += TICK;
      });
      assert.ok(full.mist > 1.3 * MINUTE && full.rain > 1.3 * MINUTE, `visit ${seed}: ${JSON.stringify(full)}`);
    }
  });

  it('is not the same on every visit', () => {
    const course = (seed) => {
      const list = [];
      pass(createWeather({ seed }), 30 * MINUTE, false, ({ mist, rain }) => list.push(mist, rain));
      return list.map((v) => Math.round(v * 1000)).join();
    };
    assert.equal(course(5), course(5));
    assert.equal(new Set([5, 6, 7, 8].map(course)).size, 4);
  });

  it('is another one at once when the player has slept, and often a clear one', () => {
    const count = { clear: 0, mist: 0, rain: 0 };
    for (const seed of VISITS) {
      const weather = createWeather({ seed });
      let last = 'clear';
      for (let i = 0; i < 10; i++) {
        weather.rest();
        assert.deepEqual(amounts(weather), WEATHERS[weather.kind]);
        assert.ok(weather.kind === 'clear' || weather.kind !== last, 'mist and rain take turns');
        count[weather.kind]++;
        last = weather.kind;
        pass(weather, MINUTE, false, (w) => assert.equal(w.kind, last, 'and it stays for a while'));
      }
    }
    const share = (kind) => count[kind] / (10 * VISITS.length);
    assert.ok(share('clear') > 0.35 && share('clear') < 0.6 && share('mist') > 0.15 && share('rain') > 0.15, JSON.stringify(count));
  });

  it('clears up when it has to, and stays clear for as long', () => {
    const weather = raining();
    pass(weather, MINUTE, true);
    assert.deepEqual(amounts(weather), WEATHERS.clear);
    pass(weather, 40 * MINUTE, true, (w) => assert.deepEqual(amounts(w), WEATHERS.clear));
    for (let i = 0; i < 20; i++) {
      weather.rest(true);
      assert.deepEqual(amounts(weather), WEATHERS.clear);
    }
    pass(weather, 3 * MINUTE, false, (w) => assert.deepEqual(amounts(w), WEATHERS.clear, 'nor does it change right after that'));
    assert.ok(new Set(spells(weather, 20 * MINUTE)).size === 3, 'but it does go on');
  });

  it('is clear at once in another game', () => {
    const weather = raining();
    weather.begin();
    assert.equal(weather.kind, 'clear');
    pass(weather, 3 * MINUTE, false, (w) => assert.deepEqual(amounts(w), WEATHERS.clear));
  });

  it('is what the player has chosen in the menu, until they let it come as it comes', () => {
    for (const kind of ['rain', 'mist', 'clear']) {
      const weather = createWeather({ seed: 2 });
      weather.choose(kind);
      assert.equal(weather.chosen, kind);
      assert.deepEqual(amounts(weather), WEATHERS[kind], 'at once');
      const same = (w) => assert.deepEqual(amounts(w), WEATHERS[kind]);
      pass(weather, 30 * MINUTE, false, same);
      weather.rest();
      same(weather);
      weather.begin();
      same(weather);
      weather.choose(null);
      assert.equal(weather.chosen, null);
      same(weather);
      assert.equal(new Set(spells(weather, 25 * MINUTE)).size, 3, `it goes on by itself after ${kind}`);
    }
  });

  it('clears up when it has to, also when the player has chosen something else before', () => {
    for (const kind of ['rain', 'mist']) {
      const weather = createWeather({ seed: 2 });
      weather.choose(kind);
      pass(weather, MINUTE);
      weather.step(TICK, true);
      assert.ok(weather.mist + weather.rain > 0.9, 'not all at once');
      pass(weather, MINUTE, true);
      assert.equal(weather.chosen, null, 'and the menu says so');
      assert.deepEqual(amounts(weather), WEATHERS.clear);
      weather.choose(kind);
      pass(weather, 5 * MINUTE, true, (w) => assert.deepEqual(amounts(w), WEATHERS[kind], 'whoever chooses it now gets it'));
    }
    const weather = createWeather({ seed: 2 });
    weather.choose('clear');
    pass(weather, MINUTE, true);
    assert.equal(weather.chosen, 'clear', 'and whoever wants it clear keeps that');
  });

  it('takes a kind that it does not know as it comes', () => {
    const weather = createWeather({ seed: 2 });
    for (const odd of ['hail', 'toString', '', undefined]) {
      weather.choose(odd);
      assert.equal(weather.chosen, null);
      assert.deepEqual(amounts(weather), WEATHERS.clear);
    }
  });
});

describe('the last part of the adventure', () => {
  const at = (stones, lit = -1) => ({ things: { stones: ['bridge', 'ruins', 'waterfall'].slice(0, stones) }, lit });

  it('has a clear valley from the third stone on until some minutes after the lamp is lit', () => {
    assert.deepEqual([0, 1, 2, 3].map((n) => staysClear(at(n))), [false, false, false, true]);
    assert.ok(staysClear(at(3, 0)) && staysClear(at(3, 200)));
    assert.ok(!staysClear(at(3, 1000)), 'and later there is weather again');
  });
});

describe('the rain', () => {
  it('falls once the clouds have come, and is over before they go', () => {
    assert.deepEqual([0, 0.2, 0.4, 1].map(falling), [0, 0, 0, 1]);
    let before = 0;
    for (let rain = 0.4; rain <= 1; rain += 0.05) {
      assert.ok(falling(rain) >= before && falling(rain) <= 1, `${falling(rain)} at ${rain}`);
      before = falling(rain);
    }
    assert.ok(falling(0.7) > 0.3 && falling(0.7) < 0.7, 'and it comes and goes bit by bit');
  });
});

describe('the mist', () => {
  it('lets whoever stands in it see for 140 metres, wherever that is', () => {
    for (let eye = 90; eye < 300; eye += 2.5) {
      const here = mistAt(eye) * Math.exp(-(eye - MIST.valley) / MIST.thins);
      assert.ok(here <= 1 / 140 + 1e-9, `with the eyes at ${eye} m one sees for ${1 / here} m`);
    }
  });

  it('is as thick as it gets for whoever looks down on it', () => {
    assert.equal(mistAt(251), MIST.thick);
    assert.equal(mistAt(180), MIST.thick);
    assert.ok(MIST.thick * MIST.thins > 0.1, 'thick enough to hide the bottom of the valley at a flat angle');
    assert.ok(mistAt(115) < 0.5 * MIST.thick);
  });
});
