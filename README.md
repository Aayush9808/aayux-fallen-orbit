# AAYUX: Fallen Orbit

**Created by Aayush Kumar Shrivastav**

![AAYUX: Fallen Orbit title screen](docs/title.jpg)

Twelve thousand people are asleep aboard a failing ship. Its broken orbital ring is still listening to the sea. You have a damaged suit, one distress ping and a chain of islands to cross before you decide who gets the last transmission.

## Play

[Download the latest release](https://github.com/Aayush9808/aayux-fallen-orbit/releases/latest). The portable game opens offline in a desktop browser with hardware-accelerated WebGL 2. Chrome on macOS is the primary test environment. Choose **New expedition**, follow the amber diamond downhill and press **E** at the beacon. Press **Space** to skip the introduction.

### Controls

| Action | Keyboard and mouse |
| --- | --- |
| Move and look | WASD and mouse, or arrow keys to look |
| Sprint, jump, fly | Shift, Space, hold Space |
| Crouch or slide, dash | C, F |
| Use or talk, advance dialogue | E |
| Fire, aim, vent | Left mouse or K, right mouse or L, R |
| Select emitter | 1–3 or scroll |
| Scan and stun, repair | Q, H |
| Summon or leave the skimmer | V after meeting Iona |
| Boost, lift, brake on the skimmer | Shift, Space, C |
| First-person view | X |
| Map, journal, suit | M, J, G |
| Photo mode | P, drag to orbit, scroll to zoom, Enter to save |
| Pause and settings | Esc |

![The first trail on Kestrel Rise](docs/gameplay.jpg)

Explore twelve named sites, restore three stations in any order, and take on the Harrow. Five story missions lead to a choice of endings. Five side assignments include a timed skimmer route and nine flight recordings. Keep exploring after the final decision.

Progress saves locally during play and on pause. **Settings → Export save** creates a portable JSON file. Use **Import save** on a different browser, origin or computer. Starting a new expedition retains the preceding save. No account or network connection is needed to play.

## Develop

Use Node.js 22.12 or later and npm. The checked-in textures, artwork and fonts resolve locally after installing dependencies.

```sh
npm ci
npm run dev
```

Open [the development build](http://127.0.0.1:38176/). For a single offline HTML file and a loopback-only server, run the following.

```sh
npm run build
npm start
```

Open [the packaged game](http://127.0.0.1:38177/) or double-click `Play AAYUX.html`. The local server serves only the packaged game. It does not expose project files.

### Verification

| Command | Coverage |
| --- | --- |
| `npm run check` | Strict TypeScript checks |
| `npm test` | Movement, collisions, destruction, encounters, progression, save integrity and recovery |
| `npm run expedition` | A controller-driven campaign through the final decision, including Slipstream |
| `npm run playtest` | Chrome keyboard, combat, reload, map, journal, upgrades and photo mode with the dev server running |
| `npm run portable` | Save transfer from the packaged server to the standalone file with Chrome installed |

The simulation advances in 1/120-second steps. `src/game` holds gameplay and save state, `src/world` contains terrain and collision data, `src/render` contains the WebGL rendering pipeline, `src/actors` builds the original 3D characters and machines, and `src/ui` contains the interface. The world uses deterministic terrain, instanced foliage, two sun-shadow cascades, planar water reflections, moving weather and an adaptive rendering resolution.

See [credits and licenses](CREDITS.md) and [the title artwork prompt](art/prompts.md).
