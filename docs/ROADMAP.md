# Roadmap

Planned improvements and next steps for Little Wizard.

- [ ] **Combat juice:** Add white hit-flashes, slight knockback, elemental death particles, floating pixel damage numbers, and subtle screen shake.
- [ ] **Retro Web Audio:** Build a zero-dependency `src/audio.js` using Web Audio oscillators for spell casts, hits, level-ups, and pickups, plus a pause-menu mute toggle.
- [ ] **Enemy & arena variety:** Give higher monster tiers distinct behaviors (ranged, charger, swarm), add stage palettes beyond stage 3, and make obstacles like stones block projectiles.
- [ ] **Controls & animation polish:** Add hold-to-cast support and a 2-frame walk bob for the wizard and monsters.
- [x] **Additional run KPIs:** Track elapsed run time, shots fired, hits/accuracy, and steps (or distance) traveled, displayed on the pause, victory, and game-over screens.
- [ ] **`localStorage` persistence:** Save discovered monsters and best-run records per element, namespaced with `IS_PREVIEW` and wrapped in `try/catch`.
