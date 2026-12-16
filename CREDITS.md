# AAYUX: Fallen Orbit

**Created by Aayush Kumar Shrivastav**

The project includes original expedition suits, machines, architecture, terrain generation, orbital structures, shaders, visual effects, missions and a procedural Web Audio score. The AAYUX wordmark and emblem are vector paths in `assets/brand`.

## Artwork and environment

The built-in ImageGen tool produced the title artwork. [Artwork record and prompt](art/prompts.md) includes the source and runtime filenames.

[Poly Haven](https://polyhaven.com/license) provides the following CC0 environment assets. The project stores compressed texture maps and logarithmically encoded sky hemispheres. The preparation scripts are `tools/materials.mjs` and `tools/skies.mjs`.

- [Rock Face 03](https://polyhaven.com/a/rock_face_03)
- [Rocky Terrain 02](https://polyhaven.com/a/rocky_terrain_02)
- [Coast Sand 01](https://polyhaven.com/a/coast_sand_01)
- [Grass Path 2](https://polyhaven.com/a/grass_path_2)
- [Kloppenheim 06 Pure Sky](https://polyhaven.com/a/kloppenheim_06_puresky)
- [Kloppenheim 07 Pure Sky](https://polyhaven.com/a/kloppenheim_07_puresky)

## Runtime notices

- [Three.js](licenses/three.txt) provides the WebGL renderer and math library.
- [simplex-noise](licenses/simplex-noise.txt) provides seeded spatial noise.
- Fontsource supplies local copies of [Space Grotesk](licenses/space-grotesk.txt), [Barlow Condensed](licenses/barlow-condensed.txt) and [IBM Plex Mono](licenses/ibm-plex-mono.txt).

- The Windows packages include Electron and Chromium. Their license files ship beside `AAYUX.exe`.

Each third-party work retains its own license.
