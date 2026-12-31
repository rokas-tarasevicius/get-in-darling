# The workshop

Pages and scripts that show one part of the game at a time. Nothing in here is in the published game.

## Pages
Start `npm run dev` and open them behind the address it prints.

| Page | What it shows |
|---|---|
| `/dev/drive.html` | the cab on real streets, with every number of the handling to turn ([road test](drive/README.md)) |
| `/dev/traffic.html` | the streets from above, with what every driver and walker is thinking |
| `/dev/people.html` | everybody who may get in |
| `/dev/vehicles.html` | every vehicle, in the light of a real street |
| `/dev/landmarks.html?id=elizabeth-tower` | one landmark, plain |
| `/dev/audio.html`, `/dev/radio.html` | every sound, and the radio |
| `/dev/ui.html` | every screen of the interface, on a made-up drive |
| `/dev/hut-room.html` | the drivers' tea hut with everybody in it |
| `/dev/walls.html`, `river.html`, `stations.html`, `setpieces.html`, `cards.html` | one camera anywhere in the city. Scripts work these: see the first lines of the file of the same name |

## Scripts
Each says at its top how to use it. They open the Chrome that is installed on the computer.

| Script | What it does |
|---|---|
| `press.mjs` | films and stills, drawn frame by frame at more than the game's highest setting. The trailer was made with it. Shots lie in `press/shots/` |
| `walls.mjs`, `river.mjs` | pictures from any place at any hour, from a list of views |
| `watch.mjs` | a minute of traffic on one picture |
| `soak.mjs`, `pace.mjs` | what gets stuck in the streets, and how long fares take. Without a screen |
| `crash/` | crashes frame by frame, and a bad driver in full traffic |
| `drive/` | measures the cab and films manoeuvres |
| `ui/` | works every screen with keys, pad and finger, and on many sizes of screen |
| `starts.mjs`, `smooth.mjs` | how long a first visit takes, and which pictures come late. After `npm run build` |
| `textures.mjs`, `worn.mjs` | what the pictures on the walls cost, and how they look from the road |
| `title.mjs`, `bridge.mjs` | the front page in every size, and the soft picture behind it |
| `upsets.mjs` | closed in the middle of a sentence, no connection, no room to save, a phone turned round |

`stage/` holds two street panoramas from Poly Haven (CC0), for the light on the vehicle page.
