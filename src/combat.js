import { BOSS_STAGE, FIREBALL_SPEED, HEALTH_MAX, PLAYER_SPEED, WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { updateBosses } from './boss.js';
import { canHitEnemy, damageEnemy, updateEnemy } from './enemy.js';
import { advanceLevel, gainXp } from './progression.js';
import {
  fireballCooldown, fireballCount, fireballDamage, fireballLifetime,
  iceChillDuration, iceCooldown, iceDamage, iceFrostbiteBonus, icePierce,
  lightningCooldown, lightningDamage, lightningJumps, lightningRange,
} from './upgrades.js';
import { centerCamera, clampToArena } from './world.js';

const FIREBALL_WEDGE_ANGLE = Math.PI / 3;
const HURT_COOLDOWN = 0.85;
const HEART_PICKUP_RANGE = 14;
const ICE_SPEED = 125;
const ICE_LIFETIME = 0.95;
const ICE_BOSS_DAMAGE_MULTIPLIER = 1.0;
const LIGHTNING_SPEED = 200;
const LIGHTNING_LINK_RANGE = 62;
const LIGHTNING_ARC_LIFETIME = 0.16;
const LIGHTNING_BOSS_DAMAGE_MULTIPLIER = 1.0;
const LIGHTNING_CHAIN_DAMAGE_RATIO = 0.7;

export function castSpell(state, targetX, targetY) {
  if (state.defeated || state.levelComplete || state.heartContainer || state.spellCooldown > 0) return;
  const dx = targetX - state.player.x;
  const dy = targetY - state.player.y;
  const aimAngle = Math.atan2(dy, dx);
  const { upgrades } = state.player;
  const isIce = state.element === 'ice';
  const isLightning = state.element === 'lightning';

  if (isLightning) {
    state.fireballs.push({
      x: state.player.x,
      y: state.player.y,
      vx: Math.cos(aimAngle) * LIGHTNING_SPEED,
      vy: Math.sin(aimAngle) * LIGHTNING_SPEED,
      damage: lightningDamage(upgrades.damage),
      life: lightningRange(upgrades.range) / LIGHTNING_SPEED,
      element: 'lightning',
      jumps: lightningJumps(upgrades.jumps),
    });
    state.spellCooldown = lightningCooldown(upgrades.cooldown);
    return;
  }

  const count = isIce ? 1 : fireballCount(upgrades.number);
  const damage = isIce ? iceDamage(upgrades.frost) : fireballDamage(upgrades.damage);
  const life = isIce ? ICE_LIFETIME : fireballLifetime(upgrades.range);

  for (let i = 0; i < count; i++) {
    const spread = count === 1
      ? 0
      : -FIREBALL_WEDGE_ANGLE / 2 + FIREBALL_WEDGE_ANGLE * i / (count - 1);
    const angle = aimAngle + spread;
    state.fireballs.push({
      x: state.player.x,
      y: state.player.y,
      vx: Math.cos(angle) * (isIce ? ICE_SPEED : FIREBALL_SPEED),
      vy: Math.sin(angle) * (isIce ? ICE_SPEED : FIREBALL_SPEED),
      damage,
      life,
      element: isIce ? 'ice' : 'fire',
      hitsRemaining: isIce ? icePierce(upgrades.pierce) + 1 : 1,
      hitEnemies: isIce ? new Set() : null,
      chillDuration: isIce ? iceChillDuration(upgrades.chill) : 0,
    });
  }
  state.spellCooldown = isIce ? iceCooldown(upgrades.cooldown) : fireballCooldown(upgrades.cooldown);
}

function recordEnemyDamage(state, target, amount) {
  if (damageEnemy(target, amount)) {
    state.discoveredMonsters.add(target.isBoss ? BOSS_STAGE : target.level);
    state.score++;
    gainXp(state, target.xp);
  }
}

function chainLightning(state, firstTarget, damage, jumps) {
  const hit = new Set([firstTarget]);
  let origin = firstTarget;
  for (let jump = 0; jump < jumps; jump++) {
    const target = state.monsters
      .filter(monster => !hit.has(monster) && monster.hp > 0 &&
        Math.hypot(monster.x - origin.x, monster.y - origin.y) <= LIGHTNING_LINK_RANGE)
      .sort((a, b) => Math.hypot(a.x - origin.x, a.y - origin.y) - Math.hypot(b.x - origin.x, b.y - origin.y))[0];
    if (!target) break;
    state.lightningArcs.push({
      fromX: origin.x, fromY: origin.y, toX: target.x, toY: target.y,
      life: LIGHTNING_ARC_LIFETIME,
    });
    hit.add(target);
    recordEnemyDamage(state, target, damage * LIGHTNING_CHAIN_DAMAGE_RATIO);
    origin = target;
  }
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
    const target = state.monsters.find(monster =>
      (!ball.hitEnemies || !ball.hitEnemies.has(monster)) && canHitEnemy(monster, ball.x, ball.y),
    );
    if (!target) continue;
    if (ball.element === 'ice') {
      const wasChilled = target.slowTimer > 0;
      ball.hitEnemies.add(target);
      ball.hitsRemaining--;
      target.slowTimer = Math.max(target.slowTimer ?? 0, ball.chillDuration);
      const damage = ball.damage * (wasChilled ? 1 + iceFrostbiteBonus(state.player.upgrades.frost) : 1);
      recordEnemyDamage(state, target, damage * (target.isBoss ? ICE_BOSS_DAMAGE_MULTIPLIER : 1));
      if (ball.hitsRemaining <= 0 || target.isBoss) ball.life = 0;
    } else if (ball.element === 'lightning') {
      ball.life = 0;
      recordEnemyDamage(state, target, ball.damage * (target.isBoss ? LIGHTNING_BOSS_DAMAGE_MULTIPLIER : 1));
      chainLightning(state, target, ball.damage, ball.jumps);
    } else {
      ball.life = 0;
      recordEnemyDamage(state, target, ball.damage);
    }
  }
}

function updateLightningArcs(state, dt) {
  for (const arc of state.lightningArcs) arc.life -= dt;
  state.lightningArcs = state.lightningArcs.filter(arc => arc.life > 0);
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
  advanceLevel(state);
}

export function updateCombat(state, dt, heldDirections) {
  if (state.defeated || state.levelComplete || state.ready || state.paused || state.libraryOpen) return;

  movePlayer(state, dt, heldDirections);
  state.player.hurtTimer = Math.max(0, state.player.hurtTimer - dt);
  state.spellCooldown = Math.max(0, state.spellCooldown - dt);
  updateLightningArcs(state, dt);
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
      state.lightningArcs = [];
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
