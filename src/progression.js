import { H, HEALTH_MAX, WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { getEnemyProbabilities, getLevelConfig } from './config.js';

export const LEVEL_START_GRACE = 1;

export function xpNeededForLevel(level) {
  return 5 + (level - 1) * 3;
}

export function attackDamage(level) {
  return 1 + Math.floor((level - 1) / 2);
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

function spawnLevelEnemies(state, level) {
  const levelConfig = getLevelConfig(level);
  const enemyProbabilities = getEnemyProbabilities(level);
  const columns = Math.ceil(Math.sqrt(levelConfig.enemyCount * WORLD_WIDTH / WORLD_HEIGHT));
  const rows = Math.ceil(levelConfig.enemyCount / columns);

  for (let i = 0; i < levelConfig.enemyCount; i++) {
    const roll = Math.random();
    const type = roll < enemyProbabilities.enemy_1 + enemyProbabilities.enemy_2
      ? roll < enemyProbabilities.enemy_1 ? 'normal' : 'elite'
      : 'champion';
    const maxHp = type === 'champion' ? 3 : type === 'elite' ? 2 : 1;
    const column = i % columns;
    const row = Math.floor(i / columns);
    const cellWidth = WORLD_WIDTH / columns;
    const cellHeight = WORLD_HEIGHT / rows;
    // Spread the fixed enemy population across the whole arena, away from the start.
    const x = Math.max(100, (column + 0.5) * cellWidth + (Math.random() - 0.5) * cellWidth * 0.35);
    const y = (row + 0.5) * cellHeight + (Math.random() - 0.5) * cellHeight * 0.35;

    state.monsters.push({
      x: Math.min(WORLD_WIDTH - 20, x),
      y: Math.max(20, Math.min(WORLD_HEIGHT - 20, y)),
      hp: maxHp,
      maxHp,
      type,
      elite: type === 'elite',
      champion: type === 'champion',
      hitTimer: 0,
      aggro: false,
    });
  }
}

export function startStage(state) {
  state.monsters = [];
  state.fireballs = [];
  state.player.x = 48;
  state.player.y = WORLD_HEIGHT / 2;
  state.player.health = HEALTH_MAX;
  state.player.hurtTimer = 0;
  state.cameraX = 0;
  state.cameraY = Math.max(0, Math.min(WORLD_HEIGHT - H, state.player.y - H / 2));
  state.stageStartTimer = LEVEL_START_GRACE;
  spawnLevelEnemies(state, state.stage);
}

export function resetRun(state) {
  state.stage = 1;
  state.player = {
    x: 48,
    y: WORLD_HEIGHT / 2,
    health: HEALTH_MAX,
    hurtTimer: 0,
    level: state.savedLevel,
    xp: state.savedXp,
  };
  state.monsters = [];
  state.fireballs = [];
  state.defeated = false;
  state.levelComplete = false;
  state.score = 0;
  state.cameraX = 0;
  state.cameraY = Math.max(0, Math.min(WORLD_HEIGHT - H, state.player.y - H / 2));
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
