# AAYUX: Fallen Orbit 1.0.0 verification

Created by Aayush Kumar Shrivastav.

## Tests for this release

- Strict TypeScript check and production build passed.
- Nine simulation tests cover traversal, jet and skimmer physics, water, collision, chain destruction, upgrades, side assignments, checkpoint recovery, malformed saves and active encounters.
- The controller regression in `tools/expedition.ts` reached the distress beacon from a new game, met Iona, completed Slipstream in under 60 seconds, restored three stations, survived the three Frostline waves, disabled the Harrow and exercised both final choices from a saved checkpoint. Movement, aiming and damage use simulation commands. Dialogue and tuning choices call the same actions as the UI.
- Chrome passed the title and creator credit checks, opening combat, save and reload, map, journal, workshop, orbiting photo camera and PNG download.
- Browser tests verified migration of an earlier save and preferences, rejection of a malformed import and transfer from the local URL to a standalone file.
- The DMG passed disk-image verification. The mounted app matched the ZIP executable and standalone game. Its launch test verified actual WebGL frames, movement, disk saves and reload.
- The archived Mac app passed signature verification after extraction and rendered the WebGL world. The native smoke test uses a temporary save directory. It tests navigation, movement, pause, native disk writes and continuing a game. The Apple Silicon build ran natively. The Intel build ran through Rosetta on the same Apple Silicon Mac.
- The Windows setup contains a tested 7-Zip payload. Its x64 executable and app archive matched the portable ZIP byte for byte. Both contain the same standalone HTML as the browser release. The exact app archive ran under the same Electron version on macOS, where the smoke test checked creator credit, WebGL pixels, movement, pause, saving, continuing and the map.
- A short high-quality camera sweep over the starting ridge averaged about 60 FPS in Chrome on an Apple M2 at 1633 × 920. This is a scene-specific measurement. Later combat, higher resolutions and other hardware can vary.

## Distribution

The macOS executable is ad hoc signed. No Apple Developer ID or notarization is included. The Windows packages are unsigned. Native Windows installation, Windows graphics drivers, physical Intel Macs, Linux and individual controller models remain unverified. The HTML edition needs desktop WebGL 2 and floating-point render targets.

Download all the game files and `SHA256SUMS.txt` into one folder to verify integrity. Run `shasum -a 256 -c SHA256SUMS.txt` from that folder on macOS.
