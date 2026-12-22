# Screens and game flow

Little Wizard draws everything on one canvas. Which "screen" is visible is not
stored in one variable but derived from flags on `state` (see
[Screen flags](#screen-flags)). This page describes the screens, how the player
moves between them, and which state each transition changes.

## Screens

| Screen | What is shown | World | Buttons / keys |
|---|---|---|---|
| **START** | Opaque menu, logo; a new run offers FIRE, ICE, and LIGHTNING in a three-sector circle (without UPGRADE or MONSTER LIBRARY); once a run has started, a caption under START / RESUME with its element, stage, monsters defeated and deaths; after clearing a stage also "STAGE N CLEAR!" under the logo | frozen | choose magic (click / tap or 1–3) for a new run; once a run has started: START NEXT LEVEL / RESUME (Enter / Space), UPGRADE, MONSTER LIBRARY (L), RESTART GAME |
| **GAME** | Arena, top status bar (hearts, element/stage, XP bar, level), minimap, boss bar under the status bar | running | move (WASD / arrows / touch pad), cast (click / tap), PAUSE (Esc or the top-right pause icon) |
| **PAUSE** | Opaque menu, logo, run KPIs under the logo (time, steps, shots, hits, accuracy), caption under RESUME with stage, monsters defeated and deaths | frozen | RESUME (Enter / Esc), UPGRADE, MONSTER LIBRARY (L), RESTART GAME |
| **LIBRARY** | Opaque screen with all monsters; undiscovered ones as silhouettes | frozen | BACK (Enter / Esc) |
| **UPGRADE** | Opaque screen with four upgrades tailored to the chosen magic: fire (RANGE, NUMBER, COOLDOWN, DAMAGE), ice (CHILL, PIERCE, COOLDOWN, FROSTBITE: damage and chilled-target bonus), or lightning (ARC, JUMPS, RECHARGE, VOLTAGE) | frozen | spend a skillpoint by clicking a choice or pressing 1–4; BACK (Esc) |
| **GAME OVER** | Opaque screen, "GAME OVER", deaths, monsters defeated, run KPIs (time, steps, shots, hits/accuracy) | frozen | PLAY AGAIN |
| **VICTORY** | Opaque screen, "CONGRATULATIONS!", deaths, monsters defeated, run KPIs (time, steps, shots, hits/accuracy) | frozen | RESTART GAME, MONSTER LIBRARY |

Fire shoots aimed spread projectiles, ice shoots aimed shards that slow and can
pierce; repeated hits on chilled targets deal bonus damage, while slowing the
boss's movement less. Lightning shoots aimed
bolts that jump from the hit enemy to nearby enemies for reduced damage. Its
primary damage, range, and jumps improve with upgrades. The boss always
uses fire magic. Each element has its own four upgrade choices, while skillpoint
progression is shared. The heart container is part of GAME: after the last
monster of stages 1–7 dies
the player can still move (not cast) until the heart is collected. Collecting it
advances the stage and goes straight to START — there is no separate stage-clear
screen. All screen text uses the 3x5 pixel font (`src/pixelfont.js`).
Every non-gameplay screen fully obscures the arena. After advancing to another
stage, the ready menu's primary action is **START NEXT LEVEL**. UPGRADE is
available from the ready and pause menus; without skillpoints it shows the
current ranks read-only. Before the first element choice (page load, after a
new run) the menu shows neither the run caption nor RESTART GAME, since there
is nothing to report or restart yet; `runStarted` tracks this. The three
element choices begin a new run. The red RESTART GAME button at the bottom of
the menu starts a new run at stage 1 and returns to the FIRE / ICE / LIGHTNING
choice. Unspent skillpoints are shown as a badge on the in-game pause icon and
on the menu UPGRADE button.

## Flow

Main flow (the monster library is left out here, see below):

```mermaid
stateDiagram-v2
    direction TB
    [*] --> Start: page load (new run)

    Start --> Game: choose FIRE / ICE / LIGHTNING
    Start --> Game: START NEXT LEVEL (element retained)
    Game --> Pause: Esc / PAUSE
    Pause --> Game: RESUME / Esc
    Pause --> Start: RESTART GAME (stage 1, new element choice)
    Start --> Start: RESTART GAME (new element choice)

    Game --> Game: level up (skillpoint earned)
    Upgrade --> Upgrade: spend skillpoint
    Upgrade --> Pause: Esc
    Pause --> Upgrade: UPGRADE (with or without skillpoints)
    Upgrade --> Pause: BACK (if opened from PAUSE)
    Upgrade --> Start: BACK (if opened from START)

    Game --> Start: heart collected (stages 1-7, stage + 1)
    Game --> GameOver: health 0
    Game --> Victory: boss defeated (stage 8)

    GameOver --> Start: PLAY AGAIN (same stage, keep progress)
    Victory --> Start: RESTART GAME (stage 1, choose element)
```

The monster library is a separate opaque screen reachable from START, PAUSE and
VICTORY. BACK always returns to the screen it was opened from:

```mermaid
stateDiagram-v2
    direction LR
    Start --> Library: L
    Pause --> Library: L
    Victory --> Library: L
    Library --> Start: BACK
    Library --> Pause: BACK
    Library --> Victory: BACK
```

## Transitions and state changes

| From | Event | To | State changes |
|---|---|---|---|
| — | page load | START (stage 1) | `resetRun(state, 1)` — new run with no element selected, see below |
| START | choose FIRE / ICE / LIGHTNING | GAME | set `state.element` and element-specific `player.upgrades`; `runStarted = true`, input cleared |
| START | START NEXT LEVEL | GAME | selected element retained, `ready = false`, `nextLevelReady = false`, input cleared |
| START / PAUSE / VICTORY | L | LIBRARY | `libraryOpen = true` |
| LIBRARY | BACK | previous screen | `libraryOpen = false` |
| GAME | Esc / PAUSE | PAUSE | `paused = true` |
| PAUSE / START | UPGRADE | UPGRADE | `upgradeOpen = true`; skillpoints can be spent, otherwise view-only |
| PAUSE | RESUME | GAME | `paused = false`, input cleared; skillpoints remain available |
| PAUSE / START (run started) | RESTART GAME | START (stage 1) | `resetRun(state, 1)` — new run and clear element choice |
| UPGRADE | BACK / Esc | PAUSE / START | `upgradeOpen = false`; skillpoints are preserved |
| GAME | monster killed | GAME | `score++`, `discoveredMonsters.add(level)`, XP gained |
| GAME | XP reaches the next level | GAME | `player.level++`, `player.xp -= needed`, `skillPoints++` |
| UPGRADE | choice | UPGRADE | `player.upgrades[key]++`, `skillPoints--` |
| GAME | last monster killed (stages 1–7) | GAME + heart | `heartContainer = { x, y }` |
| GAME | heart collected (stages 1–7) | START | `player.maxHealth++`, `heartContainer = null`, `advanceLevel()`: `stage++`, `nextLevelReady = true`, `startStage()`; primary action is START NEXT LEVEL |
| GAME | boss defeated (stage 8) | VICTORY | all monsters added to `discoveredMonsters`, `levelComplete = true` |
| GAME | health 0 | GAME OVER | `defeated = true`, `deaths++` |
| GAME OVER | PLAY AGAIN | START | `resetRun(state, stage, { keepProgress: true })` — retry with the current element |
| VICTORY | RESTART GAME | START (stage 1) | `resetRun(state, 1)` — new run and choose an element |

### New run vs. retry

| | New run (page load, RESTART GAME on menu or victory) | Retry (PLAY AGAIN) |
|---|---|---|
| Stage | 1 | same stage |
| Element | choose FIRE, ICE, or LIGHTNING | kept |
| Level, XP, upgrades, max hearts | reset | kept |
| Skillpoints | reset | kept |
| Score (monsters), deaths, run KPIs | reset | kept |
| Monster library | reset | kept |
| `runStarted` (menu caption, RESTART GAME) | cleared | kept |
| Health | full | full |

## State by lifetime

| Lifetime | Variables | Reset by |
|---|---|---|
| Frame | `lastTime`, `cameraX/Y`, held directions (input) | every frame / `input.clear()` |
| Stage | `monsters`, `projectiles`, `lightningArcs`, `enemyFireballs`, `spellCooldown`, `heartContainer`, player `x/y/hurtTimer` | `startStage()` |
| Attempt | `player.health`, `defeated`, `levelComplete` | `resetRun()` |
| Run | `element`, `player.level/xp/upgrades/maxHealth`, `skillPoints`, `score`, `deaths`, `runTime`, `shotsFired`, `shotsHit`, `distanceTraveled`, `discoveredMonsters`, `runStarted` | `resetRun()` without `keepProgress` |

## Screen flags

The visible screen follows from these flags, checked by `getCanvasButtons()`
(`src/ui.js`) and `drawHud()` / `drawOverlay()` (`src/hud.js`):

| Screen | Condition |
|---|---|
| LIBRARY | `libraryOpen` |
| UPGRADE | `upgradeOpen` |
| GAME OVER | `defeated` |
| VICTORY | `levelComplete` (only set when the boss is defeated) |
| START | `ready` |
| PAUSE | `paused` |
| GAME | none of the above |

The player can only move and cast on GAME (`canMove` / `canCast` in
`src/game.js`); casting is also blocked while a heart container is on the field.
Unspent skillpoints do not interrupt gameplay. When changing a transition,
update the flags, the buttons in `src/ui.js`, the overlay in `src/hud.js` and
this page together.
