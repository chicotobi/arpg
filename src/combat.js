import { BOSS_STAGE, FIREBALL_SPEED, HEALTH_MAX, PLAYER_SPEED, WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { updateBosses } from './boss.js';
import { canHitEnemy, damageEnemy, updateEnemy } from './enemy.js';
import { gainXp } from './progression.js';
import { fireballCooldown, fireballCount, fireballDamage, fireballLifetime } from './upgrades.js';
import { centerCamera, clampToArena } from './world.js';

const FIREBALL_WEDGE_ANGLE = Math.PI / 3;
const HURT_COOLDOWN = 0.85;
const HEART_PICKUP_RANGE = 14;

export function castFireball(state, targetX, targetY) {
  if (state.defeated || state.levelComplete || state.heartContainer || state.pendingUpgrades > 0 || state.fireballCooldown > 0) return;
  const dx = targetX - state.player.x;
  const dy = targetY - state.player.y;
  const aimAngle = Math.atan2(dy, dx);
  const { upgrades } = state.player;
  const count = fireballCount(upgrades.number);
  const damage = fireballDamage(upgrades.damage);
  const life = fireballLifetime(upgrades.range);

  for (let i = 0; i < count; i++) {
    const spread = count === 1
      ? 0
      : -FIREBALL_WEDGE_ANGLE / 2 + FIREBALL_WEDGE_ANGLE * i / (count - 1);
    const angle = aimAngle + spread;
    state.fireballs.push({
      x: state.player.x,
      y: state.player.y,
      vx: Math.cos(angle) * FIREBALL_SPEED,
      vy: Math.sin(angle) * FIREBALL_SPEED,
      damage,
      life,
    });
  }
  state.fireballCooldown = fireballCooldown(upgrades.cooldown);
}

function movePlayer(state, dt, heldDirections) {
  const { player } = state;
  const dx = (heldDirections.has('right') ? 1 : 0) - (heldDirections.has('left') ? 1 : 0);
  const dy = (heldDirections.has('down') ? 1 : 0) - (heldDirections.has('up') ? 1 : 0);
  const length = Math.hypot(dx, dy) || 1;
  player.x += dx / length * PLAYER_SPEED * dt;
  player.y += dy / length * PLAYER_SPEED * dt;
  clampToArena(player);
  centerCamera(state);
}

function hurtPlayer(state) {
  if (state.player.hurtTimer > 0) return;
  state.player.health -= 1;
  state.player.hurtTimer = HURT_COOLDOWN;
  if (state.player.health <= 0) {
    state.defeated = true;
    state.deaths++;
  }
}

function updateEnemies(state, dt) {
  for (const monster of state.monsters) {
    if (updateEnemy(monster, state.player, dt, true)) hurtPlayer(state);
  }
}

function updateFireballs(state, dt) {
  for (const ball of state.fireballs) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.life -= dt;
    const target = state.monsters.find(monster => canHitEnemy(monster, ball.x, ball.y));
    if (!target) continue;
    ball.life = 0;
    if (damageEnemy(target, ball.damage)) {
      state.discoveredMonsters.add(target.isBoss ? BOSS_STAGE : target.level);
      state.score++;
      gainXp(state, target.xp);
    }
  }
}

function updateEnemyFireballs(state, dt) {
  for (const ball of state.enemyFireballs) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.life -= dt;
    if (Math.hypot(ball.x - state.player.x, ball.y - state.player.y) < 11) {
      ball.life = 0;
      hurtPlayer(state);
    }
  }
  state.enemyFireballs = state.enemyFireballs.filter(ball =>
    ball.life > 0 && ball.x > -8 && ball.x < WORLD_WIDTH + 8 && ball.y > -8 && ball.y < WORLD_HEIGHT + 8,
  );
}

function collectHeartContainer(state) {
  if (state.monsters.length || state.defeated || state.stage === BOSS_STAGE) return;

  if (!state.heartContainer) {
    state.fireballs = [];
    state.heartContainer = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
  }

  const dx = state.player.x - state.heartContainer.x;
  const dy = state.player.y - state.heartContainer.y;
  if (Math.hypot(dx, dy) > HEART_PICKUP_RANGE) return;

  state.player.maxHealth = (state.player.maxHealth ?? HEALTH_MAX) + 1;
  state.player.health = state.player.maxHealth;
  state.savedMaxHealth = state.player.maxHealth;
  state.heartContainer = null;
  state.levelComplete = true;
}

export function updateCombat(state, dt, heldDirections) {
  // A pending level-up choice freezes the whole game until an upgrade is picked.
  if (state.defeated || state.levelComplete || state.ready || state.paused || state.libraryOpen || state.pendingUpgrades > 0) return;

  movePlayer(state, dt, heldDirections);
  state.player.hurtTimer = Math.max(0, state.player.hurtTimer - dt);
  state.fireballCooldown = Math.max(0, state.fireballCooldown - dt);
  if (state.monsters.length > 0) {
    updateEnemies(state, dt);
    updateBosses(state, dt, true);
    updateFireballs(state, dt);
    state.monsters = state.monsters.filter(monster => monster.hp > 0);
    state.fireballs = state.fireballs.filter(ball =>
      ball.life > 0 && ball.x > -8 && ball.x < WORLD_WIDTH + 8 && ball.y > -8 && ball.y < WORLD_HEIGHT + 8,
    );
    if (state.stage === BOSS_STAGE && !state.monsters.some(monster => monster.isBoss)) {
      state.monsters = [];
      state.fireballs = [];
      state.enemyFireballs = [];
      for (let level = 1; level <= BOSS_STAGE; level++) {
        state.discoveredMonsters.add(level);
      }
      state.levelComplete = true;
      return;
    }
    updateEnemyFireballs(state, dt);
  }

  collectHeartContainer(state);
}
