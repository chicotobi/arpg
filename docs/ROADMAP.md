# Roadmap

Planned improvements and next steps for Little Wizard.

- [x] **Combat juice:** Add white hit-flashes, slight knockback, elemental death particles, floating pixel damage numbers, and subtle screen shake.
- [ ] **Retro Web Audio:** Build a zero-dependency `src/audio.js` using Web Audio oscillators for spell casts, hits, level-ups, and pickups, plus a pause-menu mute toggle.
- [ ] **Enemy variety:** Give higher monster tiers distinct behaviors (ranged, charger, swarm).
- [x] **Arena variety:** 8 stage biomes with tinted scenery, per-stage layouts (open Boss Sanctum), hazards (ice/mud/lava), ambient particles, and stone projectile blocking.
- [ ] **Controls & animation polish:** Add hold-to-cast support and a 2-frame walk bob for the wizard and monsters.
- [x] **Additional run KPIs:** Track elapsed run time alongside monsters defeated and deaths, displayed on the pause, victory, and game-over screens.
- [x] **`localStorage` persistence:** Save discovered monsters and best-run records per element, namespaced with `IS_PREVIEW` and wrapped in `try/catch`.
