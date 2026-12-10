import { WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { clampToArena } from './world.js';

const CONTACT_RANGE = 15;
const HIT_RADIUS = 12;
const HIT_COOLDOWN = 0.12;
const PLAYER_START_X = 48;
const SPAWN_CLEARANCE = 12;
const SPAWN_POSITION_ATTEMPTS = 100;

export function getLevelConfig(level) {
  return {
    enemyCount: 10 * level,
  };
}

export function getMonsterConfig(level) {
  return {
    maxHp: 1 + 2 * (level - 1),
    speed: 20 + 10 * (level - 1),
    aggroRange: 80 + 10 * (level - 1),
  };
}

export function createEnemy(level, x, y) {
  const { maxHp, speed, aggroRange } = getMonsterConfig(level);
  return { x, y, level, hp: maxHp, maxHp, speed, aggroRange, hitTimer: 0, aggro: false };
}

function findSpawnPosition(minPlayerDistance, fallbackX, fallbackY) {
  let bestPosition = { x: fallbackX, y: fallbackY };
  let bestDistance = Math.hypot(fallbackX - PLAYER_START_X, fallbackY - WORLD_HEIGHT / 2);

  for (let attempt = 0; attempt < SPAWN_POSITION_ATTEMPTS; attempt++) {
    const x = 20 + Math.random() * (WORLD_WIDTH - 40);
    const y = 20 + Math.random() * (WORLD_HEIGHT - 40);
    const distance = Math.hypot(x - PLAYER_START_X, y - WORLD_HEIGHT / 2);

    if (distance >= minPlayerDistance) return { x, y };
    if (distance > bestDistance) {
      bestPosition = { x, y };
      bestDistance = distance;
    }
  }

  // If a later stage's aggro radius leaves very little room, use the safest
  // sampled location rather than hanging the stage start in a rejection loop.
  return bestPosition;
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
    // Keep each monster outside its aggro radius (plus a little buffer) from
    // the player's stage-start position, so the arena opens without aggro.
    const fallbackX = Math.max(100, (column + 0.5) * cellWidth + (Math.random() - 0.5) * cellWidth * 0.35);
    const fallbackY = (row + 0.5) * cellHeight + (Math.random() - 0.5) * cellHeight * 0.35;
    const safeDistance = getMonsterConfig(level).aggroRange + SPAWN_CLEARANCE;
    const position = findSpawnPosition(
      safeDistance,
      Math.min(WORLD_WIDTH - 20, fallbackX),
      Math.max(20, Math.min(WORLD_HEIGHT - 20, fallbackY)),
    );
    enemies.push(createEnemy(level, position.x, position.y));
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
  return enemy.level;
}
