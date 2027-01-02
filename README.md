# Open-world

Inspired by Scrolls

A first-person adventure in a wide valley with castles, woods, streams, mountains and wild animals. It runs in a web browser on a computer.

The great light on the high castle's tower has gone out. Without its warmth, the loose stones of the valley have got up and started walking. Follow the smoke below the ledge: the old keeper of the light waits there by a campfire, with a sword and a quest that takes you across the valley. It takes about half an hour, and your game is saved as you go.

You can also leave the quest for later and walk anywhere in the valley, and into all four castles. In the nearest one, the doors of the great hall open onto a hall and a kitchen you can walk right through, the steps of the keep lead into a bedroom, and the stairs at the back climb up to a view from the wall. The gate of the castle by the lake is barred, because people have fled there from the stones. Knock, and they will ask you something; once inside, you can walk into the sleeping hall and the palace rooms, each kept warm by a burning hearth. The farthest castle opens onto a hall behind the giant arches, a storehouse behind the smithy, and a guardhouse on the lane to the tower: follow the fires to the tower door, and from the top you look back over the whole valley. North through the mountain pass, beyond a high tarn, stands the watch castle, with a watch hall, a timber-floored warden’s chamber, and a back wall-walk.

The sun stands still until you rest. Look into a fire you can sit beside, press E, and stay until evening, night or morning. After dark the fires, the torches and the windows of the castle by the lake show from a long way off.

The weather does change by itself. The game opens under a clear sky, and now and then mist fills the bottom of the valley, or it rains for a few minutes. If you like one kind of weather best, choose it in the pause menu.

Along the paths there are five things to find: a stone bridge over the river, a ruined hall with a fire still burning in it, a waterfall you can walk behind and climb beside, a stone arch spanning the northern pass, and a circle of standing stones beyond the tarn. After the great lamp burns, a further task waits in the lake castle for anyone who wants to quiet the deep cold that stays out of sight of the tower.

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
| C | Walk slowly. Animals and sleeping stone folk notice you much later |
| Space | Jump |
| E | Talk, take, light, rest at a fire |
| Left mouse button, or R | Strike. The third blow in a row is a heavy one |
| Right mouse button, or Q | Guard. Guard at the last moment, and the other one stumbles |
| F | Show how fast it is running |
| Esc | Pause, choose the weather, or go straight to a castle, the peak or one of the things to find |

## How it is made

Everything you see and hear is made by code: the mountains, the trees, the castles, the animals, the stone folk, even the clouds and the sound of your steps. There are no model files, no pictures and no sound files. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how the parts fit together, and `src/layout.js` is the map: change numbers there to move things. Every word that somebody says is in `src/quest/words.js`.

## Check it

```sh
npm test
```

This checks that water always runs downhill, that a player can run from the ledge to every castle and to the peak, in at the gates, up the tower, over the bridge, into the ruins and behind the waterfall, that nobody can walk through a wall, fall through a floor or leave the valley, that animals run from the player without getting stuck, that the whole quest can be finished on foot in every order, that nobody gets stuck in it, that a saved game comes back as it was, that one still sees the way at night and in the rain, that it stays dry under a roof, and that the page opens without errors in a real browser. The browser check needs [Playwright](https://playwright.dev) and is skipped if that is missing.

## Made with

- [three.js](https://threejs.org) 0.187.0, MIT licence, in `vendor/three/`
- [Delaunator](https://github.com/mapbox/delaunator) 5.1.0, ISC licence, in `vendor/delaunator/`
