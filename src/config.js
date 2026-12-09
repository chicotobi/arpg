import { AGGRO_RANGE } from './constants.js';

export function getLevelConfig(level) {
  return {
    enemyCount: 10 * level,
  };
}

export function getMonsterConfig(level) {
  return {
    maxHp: 1 + 2 * (level - 1),
    speed: 20 + 10 * (level - 1),
    aggroRange: AGGRO_RANGE + 8 * (level - 1),
  };
}
