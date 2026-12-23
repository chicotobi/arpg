import { BOSS_STAGE, HEALTH_MAX, PLAYER_SPEED, WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { updateBosses } from './boss.js';
import { canHitEnemy, damageEnemy, updateEnemy } from './enemy.js';
import { advanceLevel, gainXp, getScreen } from './progression.js';
import { ELEMENTS, getSpellStats, iceFrostbiteBonus } from './upgrades.js';
import { recordRunHighscore, saveDiscoveredMonsters } from './storage.js';
import { centerCamera, clampToArena, getHazardAt, hitsObstacle, resolveObstacles } from './world.js';

const PLAYER_RADIUS = 6;
const FIREBALL_WEDGE_ANGLE = Math.PI / 3;
const HURT_COOLDOWN = 0.85;
const HEART_PICKUP_RANGE = 14;
const LIGHTNING_LINK_RANGE = 62;
const LIGHTNING_ARC_LIFETIME = 0.16;
const LIGHTNING_CHAIN_DAMAGE_RATIO = 0.7;
const PARTICLE_COLORS = {
  fire: ['#ff832e', '#ffe45c', '#e04a3c'],
  ice: ['#65dcff', '#b9f4ff', '#187dba'],
  lightning: ['#ffe45c', '#fff4d6', '#b88b21'],
};

const isInBounds = (b) => b.x > -8 && b.x < WORLD_WIDTH + 8 && b.y > -8 && b.y < WORLD_HEIGHT + 8;

export function castSpell(state, targetX, targetY) {
  if (state.defeated || state.levelComplete || state.heartContainer || state.spellCooldown > 0) return;
  const aimAngle = Math.atan2(targetY - state.player.y, targetX - state.player.x);
  const element = state.element;
  const { count, speed, cooldown, hitEnemies, ...spec } = getSpellStats(element, state.player.upgrades);

  for (let i = 0; i < count; i++) {
    const spread = count === 1 ? 0 : -FIREBALL_WEDGE_ANGLE / 2 + FIREBALL_WEDGE_ANGLE * i / (count - 1);
    const angle = aimAngle + spread;
    state.projectiles.push({
      x: state.player.x,
      y: state.player.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      speed,
      element,
      ...spec,
      ...(hitEnemies ? { hitEnemies: new Set() } : {}),
    });
  }
  state.spellCooldown = cooldown;
  state.player.facing = targetX < state.player.x ? -1 : 1;
  state.player.castTimer = 0.1;
}

function spawnDeathParticles(state, target, element) {
  const palette = PARTICLE_COLORS[element] ?? PARTICLE_COLORS.fire;
  const count = target.isBoss ? 18 : 8;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 28 + Math.random() * 44;
    state.particles.push({
      x: target.x, y: target.y,
      vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
      size: Math.random() < 0.5 ? 2 : 3,
      color: palette[i % palette.length],
      life: 0.28 + Math.random() * 0.2,
    });
  }
}

function spawnDamageNumber(state, target, amount, element) {
  const text = Number.isInteger(amount) ? String(amount) : amount.toFixed(1).replace(/\.0$/, '');
  state.damageNumbers.push({
    x: target.x + (Math.random() - 0.5) * 6,
    y: target.y - (target.isBoss ? 22 : 12),
    text,
    color: ELEMENTS[element]?.color ?? '#fff4d6',
    life: 0.55,
  });
}

function recordEnemyDamage(state, target, amount, element, knockX = 0, knockY = 0) {
  spawnDamageNumber(state, target, amount, element);
  if (damageEnemy(target, amount, knockX, knockY)) {
    spawnDeathParticles(state, target, element);
    const level = target.isBoss ? BOSS_STAGE : target.level;
    if (!state.discoveredMonsters.has(level)) {
      state.discoveredMonsters.add(level);
      saveDiscoveredMonsters(state.discoveredMonsters);
    }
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
    const dx = target.x - origin.x;
    const dy = target.y - origin.y;
    const dist = Math.hypot(dx, dy) || 1;
    recordEnemyDamage(state, target, damage * LIGHTNING_CHAIN_DAMAGE_RATIO, 'lightning', dx / dist * 65, dy / dist * 65);
    origin = target;
  }
}

function movePlayer(state, dt, heldDirections) {
  const { player } = state;
  const dx = (heldDirections.has('right') ? 1 : 0) - (heldDirections.has('left') ? 1 : 0);
  const dy = (heldDirections.has('down') ? 1 : 0) - (heldDirections.has('up') ? 1 : 0);
  const length = Math.hypot(dx, dy) || 1;
  const hazard = getHazardAt(state.world, player.x, player.y);
  const speed = PLAYER_SPEED * (hazard === 'mud' ? 0.65 : 1);
  const targetVx = dx / length * speed;
  const targetVy = dy / length * speed;
  if (hazard === 'ice') {
    const blend = Math.min(1, dt * 4);
    player.vx = (player.vx ?? 0) + (targetVx - (player.vx ?? 0)) * blend;
    player.vy = (player.vy ?? 0) + (targetVy - (player.vy ?? 0)) * blend;
  } else {
    player.vx = targetVx;
    player.vy = targetVy;
  }
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  if (dx !== 0) player.facing = dx;
  player.walkTime = dx || dy ? (player.walkTime ?? 0) + dt : 0;
  resolveObstacles(player, state.world, PLAYER_RADIUS);
  clampToArena(player);
  centerCamera(state);
  if (hazard === 'lava') hurtPlayer(state);
}

