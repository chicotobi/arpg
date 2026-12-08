import {
  FIREBALL_SPEED,
  VIEW_HEIGHT,
  PLAYER_SPEED,
  VIEW_WIDTH,
  WORLD_HEIGHT,
  WORLD_WIDTH,
} from './constants.js';
import { attackDamage, gainXp } from './progression.js';

const FIREBALL_WEDGE_ANGLE = Math.PI / 3;

export function castFireball(state, targetX, targetY) {
  if (state.defeated || state.levelComplete) return;
  const dx = targetX - state.player.x;
  const dy = targetY - state.player.y;
  const aimAngle = Math.atan2(dy, dx);
  const fireballCount = 1 + (state.player.level - 1) * 2;
  const damage = attackDamage(state.player.level);

  for (let i = 0; i < fireballCount; i++) {
    const spread = fireballCount === 1
      ? 0
      : -FIREBALL_WEDGE_ANGLE / 2 + FIREBALL_WEDGE_ANGLE * i / (fireballCount - 1);
    const angle = aimAngle + spread;
    state.fireballs.push({
      x: state.player.x,
      y: state.player.y,
      vx: Math.cos(angle) * FIREBALL_SPEED,
      vy: Math.sin(angle) * FIREBALL_SPEED,
      damage,
      life: 1.4,
    });
  }
}

export function updateCombat(state, dt, heldDirections) {
  if (state.defeated || state.levelComplete) return;

  const dx = (heldDirections.has('right') ? 1 : 0) - (heldDirections.has('left') ? 1 : 0);
  const dy = (heldDirections.has('down') ? 1 : 0) - (heldDirections.has('up') ? 1 : 0);
  const length = Math.hypot(dx, dy) || 1;
  state.player.x = Math.max(10, Math.min(WORLD_WIDTH - 10, state.player.x + dx / length * PLAYER_SPEED * dt));
  state.player.y = Math.max(14, Math.min(WORLD_HEIGHT - 12, state.player.y + dy / length * PLAYER_SPEED * dt));
  state.cameraX = Math.max(0, Math.min(WORLD_WIDTH - VIEW_WIDTH, state.player.x - VIEW_WIDTH / 2));
  state.cameraY = Math.max(0, Math.min(WORLD_HEIGHT - VIEW_HEIGHT, state.player.y - VIEW_HEIGHT / 2));
  state.player.hurtTimer = Math.max(0, state.player.hurtTimer - dt);
  state.stageStartTimer = Math.max(0, state.stageStartTimer - dt);

  for (const monster of state.monsters) {
    const mx = state.player.x - monster.x;
    const my = state.player.y - monster.y;
    const distance = Math.hypot(mx, my) || 1;
    if (!monster.aggro && distance <= monster.aggroRange) monster.aggro = true;
    if (state.stageStartTimer <= 0 && monster.aggro) {
      monster.x = Math.max(10, Math.min(WORLD_WIDTH - 10, monster.x + mx / distance * monster.speed * dt));
      monster.y = Math.max(14, Math.min(WORLD_HEIGHT - 12, monster.y + my / distance * monster.speed * dt));
    }
    monster.hitTimer = Math.max(0, monster.hitTimer - dt);
    if (state.stageStartTimer <= 0 && monster.aggro && distance < 15 && state.player.hurtTimer <= 0) {
      state.player.health -= 1;
      state.player.hurtTimer = 0.85;
      if (state.player.health <= 0) state.defeated = true;
    }
  }

  for (const ball of state.fireballs) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.life -= dt;
    for (const monster of state.monsters) {
      if (monster.hitTimer <= 0 && Math.hypot(ball.x - monster.x, ball.y - monster.y) < 12) {
        monster.hp -= ball.damage;
        monster.hitTimer = 0.12;
        ball.life = 0;
        if (monster.hp <= 0) {
          state.score++;
          gainXp(state, 1 + (monster.level - 1) * 2);
        }
        break;
      }
    }
  }

  state.monsters = state.monsters.filter(monster => monster.hp > 0);
  state.fireballs = state.fireballs.filter(ball =>
    ball.life > 0 && ball.x > -8 && ball.x < WORLD_WIDTH + 8 && ball.y > -8 && ball.y < WORLD_HEIGHT + 8,
  );

  if (!state.defeated && state.monsters.length === 0) state.levelComplete = true;
}
