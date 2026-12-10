export function getMonsterConfig(level) {
  return {
    maxHp: 1 + 2 * (level - 1),
    speed: 20 + 10 * (level - 1),
    aggroRange: 80 + 10 * (level - 1),
  };
}
