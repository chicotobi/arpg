import { BOSS_STAGE, HEALTH_MAX, WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { spawnStageEnemies } from './enemy.js';
import { centerCamera } from './world.js';
import { anyUpgradeLeft, createUpgrades } from './upgrades.js';

export const MAX_STAGE = BOSS_STAGE;
export const MAX_PLAYER_LEVEL = 12;
const PLAYER_START_X = 48;

export function xpNeededForLevel(level) {
  return level >= MAX_PLAYER_LEVEL ? Infinity : 10 * (level + 1);
}

export function createGameState() {
  return {
    player: null,
    monsters: [],
    fireballs: [],
    enemyFireballs: [],
    fireballCooldown: 0,
    heartContainer: null,
    stage: 1,
    ready: true,
    paused: false,
    libraryOpen: false,
    discoveredMonsters: new Set(),
    defeated: false,
    levelComplete: false,
    lastTime: 0,
    score: 0,
    deaths: 0,
    cameraX: 0,
    cameraY: 0,
    // Progression persists through a run restart after defeat.
    savedLevel: 0,
    savedXp: 0,
    savedMaxHealth: HEALTH_MAX,
    savedUpgrades: createUpgrades(),
    // Level ups waiting for an upgrade choice; the game is frozen while this is > 0.
    pendingUpgrades: 0,
  };
}

export function startStage(state, showReady = true) {
  state.fireballs = [];
  state.enemyFireballs = [];
  state.fireballCooldown = 0;
  state.heartContainer = null;
  state.player.x = PLAYER_START_X;
  state.player.y = WORLD_HEIGHT / 2;
  state.player.hurtTimer = 0;
  centerCamera(state);
  state.ready = showReady;
  state.paused = false;
  state.libraryOpen = false;
  state.monsters = spawnStageEnemies(state.stage);
}

export function resetRun(state, stage = state.stage, { preserveCounters = false } = {}) {
  const maxHealth = state.savedMaxHealth ?? HEALTH_MAX;
  state.player = { x: PLAYER_START_X, y: WORLD_HEIGHT / 2, health: maxHealth, maxHealth, hurtTimer: 0, level: state.savedLevel, xp: state.savedXp, upgrades: { ...state.savedUpgrades } };
  state.stage = stage;
  state.defeated = false;
  state.levelComplete = false;
  if (!preserveCounters) {
    state.score = 0;
    state.deaths = 0;
  }
  state.discoveredMonsters = new Set();
  startStage(state);
}

export function advanceLevel(state) {
  if (!state.levelComplete || state.defeated) return false;
  if (state.stage >= MAX_STAGE) return false;
  state.stage++;
  state.levelComplete = false;
  startStage(state, false);
  return true;
}

export function gainXp(state, amount) {
  state.player.xp += amount;
  if (state.player.level >= MAX_PLAYER_LEVEL) {
    state.player.xp = 0;
    state.savedXp = 0;
    return;
  }
  let xpNeeded = xpNeededForLevel(state.player.level);
  while (state.player.level < MAX_PLAYER_LEVEL && state.player.xp >= xpNeeded) {
    state.player.xp -= xpNeeded;
    state.player.level++;
    if (anyUpgradeLeft(state.player.upgrades)) state.pendingUpgrades++;
    xpNeeded = xpNeededForLevel(state.player.level);
  }
  state.savedLevel = state.player.level;
  state.savedXp = state.player.xp;
}
