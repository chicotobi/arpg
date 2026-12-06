// Fixed enemy populations and difficulty settings for each player level.
export const LEVELS = [
  { enemyCount: 5, monsterSpeed: 23, eliteChance: 0.1},
];

export const LEVEL_SCALING = {
  enemyCountIncrease: 5,
  monsterSpeedIncrease: 5,
  maximumMonsterSpeed: 95,
  eliteChanceIncrease: 0.1,
  maximumEliteChance: 1,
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
