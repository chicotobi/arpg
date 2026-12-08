import { VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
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

function drawHorizontalWall(ctx, worldY, cameraX, cameraY, ground) {
  const screenY = worldY - cameraY;
  ctx.fillStyle = ground.border;
  ctx.fillRect(-cameraX, screenY, WORLD_WIDTH, 10);

  // Two staggered courses of chunky stone blocks make the world edge read as a wall.
  ctx.strokeStyle = 'rgba(20, 35, 30, 0.65)';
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

  ctx.strokeStyle = 'rgba(20, 35, 30, 0.65)';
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

function drawMinimap(ctx, state, world, ground) {
  const frame = { x: VIEW_WIDTH - 82, y: VIEW_HEIGHT - 53, width: 76, height: 47 };
  const map = { x: frame.x + 4, y: frame.y + 4, width: 68, height: 38 };
  const scaleX = map.width / WORLD_WIDTH;
  const scaleY = map.height / WORLD_HEIGHT;
  const mapX = (worldX) => map.x + worldX * scaleX;
  const mapY = (worldY) => map.y + worldY * scaleY;

  ctx.fillStyle = 'rgba(20, 35, 30, 0.88)';
  ctx.fillRect(frame.x, frame.y, frame.width, frame.height);
  ctx.strokeStyle = '#fff4d6';
  ctx.lineWidth = 1;
  ctx.strokeRect(frame.x + 0.5, frame.y + 0.5, frame.width - 1, frame.height - 1);
  ctx.fillStyle = ground.base;
  ctx.fillRect(map.x, map.y, map.width, map.height);

  // Small scenery marks establish the full arena layout without obscuring actors.
  ctx.fillStyle = ground.grass;
  for (const [x, y] of world.grass) {
    ctx.fillRect(mapX(x), mapY(y), 0.7, 0.7);
  }
  ctx.fillStyle = '#28683b';
  for (const tree of world.trees) {
    ctx.fillRect(mapX(tree.x) - 0.6, mapY(tree.y) - 0.6, 1.5, 1.5);
  }
  ctx.fillStyle = '#a8a58d';
  for (const stone of world.stones) {
    ctx.fillRect(mapX(stone.x) - 0.4, mapY(stone.y) - 0.4, 1, 1);
  }

  ctx.fillStyle = '#f2c84b';
  for (const monster of state.monsters) {
    ctx.fillRect(mapX(monster.x) - 1, mapY(monster.y) - 1, 2, 2);
  }

  // The rectangle shows the portion of the arena currently visible in the main view.
  ctx.strokeStyle = '#fff4d6';
  ctx.lineWidth = 1;
  ctx.strokeRect(
    mapX(state.cameraX) + 0.5,
    mapY(state.cameraY) + 0.5,
    VIEW_WIDTH * scaleX - 1,
    VIEW_HEIGHT * scaleY - 1,
  );

  // Keep the wizard visible even when the map is scaled down to a few pixels.
  ctx.fillStyle = '#203b86';
  ctx.fillRect(mapX(state.player.x) - 1.5, mapY(state.player.y) - 1.5, 3, 3);
  ctx.fillStyle = '#ffe45c';
  ctx.fillRect(mapX(state.player.x) - 0.5, mapY(state.player.y) - 0.5, 1, 1);
}

export function drawWorld(ctx, state, world) {
  const ground = GROUND_PALETTES[Math.min(state.stage, 3)] ?? GROUND_PALETTES[3];
  ctx.fillStyle = ground.base;
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.fillStyle = ground.grass;
  for (const [x, y] of world.grass) {
    const screenX = x - state.cameraX;
    const screenY = y - state.cameraY;
    if (screenX >= 0 && screenX < VIEW_WIDTH && screenY >= 0 && screenY < VIEW_HEIGHT) ctx.fillRect(screenX, screenY, 1, 1);
  }
  for (const tree of world.trees) {
    const screenX = tree.x - state.cameraX;
    const screenY = tree.y - state.cameraY;
    if (screenX >= -16 && screenX < VIEW_WIDTH + 16 && screenY >= -16 && screenY < VIEW_HEIGHT + 16) {
      drawTree(ctx, { ...tree, x: screenX, y: screenY });
    }
  }
  for (const stone of world.stones) {
    const screenX = stone.x - state.cameraX;
    const screenY = stone.y - state.cameraY;
    if (screenX >= -10 && screenX < VIEW_WIDTH + 10 && screenY >= -10 && screenY < VIEW_HEIGHT + 10) {
      drawStone(ctx, { ...stone, x: screenX, y: screenY });
    }
  }

  drawBoundaryWall(ctx, state, ground);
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
  ctx.textAlign = 'right'; ctx.fillText('ENEMIES ' + state.monsters.length, VIEW_WIDTH - 10, 9);
  ctx.textAlign = 'left'; ctx.fillText('HP', 10, 22);
  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = i < state.player.health ? '#e95143' : '#593f3a';
    ctx.fillRect(27 + i * 10, 23, 7, 6);
  }

  const xpNeeded = xpNeededForLevel(state.player.level);
  ctx.fillStyle = '#593f3a'; ctx.fillRect(10, 33, VIEW_WIDTH - 20, 5);
  ctx.fillStyle = '#ffe45c'; ctx.fillRect(10, 33, (VIEW_WIDTH - 20) * state.player.xp / xpNeeded, 5);
  ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`XP ${state.player.xp}/${xpNeeded}  LV ${state.player.level}  ATK ${attackDamage(state.player.level)}`, VIEW_WIDTH - 10, 42);

  drawMinimap(ctx, state, world, ground);

  if (state.stageStartTimer > 0 && !state.defeated && !state.levelComplete) {
    ctx.fillStyle = 'rgba(20,35,30,.5)'; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.fillStyle = '#ffe45c'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
    ctx.fillText('READY', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 7);
    ctx.textAlign = 'left';
  }

  if (state.defeated || state.levelComplete) {
    ctx.fillStyle = 'rgba(20,35,30,.72)'; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.fillStyle = '#ffe45c'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center';
    ctx.fillText(state.defeated ? 'GAME OVER' : 'STAGE CLEAR', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 30);
    ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 9px monospace';
    ctx.fillText(`STAGE ${state.stage}  •  SLIMES ${state.score}`, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 8);
    ctx.textAlign = 'left';
  }
}
