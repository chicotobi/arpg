import { HEALTH_MAX, WORLD_HEIGHT } from './constants.js';
import { spawnStageEnemies } from './enemy.js';
import { centerCamera } from './world.js';

export const LEVEL_START_GRACE = 1;
const PLAYER_START_X = 48;

export function xpNeededForLevel(level) {
  return 5 * level;
}

export function attackDamage(level) {
  return 1;
}

export function createGameState() {
  return {
    player: null,
    monsters: [],
    fireballs: [],
    stage: 1,
    stageStartTimer: 0,
    defeated: false,
    levelComplete: false,
    lastTime: 0,
    score: 0,
    cameraX: 0,
    cameraY: 0,
    // Progression persists through a run restart after defeat.
    savedLevel: 1,
    savedXp: 0,
  };
}

export function startStage(state) {
  state.fireballs = [];
  state.player.x = PLAYER_START_X;
  state.player.y = WORLD_HEIGHT / 2;
  state.player.health = HEALTH_MAX;
  state.player.hurtTimer = 0;
  centerCamera(state);
  state.stageStartTimer = LEVEL_START_GRACE;
  state.monsters = spawnStageEnemies(state.stage);
}

export function resetRun(state) {
  state.player = { x: PLAYER_START_X, y: WORLD_HEIGHT / 2, health: HEALTH_MAX, hurtTimer: 0, level: state.savedLevel, xp: state.savedXp };
  state.defeated = false;
  state.levelComplete = false;
  state.score = 0;
  startStage(state);
}

export function advanceLevel(state) {
  if (!state.levelComplete || state.defeated) return false;
  state.stage++;
  state.levelComplete = false;
  startStage(state);
  return true;
}

export function gainXp(state, amount) {
  state.player.xp += amount;
  let xpNeeded = xpNeededForLevel(state.player.level);
  while (state.player.xp >= xpNeeded) {
    state.player.xp -= xpNeeded;
    state.player.level++;
    state.player.health = HEALTH_MAX;
    xpNeeded = xpNeededForLevel(state.player.level);
  }
  state.savedLevel = state.player.level;
  state.savedXp = state.player.xp;
}
