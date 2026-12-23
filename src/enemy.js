import { BOSS_STAGE, PLAYER_START_X, WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { clampToArena, getHazardAt, overlapsObstacle, resolveObstacles } from './world.js';

export const ENEMY_RADIUS = 8;
const CONTACT_RANGE = 15;
const HIT_RADIUS = 12;
const HIT_COOLDOWN = 0.12;
const SPAWN_CLEARANCE = 12;
const SPAWN_POSITION_ATTEMPTS = 100;
const BOSS_HEALTH = 800;

export function createEnemy(level) {  
  const maxHp = 1 + 2 * (level - 1);
  const speed = 20 + 10 * (level - 1);
  const aggroRange = 80 + 10 * (level - 1);
  const xp = level;
  return {level, hp: maxHp, maxHp, speed, aggroRange, xp, hitTimer: 0, flashTimer: 0, kbVx: 0, kbVy: 0, aggro: false, walkTime: Math.random() * 10, facing: 0};
}

function createBoss() {
  const boss = createEnemy(BOSS_STAGE);
  boss.hp = BOSS_HEALTH;
  boss.maxHp = BOSS_HEALTH;
  boss.x = WORLD_WIDTH / 2;
  boss.y = WORLD_HEIGHT / 2;
  boss.xp = 0;
  boss.aggro = true;
  boss.isBoss = true;
  boss.movementTime = 0;
  boss.fireballTimer = 1.5;
  boss.minionTimer = 6;
  return boss;
}

function isClearSpawn(x, y, world, existing) {
  if (overlapsObstacle(world, x, y, ENEMY_RADIUS + 2)) return false;
  return !existing.some(other => Math.hypot(x - other.x, y - other.y) < ENEMY_RADIUS * 2);
}

function findSpawnPosition(minPlayerDistance, fallbackX, fallbackY, world, existing) {
  let bestPosition = { x: fallbackX, y: fallbackY };
  let bestDistance = isClearSpawn(fallbackX, fallbackY, world, existing)
    ? Math.hypot(fallbackX - PLAYER_START_X, fallbackY - WORLD_HEIGHT / 2)
    : -1;

  for (let attempt = 0; attempt < SPAWN_POSITION_ATTEMPTS; attempt++) {
    const x = 20 + Math.random() * (WORLD_WIDTH - 40);
    const y = 20 + Math.random() * (WORLD_HEIGHT - 40);
    if (!isClearSpawn(x, y, world, existing)) continue;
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

export function spawnStageEnemies(stage, world) {
  if (stage === BOSS_STAGE) return [createBoss()];

  const enemyCount = 10 * stage;
  const columns = Math.ceil(Math.sqrt(enemyCount * WORLD_WIDTH / WORLD_HEIGHT));
  const rows = Math.ceil(enemyCount / columns);
  const cellWidth = WORLD_WIDTH / columns;
  const cellHeight = WORLD_HEIGHT / rows;
  const enemies = [];

  for (let i = 0; i < enemyCount; i++) {
    // Each stage introduces monsters up to that stage's level; earlier levels remain possible.
    const level = 1 + Math.floor(Math.random() * stage);
    const enemy = createEnemy(level);
    
    const column = i % columns;
    const row = Math.floor(i / columns);
    // Keep each monster outside its aggro radius (plus a little buffer) from
    // the player's stage-start position, so the arena opens without aggro.
    const fallbackX = Math.max(100, (column + 0.5) * cellWidth + (Math.random() - 0.5) * cellWidth * 0.35);
    const fallbackY = (row + 0.5) * cellHeight + (Math.random() - 0.5) * cellHeight * 0.35;
    const safeDistance = enemy.aggroRange + SPAWN_CLEARANCE;
    const position = findSpawnPosition(
      safeDistance,
      Math.min(WORLD_WIDTH - 20, fallbackX),
      Math.max(20, Math.min(WORLD_HEIGHT - 20, fallbackY)),
      world,
      enemies,
    );
    enemy.x = position.x;
    enemy.y = position.y;
    resolveObstacles(enemy, world, ENEMY_RADIUS);
    clampToArena(enemy);
    enemies.push(enemy);
  }
  return enemies;
}

// Returns true when the enemy is touching the player this frame.
export function updateEnemy(enemy, player, dt, world) {
  enemy.hitTimer = Math.max(0, enemy.hitTimer - dt);
  enemy.flashTimer = Math.max(0, (enemy.flashTimer ?? 0) - dt);
  enemy.slowTimer = Math.max(0, (enemy.slowTimer ?? 0) - dt);
  if (enemy.isBoss) return false;
  if (enemy.kbVx || enemy.kbVy) {
    enemy.x += enemy.kbVx * dt;
    enemy.y += enemy.kbVy * dt;
    const damp = Math.max(0, 1 - dt * 14);
    enemy.kbVx *= damp;
    enemy.kbVy *= damp;
    if (Math.hypot(enemy.kbVx, enemy.kbVy) < 2) { enemy.kbVx = 0; enemy.kbVy = 0; }
    resolveObstacles(enemy, world, ENEMY_RADIUS);
    clampToArena(enemy);
  }
  const dx = player.x - enemy.x;
  const dy = player.y - enemy.y;
  const distance = Math.hypot(dx, dy) || 1;
  if (!enemy.aggro && distance <= enemy.aggroRange) enemy.aggro = true;
  if (!enemy.aggro) return false;

  const mud = getHazardAt(world, enemy.x, enemy.y) === 'mud' ? 0.6 : 1;
  const speed = enemy.speed * (enemy.slowTimer > 0 ? 0.5 : 1) * mud;
  enemy.x += dx / distance * speed * dt;
  enemy.y += dy / distance * speed * dt;
  enemy.walkTime = (enemy.walkTime ?? 0) + dt * (enemy.slowTimer > 0 ? 0.5 : 1);
  enemy.facing = dx < 0 ? -1 : 1;
  resolveObstacles(enemy, world, ENEMY_RADIUS);
  clampToArena(enemy);
  return Math.hypot(player.x - enemy.x, player.y - enemy.y) < CONTACT_RANGE;
}

export function canHitEnemy(enemy, x, y) {
  const hitRadius = enemy.isBoss ? 26 : HIT_RADIUS;
  return enemy.hitTimer <= 0 && Math.hypot(x - enemy.x, y - enemy.y) < hitRadius;
}

// Returns true when the hit kills the enemy.
export function damageEnemy(enemy, amount, knockX = 0, knockY = 0) {
  enemy.hp -= amount;
  enemy.hitTimer = HIT_COOLDOWN;
  enemy.flashTimer = 0.09;
  enemy.aggro = true;
  if (!enemy.isBoss) {
    enemy.kbVx = knockX;
    enemy.kbVy = knockY;
  }
  return enemy.hp <= 0;
}
