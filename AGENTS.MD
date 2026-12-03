# Agent Guide

## Project overview

This is a dependency-free browser ARPG built with HTML Canvas and native JavaScript modules. The entry point is `index.html`, which loads `src/game.js` as an ES module.

## Source layout

- `src/constants.js`: shared canvas and gameplay dimensions/constants.
- `src/config.js`: wave timing, enemy speed, elite chance, and endless scaling.
- `src/renderers.js`: Canvas drawing helpers for the wizard, enemies, and scenery.
- `src/input.js`: keyboard and touch pointer input.
- `src/game.js`: game state, update loop, spawning, combat, reset, and orchestration.

## Development guidelines

- Keep modules small and use named ES module exports.
- Preserve the 320×180 pixel canvas and retro pixel-art appearance.
- Avoid adding a build system or runtime dependencies unless explicitly requested.
- Keep world coordinates separate from screen/camera coordinates.
- When changing enemy or player rendering, pass complete entity objects to renderer functions so entity metadata is not lost.
- Use `requestAnimationFrame` and frame-delta clamping for the main loop.

## Validation

There is currently no test runner or package configuration. For browser changes, serve the repository over HTTP and open `index.html`, because ES modules are not reliably supported through `file://` URLs.
