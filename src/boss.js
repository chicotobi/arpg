import { WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { clampToArena, resolveObstacles } from './world.js';
import { createEnemy, ENEMY_RADIUS } from './enemy.js';

const BOSS_MOVE_RATE = 0.12;
const BOSS_FIREBALL_INTERVAL = 3.5;
const BOSS_FIREBALL_SPEED = 52;
const BOSS_MINION_INTERVAL = 8;

function spawnMinions(boss, world) {
  const healthRatio = boss.hp / boss.maxHp;
  const level = healthRatio > 0.5 ? 2 : healthRatio > 0.25 ? 4 : 6;
  return Array.from({ length: 3 }, (_, index) => {
    const minion = createEnemy(level);
    const angle = (Math.PI * 2 * index / 3) + boss.movementTime;
    minion.x = boss.x + Math.cos(angle) * 38;
    minion.y = boss.y + Math.sin(angle) * 38;
    minion.aggro = true;
    resolveObstacles(minion, world, ENEMY_RADIUS);
    clampToArena(minion);
    return minion;
  });
}

function fireEightWays(boss) {
  return Array.from({ length: 8 }, (_, index) => {
    const angle = Math.PI * 2 * index / 8;
    return {
      x: boss.x,
      y: boss.y,
      vx: Math.cos(angle) * BOSS_FIREBALL_SPEED,
      vy: Math.sin(angle) * BOSS_FIREBALL_SPEED,
      damage: 1,
      life: 7,
    };
  });
}

export function updateBosses(state, dt) {
  const spawned = [];
  for (const boss of state.monsters) {
    if (!boss.isBoss) continue;

    boss.movementTime += dt * BOSS_MOVE_RATE * (boss.slowTimer > 0 ? 0.8 : 1);
    boss.x = WORLD_WIDTH / 2 + Math.sin(boss.movementTime) * (WORLD_WIDTH * 0.28);
    boss.y = WORLD_HEIGHT / 2 + Math.sin(boss.movementTime * 2) * (WORLD_HEIGHT * 0.18);
    clampToArena(boss);
    const healthRatio = boss.hp / boss.maxHp;
    const colorSpeed = healthRatio > 0.5 ? 25 : healthRatio > 0.25 ? 90 : 180;
    boss.colorPhase = ((boss.colorPhase ?? 0) + dt * colorSpeed) % 360;

    boss.fireballTimer -= dt;
    if (boss.fireballTimer <= 0) {
      state.enemyFireballs.push(...fireEightWays(boss));
      boss.fireballTimer = BOSS_FIREBALL_INTERVAL;
    }

    boss.minionTimer -= dt;
    if (boss.minionTimer <= 0) {
      spawned.push(...spawnMinions(boss, state.world));
      boss.minionTimer = BOSS_MINION_INTERVAL;
    }
  }
  if (spawned.length) state.monsters.push(...spawned);
}
