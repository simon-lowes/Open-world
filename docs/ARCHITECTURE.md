# How the game is put together

The game is a plain web page: `index.html`, JavaScript modules in `src/`, and three.js in `vendor/`. There is no build step. `npm start` serves it and `npm test` checks it.

Everything you see and hear is made by code. There are no model files, no pictures and no sound files.

## Directions and units

Metres. **x is east, y is up, z is south.** The opening view stands on the ledge at z = +1430 and looks north, along −z. A camera or player `yaw` of 0 looks north, and a positive yaw turns left, so forward is `(-sin yaw, 0, -cos yaw)`.

The sun does not move by itself. The game opens in the afternoon, with the sun to the **left of the opening view and a little behind it**, 32 degrees up: faces turned west and south are lit, and shadows fall to the east. It gets later only when the player rests at a fire. See [Times of day](#times-of-day).

## Files

| File | What it does | Needs a browser |
| --- | --- | --- |
| `src/config.js` | Sizes, movement speeds, colours, kinds of tree and ground | no |
| `src/layout.js` | The map: ledge, castles, things to find between them, the keeper's camp, river, lake, streams, paths, cliffs, mountains, homes of animals | no |
| `src/world/valley.js`, `curves.js`, `noise.js` | The planned shape of the valley, its water and its paths | no |
| `src/world/mesh.js`, `mountains.js` | Turns the plan into triangles; wears the mountains down like rain does | no |
| `src/world/step.js` | The step of rock that the waterfall drops from | no |
| `src/world/scatter.js` | Where trees and rocks stand | no |
| `src/world/bake.js` | Where the sun or the moon reaches at each time of day, and the highest thing at every spot | no |
| `src/world/index.js` | Makes the whole world and answers questions about it | no |
| `src/castles/` | Builds castle shapes, what stands in their yards, and what you bump into | no |
| `src/finds/` | Builds the bridge, the ruined hall, the camp and the small things along the ways, with the tools of the castles | no |
| `src/castles.js` | Turns the shapes of castles, bridge, ruins and camp into meshes; flags | yes |
| `src/flames.js` | The flames of every fire | yes |
| `src/quest/` | The adventure: its places, its words, the stone folk, the fight, and what happens when | no |
| `src/saves.js` | Keeps saved games | no |
| `src/folk/` | What the stone folk look like, and how they move. Only `drawing.js` needs a browser | no |
| `src/folk.js` | Draws the stone folk | yes |
| `src/things/` | Shapes and movements of the keeper, the people in the lake castle and its gate, the player's hand, the warm stones, the lamp, the smoke and what flies about in a fight. Files that import three.js need a browser | some |
| `src/things.js`, `src/hand.js` | Draw them | yes |
| `src/tell.js`, `src/hud.js`, `src/sounds.js`, `src/hearing.js` | How the player notices what happens: signs on the screen, and sounds | `hud.js`, `sounds.js` |
| `src/view.js`, `src/attend.js`, `src/dawn.js` | The camera in the player's eyes; turning the view to whoever starts to talk; the light at the end | no |
| `src/times.js` | The four times of day: every number about their light | no |
| `src/weather.js` | When it is clear, misty or rainy, and how thick the mist is | no |
| `src/daylight.js` | Hands the light of one of those times to the world, and what mist and rain make of it | yes |
| `src/rain.js` | The falling drops and their splashes | yes |
| `src/air.js` | Sunlight, soft baked shadows, courtyard and overhang sky-occlusion, haze, directional sun/moon light shafts, cloud shadows, wrapped indoor fire light, and eyes in the dark, for every material | yes |
| `src/land.js` | Cuts both valleys into frustum-culled land meshes | yes |
| `src/water.js`, `src/water/` | River, streams, lake, high tarn, mirrored hills and castles, and falls | yes |
| `src/plants.js`, `src/plants/` | Trees, grass, flowers, rocks | yes |
| `src/animals/` | How animals live and what they look like. Only `drawing.js` and `ripples.js` need a browser | no |
| `src/animals.js` | Turns the animals into meshes and moves them | yes |
| `src/sky.js`, `src/sky/` | Sky, stars, clouds, and birds that never land | yes |
| `src/player.js` | Walking, jumping, bumping into things | no |
| `src/controls.js`, `src/ui.js`, `index.html` | Keys, mouse, menus | yes |
| `src/quality.js` | Scales pixels, plants, shadow-map size, and shader effects when the computer cannot keep up | yes |
| `src/main.js` | Puts it all together and draws each frame | yes |
| `tests/` | Checks on each part, the player and the finished page. Files without `.test` in their name hold what several of them use | only `page.test.js`, `ui`, `hud`, `controls` and `sounds` |
| `tools/` | A small web server, pictures of one part at a time, and the script that makes `src/folk/poses.js` | |

"No" files must run in Node, so they never import three.js or touch the page. That is what lets the tests walk the valley without a browser.

Castles, water, plants, animals and sky are parts of the picture. Each is an object `{ object, update(dt, time, camera, renderer) }`: `src/main.js` puts `object` in the scene and calls `update` once per frame, just before it draws. A part that has to do something at another time of day, such as birds that go to sleep, also has a `setTime(time)`, and gets one of `TIMES` in `src/times.js`. One that has to know how hard it rains, such as butterflies that hide, has a `setRain(falling)`, and gets a number from 0 to 1. Anything a part has to draw for itself, such as the castle's mirror image in the lake, belongs in `update`.

Import three.js as `import * as THREE from '../vendor/three/three.module.js'`. It is version 0.187.0. Do not use anything from `three/addons`.

## The world object

`createWorld(onProgress)` in `src/world/index.js` returns this. `tools/fakeworld.js` returns a small stand-in with the same shape.

```js
world.heightAt(x, z)        // height of the drawn ground
world.normalAt(x, z, out)   // [x, y, z] of the ground facet
world.groundAt(x, z, out)   // { y, normal, color: [r, g, b] in linear light, kind: one of GROUND }
world.waterAt(x, z)         // height of the water surface, or -Infinity where there is none
world.inside(x, z)          // false beyond the edge of the playable land
world.collidersNear(x, z)   // colliders to check around a point

world.trees     // { count, x, y, z, size, turn, kind, tint }  one array entry per tree; kind indexes TREE_KINDS
world.farTrees  // the same, for slopes nobody can reach
world.rocks     // { count, x, y, z, size, turn, tint }        size is the rock's radius in metres
world.castles   // what src/castles/build.js returned, one per castle
world.finds     // the same, for the bridge, the ruins, the camp and the things along the ways
world.places    // spots the player can jump to: [{ id, label, x, z, yaw, pitch }], the opening view first
world.valley    // the plan behind the land: distances to water and paths, trails, cliffs
world.tops      // the highest thing at every spot, of ground, roofs and trees, every 2 m: tops.at(x, z). The stand-in has none
world.water     // { channels: [{ id, points: [{ x, z, y, half, depth }] }], lakes: [{ level, outline: [[x, z]] }],
                //   falls: [{ x, z, top, bottom, dir: [x, z], width }] }
```

Channel points run downstream, about 6 m apart. `y` is the water surface and never rises along the way. `half` is half the width of the water. The ground is already cut to hold the water: the bed is `depth` below the surface in the middle, and the banks rise at about 25 degrees from the water's edge. `dir` on a fall is the direction the water leaps.

A collider is one of:

```js
{ kind: 'box', x, z, hx, hz, cos, sin, y0, y1 } // box turned about y; its own x axis is (cos, sin) in (x, z)
{ kind: 'cyl', x, z, r, y0, y1 }
```

## Castles

`CASTLES` in `src/layout.js` says where they stand and which way their gates face. A castle with `open: true` can be entered. It also has a `yard`, the outline of the ground that people have trodden bare, and `trees` that stand inside.

A spot in a castle is given as metres to the right of its middle and metres towards its gate. `inCastle()` turns that into x and z in the world.

| File | What it holds |
| --- | --- |
| `near.js`, `lake.js`, `high.js`, `watch.js` | The plan of each castle: its colours, walls, towers and halls |
| `rooms.js` | Inner walls, floors, ceilings, folded door leaves, hearths, bedrolls, high seat, and oak furniture for the rooms of all four castles |
| `lookout.js` | The tower in the high castle that people can climb, with its winding stairs |
| `things.js` | The well, stalls, cart, spears and everything else that stands about |
| `refuge.js` | What the people who fled into the lake castle have put up in its yard: a cooking fire, tents, washing, a boat, leeks, wardrobes |
| `people.js` | Who those people are and where each of them stands |
| `lakegate.js` | The gate of the lake castle, which opens while people play, and the wardrobes behind it |
| `fires.js`, `glow.js` | What burns, and the warm light that fires throw on the stones around them by day |
| `windows.js` | Which windows have a light behind them after dark |
| `parts.js` | The kit they are put together from: curtain walls, towers, halls, gates, passages, stairs, roofs, paving |
| `walls.js` | Outlines, and the walls, floors and roofs drawn along them |
| `shape.js`, `build.js` | Collects the triangles, the colliders (with optional `surface` tags such as `'wood'`), the flags and the fires of one castle |

- **What you see and what you bump into are made separately.** Whoever draws something that a player can reach adds a collider for it too, with `solidBox` or `solidRound`. A step up of 0.45 m or less can be walked up, and nobody can jump onto anything higher than 1.3 m.
- `tests/castles.test.js` goes wherever a player can get to and looks around from there, with the help of `tests/stones.js`. It fails when it sees a hole or a wall from its inside, walks through something it sees, or falls through a floor.
- To add another castle, write its plan, name it in `build.js`, and give it an entry in `CASTLES`, with a `yard` unless its courts are paved. Then add it to `OPEN` in that test, with what people should find there.
- **The gate of the lake castle has three states**: `shut`, `ajar` and `open`. `world.gate.set(state)` says which of its colliders are there, those of the people behind it too. `src/quest/adventure.js` decides when it opens, and `src/things/yard.js` turns its leaves and draws the people. `tests/lakegate.test.js` checks all three states.
- By day the light of fires is part of the colours of the stones, worked out once. So more fires cost nothing while playing. After dark they are warm lights as well: see [Warm light](#warm-light).
- A castle says when it is `home` to somebody: `now`, or `later`, once the great light burns. After dark, most of its windows are lit then.
- `valley.toTrail(x, z)` counts a yard as part of the paths, so the ground there is bare and no wild tree or rock lands in it.

## Things to find

`FINDS` in `src/layout.js` lists what there is along the paths across both valleys: the bridge, the ruined hall, the waterfall, the pass arch, and the standing stones. Like a castle, each has a middle, a height and a front, so `inCastle()` works there too. The comments beside it explain the other fields. Whatever it lists also shows up in the menu, grouped into `The valley` and `Beyond the pass` (`z < -1500`).

| File | What it holds |
| --- | --- |
| `src/finds/bridge.js`, `src/finds/ruins.js`, `src/finds/arch.js`, `src/finds/ring.js` | The plans of the bridge, the ruined hall, the northern pass arch, and the standing stones |
| `src/finds/broken.js` | Parts for a ruin: walls that have lost their tops, broken columns, fallen stones |
| `src/finds/build.js` | Builds those that have a plan |
| `src/world/step.js` | The low cliff of the waterfall, and the slope beside it that people can walk up |

- The waterfall is made of land and water only. One stream ends `over` it, and the next one starts `from` its pool. `src/world/valley.js` puts the falling water between them, as it does where the other streams leave the cliffs around the valley.
- `CLEARINGS` keeps woods out of a few places, so that people on the path see the ruins and the waterfall from afar. Trees that should stand there all the same are put down by hand, in `trees`.
- A path that a find `carries` is not drawn on the ground below it.
- `tests/finds.test.js` walks over the bridge, into the hall, behind the water, through the pass arch, and into the standing stones, and checks that people on the path see the hall and the waterfall. `tests/walks.js` holds the walks, and `tests/stones.js` looks for holes, as it does in the castles.
- To add another, give it an entry in `FINDS` and a path in `TRAILS`. If it is built of stone, write a plan in `src/finds/` and name it in `build.js`.

## The adventure

One main quest from the smoke below the ledge to the lamp on the high castle's tower, followed by a second task clearing three deep-cold groups (`ward` slab-wards and `elder` deep-cold elders) that sit out of sight of the tower. How it ends is not told here, so that it can surprise you.

What happens is worked out in `src/quest/`, without a browser and without drawing anything. So a test can play the whole quest in a few seconds, in every order, with players who fight well and players who do not.

```js
const session = createSession({ world, places, saves, player, onLook, onBegin })
session.adventure                  // the game that is being played
const events = session.step(dt, input) // one tick; returns what happened: [{ what: 'hit', foe, soft, x, z }, ...]
adventure.signs                    // what the player can see on the screen: marks, prompt, talk, warmth, task
adventure.things                   // what there is to draw: stones, pebbles, fires, keeper, sword, lamp
```

`src/main.js` hands the events to `src/tell.js` (sounds and signs) and to `src/things.js` (chips, dust, flames), and both read the rest from `signs` and `things`.

| File in `src/quest/` | What it holds |
| --- | --- |
| `words.js`, `says.js`, `talk.js` | Every word that is said, by the keeper and by the people in the lake castle; who says what when; how a talk runs. To change a line, change `words.js` |
| `places.js` | Where everything is: the keeper, the three stones, the pebbles (`32` total), the fires (`22` hearths), and where each of the stone folk rests |
| `adventure.js`, `state.js`, `signs.js` | What happens when; how far the player has come, which is also what is saved (`deep`/`peace` stages compatible with older saves); where the marks point |
| `fight.js` | The rules of the fight: how long a blow takes and what it does, what each kind of the stone folk (`small`, `man`, `ward`, `big`, `elder`) does, and how much they can take |
| `folk.js`, `legs.js`, `roads.js` | Who wakes and who rests; how they get about; the footprints they follow, so that they find doors and climb stairs |
| `gathering.js` | The end |
| `session.js` | Goes on with a saved game or begins a new one, and keeps it every 20 seconds unless there is a fight |

- **Ids are for ever.** Saved games name stones, pebbles, fires and folk by their ids in `places.js`. Never change one, and never use one again.
- The health of the player is called warmth. At zero the player wakes at the last fire they passed, and keeps every stone they had.
- **Resting.** Whoever looks into a fire of `places.hearths` can rest there until another time of day, and gets up warm. The rules are at `HEARTH`, `RESTS` and `SAFE` in `adventure.js`: not while one of the stone folk is up close by, and not on the torches along the walls. `state.time` holds the time of day, and is saved. `tests/rest.test.js` checks it all.
- **Sound.** `src/hearing.js` measures overhead cover with `enclosure(world, player)` from `world.tops`: indoors it turns rain into drumming on the roof, hushes outside wind by 85% (leaving fires clear), and softens birdsong. `soundsAround()` adds daytime `birds` in the lower valley and gentle `wind` at evening and night. `createFeet()` plays `splash` in water, `plank` on colliders tagged `'wood'`, `flags` on elevated stone floors and bare rock, and `tread` on earth and paths.
- `tests/journeys.test.js` finishes both quests in every order, on foot or with "Go to" from the menu, and checks that nobody who carries a stone walks for two minutes without meeting somebody. `tests/quest.js` holds the player that does it, and `tests/bots.js` three players who fight: a clumsy, an average and a good one.
- To make a fight easier or harder, change the numbers at the top of `fight.js`, then look at what `npm test` says about those three.
- The stone folk are never among the colliders, like the animals, so nobody can be shut in by them.
- Before every blow, both arms go up. That is the sign to guard, or to step aside. The big ones slow down a player who walks into them (`room` and `press` in `fight.js`), so that their arms stay in view.
- What people say waits for its turn on the screen. A line that is only true at that moment is `urgent` and goes first, and tips about the keys have their own place below.

### Saving

`src/saves.js` writes to the browser's own storage, and on claude.ai also to a place that only the player can read, so that the game comes back on another computer. The game never waits for either. It keeps two games, the newest one and the one before it, so starting again throws nothing away. A saved game that cannot be read is left alone.

### Drawing the stone folk

All of one size are one instanced mesh of boulders. For each of them `src/folk/motion.js` works out where every boulder is, and the shader reads that from a small texture. The poses in `poses.js` are made by `node tools/make-poses.mjs` from the joints in `tools/folk-joints.mjs`: change them there.

### Warm light

By day up to four warm things can light what is around them at one time, and after dark up to eight, for then every fire counts. `src/things/lights.js` picks those that matter most, and lets one fade out before another takes its place. `src/air.js` adds their light to everything, and most of it to the side that faces them. More of them would cost every pixel something, so from further away one sees a fire by the glow in the air around it: `makeHalos` in `src/things/points.js`.

## Animals

`HERDS` and `FAMILIES` in `src/layout.js` say where they live. Change a line there to move a herd. Its home must be open ground, or for swans and ducks deep enough water; `npm test` tells you when it is not. Put homes beside paths and banks: an animal 40 m away is only a speck on the screen.

| File | What it holds |
| --- | --- |
| `herd.js` | Deer, goats, foxes and rabbits. `HABITS` says how fast and how shy each kind is, and how far it wanders |
| `family.js` | Swans and ducks. The young swim in a line behind the second bird |
| `flock.js`, `fish.js`, `butterflies.js` | Small birds in the grass, leaping fish, butterflies. They turn up around the player, so a few are enough for the whole valley |
| `ground.js` | Which ground is open to an animal, and sums with angles |
| `beasts.js`, `swimmers.js`, `body.js` | Their bodies, made of rings from nose to tail |
| `drawing.js` | Draws all animals of one kind in one call. The shader bends their legs, necks and tails |
| `ripples.js` | Rings, wakes, splashes, and the mirror images of what swims |
| `src/sky/birds.js`, `src/sky/plumage.js` | Birds that never land, and the wings of everything that flies |

- An animal is a plain object with numbers: where it is, which way it looks, how far its neck is down. `step(dt, player)` changes them and `drawing.js` shows them. So a test can chase a herd without a browser, and the same seed always gives the same herd.
- Animals are never among the colliders. They get out of the way, so the player cannot bump into one.
- They take fright much later from someone who walks slowly.
- Herds far from the player stand still, and far animals are drawn a little larger than life, or they would be lost in the valley.
- Rabbits keep the grass short around their burrows: `cropped()` in `src/plants/cover.js`.
- `src/plants/flowers.js` finds real flowers for the butterflies. It grows and bends them with the same sums as the shader in `src/plants/material.js`, so change both together.
- Mirror images and ripples are drawn after the water, a little nearer to the eye: `onWater()` in `ripples.js`.

## Times of day

`TIMES` in `src/times.js` lists the light of the morning, the afternoon, the evening and the night. Within each of them the sun or the moon stands still. `src/daylight.js` hands those numbers to every material at once, and `src/world/bake.js` works out where the light reaches. That takes about a tenth of a second, and happens while the screen is dark, because the player is resting.

- To make a night brighter or an evening redder, change the numbers there. The comments tell what each of them does. `tests/times.test.js` says whether one still sees the way.
- All four have the same fields. A number for a shader needs no more than its name in `shown`: it becomes a uniform by itself.
- Colours that a material makes up by itself look the same at noon and at midnight, and glow in the dark. So take light from the uniforms, or let `MeshLambertMaterial` do it.
- The moon stands where the sun is in the afternoon, so both cast the same shadows.
- `uDark` says how much fires and windows shine, `uPale` how much of their colour things lose. Both are 0 by day.

## Weather

`createWeather()` in `src/weather.js` says how much `mist` and how much `rain` there is, each from 0 to 1. It opens clear, is clear for more than half of the time, and takes 45 seconds to turn. When the player sleeps it may be another one at once. The pause menu can hold on to one kind.

- **It changes only what there is to see and to hear**, never the fight or the quest. And nothing may hide the valley in the last part of the quest: `staysClear()`.
- **Clear weather costs nothing and looks as it always did.** All its uniforms are 0 then, and the shaders skip their share. When you change something here, compare pictures of clear weather with the ones from before.
- The mist lies in the low ground, and thins on the way up: `MIST`. Seen from above it is a white lake. Whoever stands in it sees for about 140 m, so that nobody gets lost: `mistAt()`.
- How a time of day looks under rain clouds is worked out from its own numbers, in `covered()` in `src/times.js`. Only the colour of the grey sky, `rain`, is chosen by hand. `tests/times.test.js` says whether one still sees the way.
- The clouds come before the drops, and at the end the drops stop first: `falling()`. What has to know when it is wet should ask for that, or for `uFalling`, and not for `rain`.
- Every drop ends at the highest thing below it, which it reads from `world.tops`. So it is dry under roofs, in gateways and under trees. There is only a fixed number of drops, all of them around the player.
- The rain is heard in the open, or on whatever is over the player's head: `soundsOfRain()` in `src/hearing.js`.

## Light

- Use `withAir(new THREE.MeshLambertMaterial({ vertexColors: true }))` for solid things. It adds haze, cloud shadows and baked sun. If you need your own shader change, set `onBeforeCompile` **before** calling `withAir`.
- For a `ShaderMaterial`, spread `...airUniforms` into the uniforms, paste `AIR_GLSL` into the fragment shader, finish with `applyAir(color, worldPos)`, and then include `<tonemapping_fragment>` and `<colorspace_fragment>`.
- Steep rock near the player gets extra light in the shade, as if the valley threw it back. Without it, rock beside a path is almost black. Castle walls get it too, most of all those turned away from the sun: `withAir(material, { walls: true })`.
- Never copy `airUniforms` values. Share the objects, so one change reaches everything.
- Within about 54–76 m of the player, shadows are real-time (`castShadow`, `receiveShadow`), and distant buildings stop casting real-time shadows once baked ones take over. Beyond that they come from a filtered baked lookup.
- A real-time shadow starts 17 cm behind the thing that throws it, or leaves would be full of spots. On walls it starts at once: with that gap, a line of sunlight shows along the foot of a wall on its shady side.

## The look

Simple, stylised, clear shapes, in the spirit of a painted travel poster. **Not realistic, and not toy-like.**

- Flat facets with one colour each. No textures. Give neighbouring facets slightly different shades (2 to 5%) so large surfaces are not dead.
- Colours come from `PALETTE`, or close to them. Warm where the sun falls, cool in shade. Nothing neon.
- Silhouettes matter most, because most things are seen from far away.
- **Never lay one surface flat on top of another.** From 2 km away the depth buffer cannot tell surfaces apart that are less than about half a metre apart, and they flicker. Cut details into the shape, or let them stand at least 0.4 m proud.
- Merge things that never move into as few meshes as possible. The whole frame has to stay under 250 draw calls and 1.3 million triangles; `tests/page.test.js` checks it.
- No random numbers from `Math.random()`. Use a seeded generator, so the world is the same for everyone.

## Looking at your work

`tools/harness.html` shows one part on its own. Write a small demo in `tools/demos/<name>.js` that exports `demo(bench)`, then:

```sh
node tools/shot.mjs "tools/harness.html?demo=blocks&cam=80,140,120&look=0,100,-60" shots/blocks.png
```

Add `&world=real` for the real valley, `&ground=0` for no land, `&fov=20` to zoom, `&time=12` to fix the clock, `&day=night` for another time of day, `&weather=mist` or `&weather=rain` for another weather, `&above=1` to count the heights in `cam` and `look` from the ground. `demo=all` shows the whole picture, and `demo=animals&show=poses&kind=fox` one animal in every pose. The command prints any error the page logged, and the number of draw calls and triangles. Pictures in `shots/` are never committed.
