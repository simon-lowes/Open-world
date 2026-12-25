# How the game is put together

The game is a plain web page: `index.html`, JavaScript modules in `src/`, and three.js in `vendor/`. There is no build step. `npm start` serves it and `npm test` checks it.

Everything you see is made by code when the page loads. There are no model files and no pictures.

## Directions and units

Metres. **x is east, y is up, z is south.** The opening view stands on the ledge at z = +1430 and looks north, along −z. A camera or player `yaw` of 0 looks north, and a positive yaw turns left, so forward is `(-sin yaw, 0, -cos yaw)`.

The sun never moves. It stands to the **left of the opening view and a little behind it**, 32 degrees up, so faces turned west and south are lit and shadows fall to the east.

## Files

| File | What it does | Needs a browser |
| --- | --- | --- |
| `src/config.js` | Sizes, movement speeds, colours, kinds of tree and ground | no |
| `src/layout.js` | The map: ledge, castles, river, lake, streams, paths, cliffs, mountains | no |
| `src/world/valley.js`, `curves.js`, `noise.js` | The planned shape of the valley, its water and its paths | no |
| `src/world/mesh.js`, `mountains.js` | Turns the plan into triangles; wears the mountains down like rain does | no |
| `src/world/scatter.js` | Where trees and rocks stand | no |
| `src/world/bake.js` | Where the sun reaches | no |
| `src/world/index.js` | Makes the whole world and answers questions about it | no |
| `src/castles/` | Builds castle shapes and what you bump into | no |
| `src/castles.js` | Turns castle shapes into meshes; flags | yes |
| `src/air.js`, `src/sunlight.js` | Sunlight, haze, cloud shadows, for every material | yes |
| `src/land.js` | Turns the land into meshes | yes |
| `src/water.js`, `src/water/` | River, streams, lake and falls | yes |
| `src/plants.js`, `src/plants/` | Trees, grass, flowers, rocks | yes |
| `src/sky.js`, `src/sky/` | Sky, clouds, birds | yes |
| `src/player.js` | Walking, jumping, bumping into things | no |
| `src/controls.js`, `src/ui.js`, `index.html` | Keys, mouse, menus | yes |
| `src/quality.js` | Draws fewer pixels and plants when the computer cannot keep up | yes |
| `src/main.js` | Puts it all together and draws each frame | yes |
| `tests/` | Checks on each part, the player and the finished page | only `page.test.js` |
| `tools/` | A small web server, and pictures of one part at a time | |

"No" files must run in Node, so they never import three.js or touch the page. That is what lets the tests walk the valley without a browser.

Castles, water, plants and sky are parts of the picture. Each is an object `{ object, update(dt, time, camera, renderer) }`: `src/main.js` puts `object` in the scene and calls `update` once per frame, just before it draws. Anything a part has to draw for itself, such as the castle's mirror image in the lake, belongs in `update`.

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
world.places    // spots the player can jump to: [{ id, label, x, z, yaw, pitch }], the opening view first
world.valley    // the plan behind the land: distances to water and paths, trails, cliffs
world.water     // { channels: [{ id, points: [{ x, z, y, half, depth }] }], lakes: [{ level, outline: [[x, z]] }],
                //   falls: [{ x, z, top, bottom, dir: [x, z], width }] }
```

Channel points run downstream, about 6 m apart. `y` is the water surface and never rises along the way. `half` is half the width of the water. The ground is already cut to hold the water: the bed is `depth` below the surface in the middle, and the banks rise at about 25 degrees from the water's edge. `dir` on a fall is the direction the water leaps.

A collider is one of:

```js
{ kind: 'box', x, z, hx, hz, cos, sin, y0, y1 } // box turned about y; its own x axis is (cos, sin) in (x, z)
{ kind: 'cyl', x, z, r, y0, y1 }
```

## Light

- Use `withAir(new THREE.MeshLambertMaterial({ vertexColors: true }))` for solid things. It adds haze, cloud shadows and baked sun. If you need your own shader change, set `onBeforeCompile` **before** calling `withAir`.
- For a `ShaderMaterial`, spread `...airUniforms` into the uniforms, paste `AIR_GLSL` into the fragment shader, finish with `applyAir(color, worldPos)`, and then include `<tonemapping_fragment>` and `<colorspace_fragment>`.
- Never copy `airUniforms` values. Share the objects, so one change reaches everything.
- Within about 50 m of the player, shadows are real-time (`castShadow`, `receiveShadow`). Beyond that they come from one baked lookup, which costs nothing extra.

## The look

Simple, stylised, clear shapes, in the spirit of a painted travel poster. **Not realistic, and not toy-like.**

- Flat facets with one colour each. No textures. Give neighbouring facets slightly different shades (2 to 5%) so large surfaces are not dead.
- Colours come from `PALETTE`, or close to them. Warm where the sun falls, cool in shade. Nothing neon.
- Silhouettes matter most, because most things are seen from far away.
- **Never lay one surface flat on top of another.** From 2 km away the depth buffer cannot tell surfaces apart that are less than about half a metre apart, and they flicker. Cut details into the shape, or let them stand at least 0.4 m proud.
- Merge things that never move into as few meshes as possible. The whole frame should stay under about 250 draw calls and 1.2 million triangles.
- No random numbers from `Math.random()`. Use a seeded generator, so the world is the same for everyone.

## Looking at your work

`tools/harness.html` shows one part on its own. Write a small demo in `tools/demos/<name>.js` that exports `demo(bench)`, then:

```sh
node tools/shot.mjs "tools/harness.html?demo=blocks&cam=80,140,120&look=0,100,-60" shots/blocks.png
```

Add `&world=real` for the real valley, `&ground=0` for no land, `&fov=20` to zoom, `&time=12` to fix the clock. The command prints any error the page logged, and the number of draw calls and triangles. Pictures in `shots/` are never committed.
