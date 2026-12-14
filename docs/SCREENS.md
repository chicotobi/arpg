# Screens and game flow

Little Wizard draws everything on one canvas. Which "screen" is visible is not
stored in one variable but derived from flags on `state` (see
[Screen flags](#screen-flags)). This page describes the screens, how the player
moves between them, and which state each transition changes.

## Screens

| Screen | What is shown | World | Buttons / keys |
|---|---|---|---|
| **START** | Opaque menu, logo, stage name ("STAGE 3/7", "STAGE 8 - BOSS") | frozen | START / START NEXT LEVEL (Enter / Space), UPGRADE, MONSTER LIBRARY (L) |
| **GAME** | Arena, HUD, minimap, boss bar | running | move (WASD / arrows / touch pad), cast (click / tap), PAUSE (Esc) |
| **PAUSE** | Opaque menu, logo, deaths and monsters defeated | frozen | RESUME (Enter / Esc), UPGRADE, MONSTER LIBRARY (L) |
| **LIBRARY** | Opaque screen with all monsters; undiscovered ones as silhouettes | frozen | BACK (Enter / Esc) |
| **UPGRADE** | Opaque screen with four fireball upgrades: RANGE, NUMBER, COOLDOWN, DAMAGE | frozen | click a choice or press 1–4 when pending; BACK (Esc) |
| **STAGE CLEAR** | Opaque screen, "STAGE CLEAR", stage number | frozen | NEXT LEVEL |
| **GAME OVER** | Opaque screen, "GAME OVER", deaths, monsters defeated | frozen | PLAY AGAIN |
| **VICTORY** | Opaque screen, "CONGRATULATIONS!", deaths, monsters defeated | frozen | RESTART GAME, MONSTER LIBRARY |

The heart container is part of GAME: after the last monster of stages 1–7 dies
the player can still move (not cast) until the heart is collected.
Every non-gameplay screen fully obscures the arena. After advancing to another
stage, the ready menu's primary action is **START NEXT LEVEL**. UPGRADE is
available from the ready and pause menus; without pending level-up choices it
shows the current ranks read-only.

## Flow

Main flow (the monster library is left out here, see below):

```mermaid
stateDiagram-v2
    direction TB
    [*] --> Start: page load (new run)

    Start --> Game: START
    Game --> Pause: Esc / PAUSE
    Pause --> Game: RESUME / Esc

    Game --> Upgrade: level up
    Upgrade --> Upgrade: choice, more pending
    Upgrade --> Game: last choice (entered from GAME)
    Upgrade --> Pause: Esc
    Pause --> Upgrade: UPGRADE (with or without pending choices)
    Upgrade --> Pause: BACK (if opened from PAUSE)
    Upgrade --> Start: BACK (if opened from START)

    Game --> StageClear: heart collected (stages 1-7)
    Game --> GameOver: health 0
    Game --> Victory: boss defeated (stage 8)

    StageClear --> Start: NEXT LEVEL (stage + 1)
    GameOver --> Start: PLAY AGAIN (same stage, keep progress)
    Victory --> Start: RESTART GAME (stage 1, new run)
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
| — | page load | START (stage 1) | `resetRun(state, 1)` — new run, see below |
| START | START | GAME | input cleared |
| START | START NEXT LEVEL | GAME | `ready = false`, `nextLevelReady = false`, input cleared |
| START / PAUSE / VICTORY | L | LIBRARY | `libraryOpen = true` |
| LIBRARY | BACK | previous screen | `libraryOpen = false` |
| GAME | Esc / PAUSE | PAUSE | `paused = true` |
| PAUSE / START | UPGRADE | UPGRADE | `upgradeOpen = true`; pending choices can be spent, otherwise view-only |
| UPGRADE | BACK / Esc | PAUSE / START | `upgradeOpen = false` |
| PAUSE | RESUME | GAME / UPGRADE | `paused = false`, input cleared; pending choices remain active |
| UPGRADE | Esc | PAUSE | `paused = true`; pending choices are preserved |
| GAME | monster killed | GAME | `score++`, `discoveredMonsters.add(level)`, XP gained |
| GAME | XP reaches the next level and an upgrade is left | UPGRADE | `player.level++`, `player.xp -= needed`, `pendingUpgrades++`, `savedLevel`, `savedXp` |
| UPGRADE | choice | UPGRADE / GAME / PAUSE | `player.upgrades[key]++`, `savedUpgrades`, `pendingUpgrades--` (0 once all are maxed); upgrades opened from pause remain open |
| GAME | last monster killed (stages 1–7) | GAME + heart | `heartContainer = { x, y }` |
| GAME | heart collected | STAGE CLEAR | `player.maxHealth++`, `savedMaxHealth`, `heartContainer = null`, `levelComplete = true` |
| GAME | boss defeated (stage 8) | VICTORY | all monsters added to `discoveredMonsters`, `levelComplete = true` |
| GAME | health 0 | GAME OVER | `defeated = true`, `deaths++` |
| STAGE CLEAR | NEXT LEVEL | START | `stage++`, `levelComplete = false`, `nextLevelReady = true`, `startStage()`; primary action is START NEXT LEVEL |
| GAME OVER | PLAY AGAIN | START | `resetRun(state, stage, { keepProgress: true })` — retry |
| VICTORY | RESTART GAME | START (stage 1) | `resetRun(state, 1)` — new run |

### New run vs. retry

| | New run (page load, RESTART GAME) | Retry (PLAY AGAIN) |
|---|---|---|
| Stage | 1 | same stage |
| Level, XP, upgrades, max hearts | reset | kept |
| Pending upgrade choices | reset | kept |
| Score (monsters), deaths | reset | kept |
| Monster library | reset | kept |
| Health | full | full |

## State by lifetime

| Lifetime | Variables | Reset by |
|---|---|---|
| Frame | `lastTime`, `cameraX/Y`, held directions (input) | every frame / `input.clear()` |
| Stage | `monsters`, `fireballs`, `enemyFireballs`, `fireballCooldown`, `heartContainer`, player `x/y/hurtTimer` | `startStage()` |
| Attempt | `player.health`, `defeated`, `levelComplete` | `resetRun()` |
| Run | `savedLevel/savedXp/savedUpgrades/savedMaxHealth` (copied into `player`), `pendingUpgrades`, `score`, `deaths`, `discoveredMonsters` | `resetRun()` without `keepProgress` |

## Screen flags

The visible screen follows from these flags, checked by `getCanvasButtons()`
(`src/ui.js`) and `drawHud()` / `drawOverlay()` (`src/hud.js`):

| Screen | Condition |
|---|---|
| LIBRARY | `libraryOpen` |
| UPGRADE | `upgradeOpen` or (`pendingUpgrades > 0`, not paused, and not defeated) |
| GAME OVER | `defeated` |
| VICTORY | `levelComplete && stage === BOSS_STAGE` |
| STAGE CLEAR | `levelComplete` |
| START | `ready` |
| PAUSE | `paused` |
| GAME | none of the above |

The player can only move and cast on GAME (`canMove` / `canCast` in
`src/game.js`); casting is also blocked while a heart container is on the field.
When changing a transition, update the flags, the buttons in `src/ui.js`, the
overlay in `src/hud.js` and this page together.
