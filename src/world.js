import { H, W, WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { drawMonster, drawStone, drawTree, drawWizard } from './renderers.js';
import { attackDamage, xpNeededForLevel } from './progression.js';

const GROUND_PALETTES = {
  1: { base: '#56bd58', grass: '#3e9e49', border: '#4a9f4d' },
  2: { base: '#4a86c5', grass: '#366da6', border: '#3f78b3' },
  3: { base: '#bd5656', grass: '#9e3e3e', border: '#9f4a4a' },
};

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

export function drawWorld(ctx, state, world) {
  const ground = GROUND_PALETTES[Math.min(state.stage, 3)] ?? GROUND_PALETTES[3];
  ctx.fillStyle = ground.base;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = ground.grass;
  for (const [x, y] of world.grass) {
    const screenX = x - state.cameraX;
    const screenY = y - state.cameraY;
    if (screenX >= 0 && screenX < W && screenY >= 0 && screenY < H) ctx.fillRect(screenX, screenY, 1, 1);
  }
  for (const tree of world.trees) {
    const screenX = tree.x - state.cameraX;
    const screenY = tree.y - state.cameraY;
    if (screenX >= -16 && screenX < W + 16 && screenY >= -16 && screenY < H + 16) {
      drawTree(ctx, { ...tree, x: screenX, y: screenY });
    }
  }
  for (const stone of world.stones) {
    const screenX = stone.x - state.cameraX;
    const screenY = stone.y - state.cameraY;
    if (screenX >= -10 && screenX < W + 10 && screenY >= -10 && screenY < H + 10) {
      drawStone(ctx, { ...stone, x: screenX, y: screenY });
    }
  }

  ctx.fillStyle = ground.border;
  ctx.strokeStyle = ground.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(-state.cameraX, -state.cameraY, WORLD_WIDTH, WORLD_HEIGHT);
  for (const monster of state.monsters) {
    drawMonster(ctx, { ...monster, x: monster.x - state.cameraX, y: monster.y - state.cameraY });
  }
  if (state.player.hurtTimer <= 0 || Math.floor(state.player.hurtTimer * 12) % 2 === 0) {
    drawWizard(ctx, state.player.x - state.cameraX, state.player.y - state.cameraY);
  }
  for (const ball of state.fireballs) {
    const screenX = ball.x - state.cameraX;
    const screenY = ball.y - state.cameraY;
    ctx.fillStyle = '#ff832e'; ctx.fillRect(screenX - 4, screenY - 4, 8, 8);
    ctx.fillStyle = '#ffe45c'; ctx.fillRect(screenX - 2, screenY - 2, 4, 4);
  }

  ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 9px monospace'; ctx.textBaseline = 'top';
  ctx.textAlign = 'left'; ctx.fillText('STAGE ' + state.stage, 10, 9);
  ctx.textAlign = 'right'; ctx.fillText('ENEMIES ' + state.monsters.length, W - 10, 9);
  ctx.textAlign = 'left'; ctx.fillText('HP', 10, 22);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < state.player.health ? '#e95143' : '#593f3a';
    ctx.fillRect(27 + i * 10, 23, 7, 6);
  }

  const xpNeeded = xpNeededForLevel(state.player.level);
  ctx.fillStyle = '#593f3a'; ctx.fillRect(10, 33, W - 20, 5);
  ctx.fillStyle = '#ffe45c'; ctx.fillRect(10, 33, (W - 20) * state.player.xp / xpNeeded, 5);
  ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`XP ${state.player.xp}/${xpNeeded}  LV ${state.player.level}  ATK ${attackDamage(state.player.level)}`, W - 10, 42);

  if (state.stageStartTimer > 0 && !state.defeated && !state.levelComplete) {
    ctx.fillStyle = 'rgba(20,35,30,.5)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffe45c'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
    ctx.fillText('READY', W / 2, H / 2 - 7);
    ctx.textAlign = 'left';
  }

  if (state.defeated || state.levelComplete) {
    ctx.fillStyle = 'rgba(20,35,30,.72)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffe45c'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center';
    ctx.fillText(state.defeated ? 'GAME OVER' : 'STAGE CLEAR', W / 2, H / 2 - 30);
    ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 9px monospace';
    ctx.fillText(`STAGE ${state.stage}  •  SLIMES ${state.score}`, W / 2, H / 2 - 8);
    ctx.textAlign = 'left';
  }
}
