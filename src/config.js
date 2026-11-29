// Waves last 20 seconds each. After the listed waves, the final wave's
// settings continue to escalate using the rules in getWaveConfig().
export const WAVE_DURATION = 20;
export const WAVES = [
  { spawnInterval: 1.25, monsterSpeed: 23, eliteChance: 0 },
  { spawnInterval: 1.15, monsterSpeed: 28, eliteChance: 0 },
  { spawnInterval: 1.05, monsterSpeed: 33, eliteChance: 0.05 },
  { spawnInterval: 0.95, monsterSpeed: 38, eliteChance: 0.12 },
  { spawnInterval: 0.85, monsterSpeed: 43, eliteChance: 0.2 },
  { spawnInterval: 0.75, monsterSpeed: 48, eliteChance: 0.28 },
];

export const ENDLESS_WAVE_SCALING = {
  spawnIntervalDecrease: 0.08,
  minimumSpawnInterval: 0.34,
  monsterSpeedIncrease: 4,
  maximumMonsterSpeed: 95,
  eliteChanceIncrease: 0.08,
  maximumEliteChance: 0.75,
};

export function getWaveNumber(elapsedSeconds) {
  return 1 + Math.floor(elapsedSeconds / WAVE_DURATION);
}

export function getWaveConfig(waveNumber) {
  const configuredWave = WAVES[waveNumber - 1];
  if (configuredWave) return configuredWave;

  const lastWave = WAVES[WAVES.length - 1];
  const extraWaves = waveNumber - WAVES.length;
  return {
    spawnInterval: Math.max(
      ENDLESS_WAVE_SCALING.minimumSpawnInterval,
      lastWave.spawnInterval - extraWaves * ENDLESS_WAVE_SCALING.spawnIntervalDecrease,
    ),
    monsterSpeed: Math.min(
      ENDLESS_WAVE_SCALING.maximumMonsterSpeed,
      lastWave.monsterSpeed + extraWaves * ENDLESS_WAVE_SCALING.monsterSpeedIncrease,
    ),
    eliteChance: Math.min(
      ENDLESS_WAVE_SCALING.maximumEliteChance,
      lastWave.eliteChance + extraWaves * ENDLESS_WAVE_SCALING.eliteChanceIncrease,
    ),
  };
}
