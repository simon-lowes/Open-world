# Open-world

Inspired by Scrolls

A first-person walk through a wide valley with castles, woods, streams, mountains and wild animals. It runs in a web browser on a computer.

You can walk anywhere in the valley. The gates of two castles are open. In the nearest one, look around the yard and climb the stairs at the back for a view from the wall. The farthest one has a tower with winding stairs: follow the fires to its door, and from the top you look back over the whole valley. The castle by the lake is still shut, and there is nobody to meet yet.

There are three things to find along the paths between the castles: a stone bridge over the river, a ruined hall with a fire still burning in it, and a waterfall. You can walk behind the water, and up to the top of the fall.

## Play it

You need [Node.js](https://nodejs.org) 20 or newer, and a current Chrome, Edge, Firefox or Safari.

```sh
npm start
```

Then open the address it prints. There is nothing to install or build.

| Key | What it does |
| --- | --- |
| Mouse | Look around |
| W A S D or arrow keys | Move |
| Shift | Sprint |
| C | Walk slowly. Animals let you come closer |
| Space | Jump |
| F | Show how fast it is running |
| Esc | Pause, or go straight to a castle, the peak or one of the things to find |

## How it is made

Everything you see is made by code while the page loads: the mountains, the trees, the castles, the animals, even the clouds. There are no model files and no pictures. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the parts fit together, and `src/layout.js` is the map: change numbers there to move things.

## Check it

```sh
npm test
```

This checks that water always runs downhill, that a player can run from the ledge to every castle and to the peak, in at the open gates, up the tower, over the bridge, into the ruins and behind the waterfall, that nobody can walk through a wall, fall through a floor or leave the valley, that animals run from the player without getting stuck, and that the page opens without errors in a real browser. The browser check needs [Playwright](https://playwright.dev) and is skipped if that is missing.

## Made with

- [three.js](https://threejs.org) 0.187.0, MIT licence, in `vendor/three/`
- [Delaunator](https://github.com/mapbox/delaunator) 5.1.0, ISC licence, in `vendor/delaunator/`
