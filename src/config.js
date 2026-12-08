// Fixed enemy populations and per-monster level scaling.
import { AGGRO_RANGE } from './constants.js';

export const LEVELS = [
  { enemyCount: 10 },
];

export const LEVEL_SCALING = {
  enemyCountIncrease: 20,
  monsterSpeedIncrease: 10,
  aggroRangeIncrease: 8,
  maximumMonsterSpeed: 95,
};

export function getLevelConfig(level) {
  if (level < 1) {
    throw new RangeError('Level must be at least 1');
  }

  const configuredLevel = LEVELS[level - 1];
  if (configuredLevel) return configuredLevel;

  const lastLevel = LEVELS[LEVELS.length - 1];
  const extraLevels = level - LEVELS.length;
  return {
    enemyCount: lastLevel.enemyCount + extraLevels * LEVEL_SCALING.enemyCountIncrease,
  };
}

export function getMonsterConfig(level) {
  if (!Number.isInteger(level) || level < 1) {
    throw new RangeError('Monster level must be a positive integer');
  }

  return {
    maxHp: 1 + (level - 1) * 2,
    speed: Math.min(
      LEVEL_SCALING.maximumMonsterSpeed,
      LEVELS[0].monsterSpeed ?? 23 + (level - 1) * LEVEL_SCALING.monsterSpeedIncrease,
    ),
    aggroRange: AGGRO_RANGE + (level - 1) * LEVEL_SCALING.aggroRangeIncrease,
  };
}
