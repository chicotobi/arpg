import { BOSS_STAGE, HEALTH_MAX, PLAYER_START_X, WORLD_HEIGHT } from './constants.js';
import { spawnStageEnemies } from './enemy.js';
import { centerCamera } from './world.js';
import { loadProgress } from './storage.js';

export const MAX_PLAYER_LEVEL = 12;

export function getScreen(state) {
  if (state.libraryOpen) return 'library';
  if (state.upgradeOpen) return 'upgrade';
  if (state.defeated) return 'gameover';
  if (state.levelComplete) return 'victory';
  if (state.ready) return 'start';
  if (state.paused) return 'pause';
  return 'game';
}

export function xpNeededForLevel(level) {
  return level >= MAX_PLAYER_LEVEL ? Infinity : 10 * (level + 1);
}

export function createGameState() {
  const { discoveredMonsters, highscores } = loadProgress();
  return {
    player: null,
    monsters: [],
    projectiles: [],
    lightningArcs: [],
    enemyFireballs: [],
    particles: [],
    damageNumbers: [],
    shakeTimer: 0,
    shakeIntensity: 0,
    spellCooldown: 0,
    element: null,
    heartContainer: null,
    stage: 1,
    ready: true,
    nextLevelReady: false,
    paused: false,
    upgradeOpen: false,
    libraryOpen: false,
    discoveredMonsters,
    highscores,
    newBest: false,
    defeated: false,
    levelComplete: false,
    lastTime: 0,
    score: 0,
    deaths: 0,
    runTime: 0,
    cameraX: 0,
    cameraY: 0,
    skillPoints: 0,
    // Set by the first START of a run; a new run clears it. Gates the menu caption and RESTART GAME.
    runStarted: false,
    jumpToBoss: false,
  };
}

export function startStage(state, showReady = true) {
  state.projectiles = [];
  state.lightningArcs = [];
  state.enemyFireballs = [];
  state.particles = [];
  state.damageNumbers = [];
  state.shakeTimer = 0;
  state.shakeIntensity = 0;
  state.spellCooldown = 0;
  state.heartContainer = null;
  state.player.x = PLAYER_START_X;
  state.player.y = WORLD_HEIGHT / 2;
  state.player.hurtTimer = 0;
  centerCamera(state);
  state.ready = showReady;
  state.paused = false;
  state.upgradeOpen = false;
  state.libraryOpen = false;
  state.monsters = spawnStageEnemies(state.stage);
}

// A new run (page load, RESTART GAME) wipes all progress, stats and the monster library.
// A retry after defeat (keepProgress) restarts the stage with everything kept.
export function resetRun(state, stage = state.stage, { keepProgress = false } = {}) {
  if (!keepProgress) {
    state.skillPoints = 0;
    state.score = 0;
    state.deaths = 0;
    state.runTime = 0;
    state.runStarted = false;
    state.element = null;
  }
  state.newBest = false;
  const prev = keepProgress ? state.player : null;
  const maxHealth = prev ? prev.maxHealth : HEALTH_MAX;
  state.player = {
    x: PLAYER_START_X, y: WORLD_HEIGHT / 2, health: maxHealth, maxHealth, hurtTimer: 0,
    level: prev ? prev.level : 0, xp: prev ? prev.xp : 0, element: state.element, upgrades: prev ? { ...prev.upgrades } : {},
  };
  state.stage = stage;
  state.nextLevelReady = false;
  state.defeated = false;
  state.levelComplete = false;
  startStage(state);
}

// Called when the heart container is collected: go straight to the next stage's ready menu.
export function advanceLevel(state) {
  if (state.defeated || state.stage >= BOSS_STAGE) return false;
  state.stage++;
  state.nextLevelReady = true;
  startStage(state);
  return true;
}

export function gainXp(state, amount) {
  state.player.xp += amount;
  if (state.player.level >= MAX_PLAYER_LEVEL) {
    state.player.xp = 0;
    return;
  }
  let xpNeeded = xpNeededForLevel(state.player.level);
  while (state.player.level < MAX_PLAYER_LEVEL && state.player.xp >= xpNeeded) {
    state.player.xp -= xpNeeded;
    state.player.level++;
    state.skillPoints++;
    xpNeeded = xpNeededForLevel(state.player.level);
  }
}
