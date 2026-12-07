// Fixed enemy populations and difficulty settings for each player level.
export const LEVELS = [
  { enemyCount: 10, monsterSpeed: 23 },
];

export const LEVEL_SCALING = {
  enemyCountIncrease: 20,
  monsterSpeedIncrease: 10,
  aggroRangeIncrease: 8,
  maximumMonsterSpeed: 95,
};

export function getEnemyProbabilities(level) {
  if (level < 1) {
    throw new RangeError('Level must be at least 1');
  }

  const normalWeight = Math.max(20, 100 - (level - 1) * 10);
  const eliteWeight = level < 3 ? 0 : Math.min(60, (level - 2) * 20);
  const championWeight = level < 5 ? 0 : Math.min(80, (level - 4) * 20);
  const totalWeight = normalWeight + eliteWeight + championWeight;

  return {
    enemy_1: Number((normalWeight / totalWeight).toFixed(3)),
    enemy_2: Number((eliteWeight / totalWeight).toFixed(3)),
    enemy_3: Number((championWeight / totalWeight).toFixed(3)),
  };
}

export function getLevelConfig(level) {
  const configuredLevel = LEVELS[level - 1];
  if (configuredLevel) return configuredLevel;

  const lastLevel = LEVELS[LEVELS.length - 1];
  const extraLevels = level - LEVELS.length;
  return {
    enemyCount: lastLevel.enemyCount + extraLevels * LEVEL_SCALING.enemyCountIncrease,
    monsterSpeed: Math.min(
      LEVEL_SCALING.maximumMonsterSpeed,
      lastLevel.monsterSpeed + extraLevels * LEVEL_SCALING.monsterSpeedIncrease,
    ),
  };
}
