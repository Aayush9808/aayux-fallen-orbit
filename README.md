# AAYUX: Fallen Orbit

**Created by Aayush Kumar Shrivastav**

![AAYUX: Fallen Orbit title screen](docs/title.jpg)

Twelve thousand people are asleep aboard a failing ship. Its broken orbital ring is still listening to the sea. You have a damaged suit, one distress ping and a chain of islands to cross before you decide who gets the last transmission.

## Play

[Download the latest release](https://github.com/Aayush9808/aayux-fallen-orbit/releases/latest).

- **Mac app** — Open [the universal DMG](https://github.com/Aayush9808/aayux-fallen-orbit/releases/download/v1.0.0/aayux-fallen-orbit-1.0.0-macOS-universal.dmg), drag AAYUX into Applications and eject the disk. You can also extract the universal ZIP and open `AAYUX.app`. It includes native Apple Silicon and Intel executables, requires macOS 13 or newer, and uses the system WebKit renderer. The app has an ad hoc signature. [macOS may block downloaded apps without Apple notarization](https://support.apple.com/en-us/102445). The standalone HTML is a fallback.
- **Windows x64** — Run the [setup EXE](https://github.com/Aayush9808/aayux-fallen-orbit/releases/download/v1.0.0/aayux-fallen-orbit-1.0.0-windows-x64-setup.exe) or extract the entire [portable ZIP](https://github.com/Aayush9808/aayux-fallen-orbit/releases/download/v1.0.0/aayux-fallen-orbit-1.0.0-windows-x64-portable.zip) and open `AAYUX.exe`. Press **F11** to toggle fullscreen. These builds are unsigned. The game payload was tested in Electron on macOS. Windows installation and hardware testing are still pending.
- **Offline HTML** — Download the HTML file and open it in Chrome on a desktop with hardware-accelerated WebGL 2. No installer or server is needed.

Choose **New expedition**, follow the amber diamond downhill and press **E** at the beacon. Press **Space** to skip the introduction.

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

Progress saves locally during play and on pause. **Settings → Export save** creates a portable JSON file. Use **Import save** on a different browser, origin or computer. The Mac app uses `~/Library/Application Support/AAYUX/Fallen Orbit/`. Browser saves stay with the browser profile and origin. The Windows app stores progress in its local user profile even when launched from the portable ZIP. Use export and import when switching platforms or moving between an app and a browser. Starting a new expedition retains the preceding save. No account or network connection is needed to play.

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

### Package the Mac app

On macOS with Xcode Command Line Tools and both Swift architecture targets installed, run `npm run release:mac`. This builds the game, compiles both Swift targets, signs the universal app locally, archives it, and tests a fresh extraction in a temporary save directory. The resulting app sits at the project root. The ZIP, standalone HTML and SHA-256 checksums are in `release/`. See [release verification](docs/verification.md).

Run `npm run dmg` to package that same ZIP as a drag-to-install disk image. This uses `uvx` to run dmgbuild 2.0.0 or accepts a local executable path in `DMGBUILD`. It verifies the mounted app and updates the checksums.

### Package for Windows x64

After `npm ci` at the root, run `npm --prefix native/windows ci` and `npm run release:windows`. The Windows shell uses Electron and packages the standalone game locally. Electron Builder creates an NSIS installer and a ZIP in `release/`. Use `AAYUX.exe --smoke-test` in the extracted game folder for a headless gameplay check with a temporary save. Exit code 0 indicates success.

Run `npm run checksums` to update the SHA-256 list after assembling the downloads. Package scripts also update it automatically.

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
