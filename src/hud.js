import { HEALTH_MAX, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { attackDamage, xpNeededForLevel } from './progression.js';
import { groundPalette } from './world.js';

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

function drawStatus(ctx, state) {
  ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 9px monospace'; ctx.textBaseline = 'top';
  ctx.textAlign = 'left'; ctx.fillText('STAGE ' + state.stage, 10, 9);
  ctx.textAlign = 'right'; ctx.fillText('ENEMIES ' + state.monsters.length, VIEW_WIDTH - 10, 9);
  ctx.textAlign = 'left'; ctx.fillText('HP', 10, 22);
  const maxHealth = state.player.maxHealth ?? HEALTH_MAX;
  for (let i = 0; i < maxHealth; i++) {
    ctx.fillStyle = i < state.player.health ? '#e95143' : '#593f3a';
    ctx.fillRect(27 + i * 8, 23, 6, 6);
  }

  const xpNeeded = xpNeededForLevel(state.player.level);
  ctx.fillStyle = '#593f3a'; ctx.fillRect(10, 33, VIEW_WIDTH - 20, 5);
  ctx.fillStyle = '#ffe45c'; ctx.fillRect(10, 33, (VIEW_WIDTH - 20) * state.player.xp / xpNeeded, 5);
  ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`XP ${state.player.xp}/${xpNeeded}  LV ${state.player.level}  ATK ${attackDamage(state.player.level)}`, VIEW_WIDTH - 10, 42);
}

function drawOverlay(ctx, state) {
  if (state.stageStartTimer > 0 && !state.defeated && !state.levelComplete) {
    ctx.fillStyle = 'rgba(20,35,30,.5)'; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.fillStyle = '#ffe45c'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
    ctx.fillText('READY', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 7);
    ctx.textAlign = 'left';
  }

  if (state.heartContainer && !state.defeated) {
    ctx.fillStyle = 'rgba(20,35,30,.65)'; ctx.fillRect(VIEW_WIDTH / 2 - 94, VIEW_HEIGHT - 20, 188, 14);
    ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center';
    ctx.fillText('MOVE TO THE HEART CONTAINER', VIEW_WIDTH / 2, VIEW_HEIGHT - 17);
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

export function drawHud(ctx, state, world) {
  drawStatus(ctx, state);
  drawMinimap(ctx, state, world, groundPalette(state.stage));
  drawOverlay(ctx, state);
}
