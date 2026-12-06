// Fixed enemy populations and difficulty settings for each player level.
export const LEVELS = [
  { enemyCount: 5, monsterSpeed: 23, eliteChance: 0 },
  { enemyCount: 7, monsterSpeed: 28, eliteChance: 0 },
  { enemyCount: 9, monsterSpeed: 33, eliteChance: 0.05 },
  { enemyCount: 12, monsterSpeed: 38, eliteChance: 0.12 },
  { enemyCount: 15, monsterSpeed: 43, eliteChance: 0.2 },
  { enemyCount: 18, monsterSpeed: 48, eliteChance: 0.28 },
];

export const LEVEL_SCALING = {
  enemyCountIncrease: 3,
  monsterSpeedIncrease: 4,
  maximumMonsterSpeed: 95,
  eliteChanceIncrease: 0.08,
  maximumEliteChance: 0.75,
};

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
    eliteChance: Math.min(
      LEVEL_SCALING.maximumEliteChance,
      lastLevel.eliteChance + extraLevels * LEVEL_SCALING.eliteChanceIncrease,
    ),
  };
}
