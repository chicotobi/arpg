import { WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { getLevelConfig, getMonsterConfig } from './config.js';
import { clampToArena } from './world.js';

const CONTACT_RANGE = 15;
const HIT_RADIUS = 12;
const HIT_COOLDOWN = 0.12;

export function createEnemy(level, x, y) {
  const { maxHp, speed, aggroRange } = getMonsterConfig(level);
  return { x, y, level, hp: maxHp, maxHp, speed, aggroRange, hitTimer: 0, aggro: false };
}

export function spawnStageEnemies(stage) {
  const { enemyCount } = getLevelConfig(stage);
  const columns = Math.ceil(Math.sqrt(enemyCount * WORLD_WIDTH / WORLD_HEIGHT));
  const rows = Math.ceil(enemyCount / columns);
  const cellWidth = WORLD_WIDTH / columns;
  const cellHeight = WORLD_HEIGHT / rows;
  const enemies = [];

  for (let i = 0; i < enemyCount; i++) {
    // Each stage introduces monsters up to that stage's level; earlier levels remain possible.
    const level = 1 + Math.floor(Math.random() * stage);
    const column = i % columns;
    const row = Math.floor(i / columns);
    // Spread the fixed enemy population across the whole arena, away from the start.
    const x = Math.max(100, (column + 0.5) * cellWidth + (Math.random() - 0.5) * cellWidth * 0.35);
    const y = (row + 0.5) * cellHeight + (Math.random() - 0.5) * cellHeight * 0.35;
    enemies.push(createEnemy(
      level,
      Math.min(WORLD_WIDTH - 20, x),
      Math.max(20, Math.min(WORLD_HEIGHT - 20, y)),
    ));
  }
  return enemies;
}

// Returns true when the enemy is touching the player this frame.
export function updateEnemy(enemy, player, dt, canAct) {
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const distance = Math.hypot(dx, dy) || 1;
  if (!enemy.aggro && distance <= enemy.aggroRange) enemy.aggro = true;
  enemy.hitTimer = Math.max(0, enemy.hitTimer - dt);
  if (!canAct || !enemy.aggro) return false;

  enemy.x += dx / distance * enemy.speed * dt;
  enemy.y += dy / distance * enemy.speed * dt;
  clampToArena(enemy);
  return distance < CONTACT_RANGE;
}

export function canHitEnemy(enemy, x, y) {
  return enemy.hitTimer <= 0 && Math.hypot(x - enemy.x, y - enemy.y) < HIT_RADIUS;
}

// Returns true when the hit kills the enemy.
export function damageEnemy(enemy, amount) {
  enemy.hp -= amount;
  enemy.hitTimer = HIT_COOLDOWN;
  enemy.aggro = true;
  return enemy.hp <= 0;
}

export function enemyXpReward(enemy) {
  return 1 + (enemy.level - 1) * 2;
}
