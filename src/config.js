// Fixed enemy populations and difficulty settings for each player level.
export const LEVELS = [
  { enemyCount: 5, monsterSpeed: 23, eliteChance: 0.1, championChance: 0.05 },
];

export const LEVEL_SCALING = {
  enemyCountIncrease: 5,
  monsterSpeedIncrease: 5,
  maximumMonsterSpeed: 95,
  eliteChanceIncrease: 0.1,
  maximumEliteChance: 0.5,
  championChanceIncrease: 0.05,
  maximumChampionChance: 0.25,
};

export function getLevelConfig(level) {
  const configuredLevel = LEVELS[level - 1];
  if (configuredLevel) return configuredLevel;

  const lastLevel = LEVELS[LEVELS.length - 1];
  const extraLevels = level - LEVELS.length;
  const eliteChance = Math.min(
    LEVEL_SCALING.maximumEliteChance,
    lastLevel.eliteChance + extraLevels * LEVEL_SCALING.eliteChanceIncrease,
  );
  const championChance = Math.min(
    LEVEL_SCALING.maximumChampionChance,
    lastLevel.championChance + extraLevels * LEVEL_SCALING.championChanceIncrease,
  );
  return {
    enemyCount: lastLevel.enemyCount + extraLevels * LEVEL_SCALING.enemyCountIncrease,
    monsterSpeed: Math.min(
      LEVEL_SCALING.maximumMonsterSpeed,
      lastLevel.monsterSpeed + extraLevels * LEVEL_SCALING.monsterSpeedIncrease,
    ),
    eliteChance,
    championChance,
  };
}
