# Agent Guide

## Project overview

This is a dependency-free browser ARPG built with HTML Canvas and native JavaScript modules. The entry point is `index.html`, which loads `src/game.js` as an ES module.

## Source layout

- `src/constants.js`: shared canvas and gameplay dimensions/constants.
- `src/renderers.js`: Canvas drawing helpers for the wizard, monsters, fireballs, and scenery.
- `src/input.js`: keyboard and touch pointer input.
- `src/world.js`: 8-biome palettes, per-stage scenery/hazard/ambient generation, bounds/camera and collision helpers (`getHazardAt`, `hitsObstacle`, `overlapsObstacle`, `resolveObstacles`), and world-space drawing.
- `src/ui.js`: canvas button layout, hit testing, drawing, and touch D-pad controls.
- `src/hud.js`: status bar, minimap, and START / PAUSE / LIBRARY / UPGRADE / GAME OVER / VICTORY overlays, all text in the pixel font.
- `src/pixelfont.js`: 3x5 bitmap font (`drawPixelText`, `measurePixelText`) used for all canvas text; never use `ctx.fillText`.
- `src/enemy.js`: enemy configuration, creation, stage spawning, chase AI, and damage handling.
- `src/boss.js`: boss movement pattern, radial fireballs, and minion spawning.
- `src/combat.js`: player movement, fireball casting, and per-frame combat update.
- `src/progression.js`: game state, stage start/reset, XP and leveling.
- `src/upgrades.js`: level-up spell upgrades (max 3 ranks each) and the choice overlay layout.
- `src/storage.js`: `localStorage` persistence for discovered monsters and per-element best-run metrics, namespaced with `IS_PREVIEW`.
- `src/game.js`: DOM wiring, input callbacks, and the main loop.
- `docs/SCREENS.md`: screens (start, game, pause, library, upgrade, game over / victory), the transitions between them as Mermaid diagrams, and the state each transition changes. Keep it in sync when changing the screen flow.

## Development guidelines

- Keep modules small and use named ES module exports.
- Preserve the 320×180 pixel canvas and retro pixel-art appearance.
- Avoid adding a build system or runtime dependencies unless explicitly requested.
- Keep world coordinates separate from screen/camera coordinates.
- When changing enemy or player rendering, pass complete entity objects to renderer functions so entity metadata is not lost.
- Use `requestAnimationFrame` and frame-delta clamping for the main loop.
- Always increase `APP_VERSION` in `src/constants.js` with every change that reaches `main`, so the version shown on the start and pause screens identifies the deployed build. Increase the patch number (1.1.0 → 1.1.1) for fixes and small tweaks, the minor number (1.1.x → 1.2.0) for gameplay or feature changes.

## Validation

There is currently no test runner or package configuration. For browser changes, serve the repository over HTTP and open `index.html`, because ES modules are not reliably supported with `file://` URLs.