function hurtPlayer(state) {
  if (state.player.hurtTimer > 0) return;
  state.player.health -= 1;
  state.player.hurtTimer = HURT_COOLDOWN;
  if (state.player.health <= 0) {
    state.defeated = true;
    state.deaths++;
    state.newBest = recordRunHighscore(state, { cleared: false }).isNewBest;
  }
}

function updateEnemies(state, dt) {
  for (const monster of state.monsters) {
    if (updateEnemy(monster, state.player, dt, state.world)) hurtPlayer(state);
  }
}

const ON_HIT = {
  ice(state, ball, target) {
    const wasChilled = target.slowTimer > 0;
    ball.hitEnemies.add(target);
    ball.hitsRemaining--;
    target.slowTimer = Math.max(target.slowTimer ?? 0, ball.chillDuration);
    const damage = ball.damage * (wasChilled ? 1 + iceFrostbiteBonus(state.player.upgrades.frost) : 1);
    recordEnemyDamage(state, target, damage, 'ice', ball.vx / ball.speed * 70, ball.vy / ball.speed * 70);
    if (ball.hitsRemaining <= 0 || target.isBoss) ball.range = 0;
  },
  lightning(state, ball, target) {
    ball.range = 0;
    recordEnemyDamage(state, target, ball.damage, 'lightning', ball.vx / ball.speed * 75, ball.vy / ball.speed * 75);
    chainLightning(state, target, ball.damage, ball.jumps);
  },
  fire(state, ball, target) {
    ball.range = 0;
    recordEnemyDamage(state, target, ball.damage, 'fire', ball.vx / ball.speed * 75, ball.vy / ball.speed * 75);
  },
};

function updateProjectiles(state, dt) {
  for (const ball of state.projectiles) {
    const prevX = ball.x;
    const prevY = ball.y;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.range -= ball.speed * dt;
    if (hitsObstacle(state.world, ball.x, ball.y, prevX, prevY)) { ball.range = 0; continue; }
    const target = state.monsters.find(monster =>
      (!ball.hitEnemies || !ball.hitEnemies.has(monster)) && canHitEnemy(monster, ball.x, ball.y),
    );
    if (target) ON_HIT[ball.element](state, ball, target);
  }
}

function updateLightningArcs(state, dt) {
  for (const arc of state.lightningArcs) arc.life -= dt;
  state.lightningArcs = state.lightningArcs.filter(arc => arc.life > 0);
}

function updateEnemyFireballs(state, dt) {
  for (const ball of state.enemyFireballs) {
    const prevX = ball.x;
    const prevY = ball.y;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.life -= dt;
    if (hitsObstacle(state.world, ball.x, ball.y, prevX, prevY)) { ball.life = 0; continue; }
    if (Math.hypot(ball.x - state.player.x, ball.y - state.player.y) < 11) {
      ball.life = 0;
      hurtPlayer(state);
    }
  }
  state.enemyFireballs = state.enemyFireballs.filter(ball =>
    ball.life > 0 && isInBounds(ball),
  );
}

function collectHeartContainer(state) {
  if (state.monsters.length || state.defeated || state.stage === BOSS_STAGE) return;

  if (!state.heartContainer) {
    state.projectiles = [];
    state.heartContainer = { x: WORLD_WIDTH / 2, y: WORLD_HEIGHT / 2 };
  }

  const dx = state.player.x - state.heartContainer.x;
  const dy = state.player.y - state.heartContainer.y;
  if (Math.hypot(dx, dy) > HEART_PICKUP_RANGE) return;

  state.player.maxHealth = (state.player.maxHealth ?? HEALTH_MAX) + 1;
  state.player.health = state.player.maxHealth;
  state.heartContainer = null;
  advanceLevel(state);
}

export function updateCombat(state, dt, heldDirections) {
  if (getScreen(state) !== 'game') return;

  state.runTime += dt;
  movePlayer(state, dt, heldDirections);
  state.player.hurtTimer = Math.max(0, state.player.hurtTimer - dt);
  state.player.castTimer = Math.max(0, (state.player.castTimer ?? 0) - dt);
  state.spellCooldown = Math.max(0, state.spellCooldown - dt);
  for (const a of state.world.ambient) {
    a.x = (a.x + a.vx * dt + WORLD_WIDTH) % WORLD_WIDTH;
    a.y = (a.y + a.vy * dt + WORLD_HEIGHT) % WORLD_HEIGHT;
  }
  for (const p of state.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 0.92; p.vy *= 0.92; p.life -= dt; }
  state.particles = state.particles.filter(p => p.life > 0);
  for (const d of state.damageNumbers) { d.y -= 18 * dt; d.life -= dt; }
  state.damageNumbers = state.damageNumbers.filter(d => d.life > 0);
  updateLightningArcs(state, dt);
  if (state.monsters.length > 0) {
    updateEnemies(state, dt);
    updateBosses(state, dt);
    updateProjectiles(state, dt);
    state.monsters = state.monsters.filter(monster => monster.hp > 0);
    state.projectiles = state.projectiles.filter(ball =>
      ball.range > 0 && isInBounds(ball),
    );
    if (state.stage === BOSS_STAGE && !state.monsters.some(monster => monster.isBoss)) {
      state.monsters = [];
      state.projectiles = [];
      state.lightningArcs = [];
      state.enemyFireballs = [];
      for (let level = 1; level <= BOSS_STAGE; level++) {
        state.discoveredMonsters.add(level);
      }
      saveDiscoveredMonsters(state.discoveredMonsters);
      state.levelComplete = true;
      state.newBest = recordRunHighscore(state, { cleared: true }).isNewBest;
      return;
    }
    updateEnemyFireballs(state, dt);
  }

  collectHeartContainer(state);
}
