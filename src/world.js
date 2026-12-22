import { VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { drawPixelText } from './pixelfont.js';
import { drawFireball, drawHeartContainer, drawIceShard, drawLightningArc, drawLightningBolt, drawMonster, drawParticle, drawStone, drawTree, drawWizard } from './renderers.js';
const PROJECTILE_DRAWERS = { fire: drawFireball, ice: drawIceShard, lightning: drawLightningBolt };

const GROUND_PALETTES = {
  1: { base: '#56bd58', grass: '#3e9e49', border: '#4a9f4d' },
  2: { base: '#4a86c5', grass: '#366da6', border: '#3f78b3' },
  3: { base: '#bd5656', grass: '#9e3e3e', border: '#9f4a4a' },
};

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

// Entities move in fractional world units; draw them on whole screen pixels.
const toScreen = (entity, state) => ({
  ...entity,
  x: Math.round(entity.x - state.cameraX),
  y: Math.round(entity.y - state.cameraY),
});

export function groundPalette(stage) {
  return GROUND_PALETTES[Math.min(stage, 3)] ?? GROUND_PALETTES[3];
}

export function clampToArena(entity) {
  entity.x = clamp(entity.x, 10, WORLD_WIDTH - 10);
  entity.y = clamp(entity.y, 14, WORLD_HEIGHT - 12);
}

export function centerCamera(state) {
  // Whole-pixel camera: a fractional offset makes canvas anti-alias every world pixel.
  state.cameraX = Math.round(clamp(state.player.x - VIEW_WIDTH / 2, 0, WORLD_WIDTH - VIEW_WIDTH));
  state.cameraY = Math.round(clamp(state.player.y - VIEW_HEIGHT / 2, 0, WORLD_HEIGHT - VIEW_HEIGHT));
}

export function createWorld() {
  return {
    grass: Array.from({ length: 950 }, () => [Math.random() * WORLD_WIDTH, Math.random() * WORLD_HEIGHT]),
    trees: Array.from({ length: 34 }, () => ({
      x: 28 + Math.random() * (WORLD_WIDTH - 56),
      y: 18 + Math.random() * (WORLD_HEIGHT - 36),
      size: 0.8 + Math.random() * 0.45,
    })),
    stones: Array.from({ length: 52 }, () => ({
      x: 10 + Math.random() * (WORLD_WIDTH - 20),
      y: 14 + Math.random() * (WORLD_HEIGHT - 28),
      size: 0.7 + Math.random() * 0.6,
    })),
  };
}

function drawHorizontalWall(ctx, worldY, cameraX, cameraY, ground) {
  const screenY = worldY - cameraY;
  ctx.fillStyle = ground.border;
  ctx.fillRect(-cameraX, screenY, WORLD_WIDTH, 10);

  // Two staggered courses of chunky stone blocks make the world edge read as a wall.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = 1;
  for (let course = 0; course < 2; course++) {
    const offset = course * 6;
    for (let x = -offset; x < WORLD_WIDTH; x += 12) {
      ctx.strokeRect(x - cameraX + 0.5, screenY + course * 5 + 0.5, 12, 5);
    }
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(-cameraX, screenY, WORLD_WIDTH, 1);
}

function drawVerticalWall(ctx, worldX, cameraX, cameraY, ground) {
  const screenX = worldX - cameraX;
  ctx.fillStyle = ground.border;
  ctx.fillRect(screenX, -cameraY, 10, WORLD_HEIGHT);

  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = 1;
  for (let course = 0; course < 2; course++) {
    const offset = course * 6;
    for (let y = -offset; y < WORLD_HEIGHT; y += 12) {
      ctx.strokeRect(screenX + course * 5 + 0.5, y - cameraY + 0.5, 5, 12);
    }
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.fillRect(screenX, -cameraY, 1, WORLD_HEIGHT);
}

function drawBoundaryWall(ctx, state, ground) {
  const { cameraX, cameraY } = state;
  drawHorizontalWall(ctx, 0, cameraX, cameraY, ground);
  drawHorizontalWall(ctx, WORLD_HEIGHT - 10, cameraX, cameraY, ground);
  drawVerticalWall(ctx, 0, cameraX, cameraY, ground);
  drawVerticalWall(ctx, WORLD_WIDTH - 10, cameraX, cameraY, ground);
}

export function drawWorld(ctx, state, world) {
  const ground = groundPalette(state.stage);
  ctx.fillStyle = ground.base;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const shakeX = state.shakeTimer > 0 ? Math.round((Math.random() * 2 - 1) * state.shakeIntensity) : 0;
  const shakeY = state.shakeTimer > 0 ? Math.round((Math.random() * 2 - 1) * state.shakeIntensity) : 0;
  ctx.save();
  ctx.translate(shakeX, shakeY);
  ctx.fillStyle = ground.grass;
  for (const [x, y] of world.grass) {
    const screenX = x - state.cameraX;
    const screenY = y - state.cameraY;
    if (screenX >= 0 && screenX < VIEW_WIDTH && screenY >= 0 && screenY < VIEW_HEIGHT) ctx.fillRect(Math.floor(screenX), Math.floor(screenY), 1, 1);
  }
  for (const tree of world.trees) {
    const screenX = tree.x - state.cameraX;
    const screenY = tree.y - state.cameraY;
    if (screenX >= -16 && screenX < VIEW_WIDTH + 16 && screenY >= -16 && screenY < VIEW_HEIGHT + 16) {
      drawTree(ctx, toScreen(tree, state));
    }
  }
  for (const stone of world.stones) {
    const screenX = stone.x - state.cameraX;
    const screenY = stone.y - state.cameraY;
    if (screenX >= -10 && screenX < VIEW_WIDTH + 10 && screenY >= -10 && screenY < VIEW_HEIGHT + 10) {
      drawStone(ctx, toScreen(stone, state));
    }
  }

  drawBoundaryWall(ctx, state, ground);
  if (state.heartContainer) {
    drawHeartContainer(ctx, toScreen(state.heartContainer, state));
  }
  for (const monster of state.monsters) {
    drawMonster(ctx, toScreen(monster, state));
  }
  const { player } = state;
  // Blink while invulnerable after taking a hit.
  if (player.hurtTimer <= 0 || Math.floor(player.hurtTimer * 12) % 2 === 0) {
    drawWizard(ctx, toScreen(player, state));
  }
  for (const ball of state.projectiles) {
    PROJECTILE_DRAWERS[ball.element](ctx, toScreen(ball, state));
  }
  for (const ball of state.enemyFireballs) {
    drawFireball(ctx, toScreen(ball, state));
  }
  for (const arc of state.lightningArcs) {
    drawLightningArc(ctx, {
      ...arc,
      fromX: Math.round(arc.fromX - state.cameraX),
      fromY: Math.round(arc.fromY - state.cameraY),
      toX: Math.round(arc.toX - state.cameraX),
      toY: Math.round(arc.toY - state.cameraY),
    });
  }
  for (const particle of state.particles) {
    drawParticle(ctx, toScreen(particle, state));
  }
  for (const dmg of state.damageNumbers) {
    drawPixelText(ctx, dmg.text, Math.round(dmg.x - state.cameraX), Math.round(dmg.y - state.cameraY), {
      color: dmg.color, align: 'center', shadow: '#000000',
    });
  }
  ctx.restore();
}
