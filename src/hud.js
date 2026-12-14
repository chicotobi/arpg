import { APP_VERSION, BOSS_STAGE, HEALTH_MAX, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { MAX_PLAYER_LEVEL, xpNeededForLevel } from './progression.js';
import { MAX_UPGRADE_RANK, UPGRADES, choiceRect, fireballDamage } from './upgrades.js';
import { drawMonster } from './renderers.js';
import { groundPalette } from './world.js';
import { drawCanvasButton, drawDirectionControls, getCanvasButtons } from './ui.js';

const MONSTER_LIBRARY_NAMES = ['MONSTER I', 'MONSTER II', 'MONSTER III', 'MONSTER IV', 'MONSTER V', 'MONSTER VI', 'MONSTER VII', 'BOSS'];
const LOGO = new Image();
LOGO.src = './logo.png';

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

// 7x6 pixel-art heart; each row is a bitmask of filled columns.
const HEART_PIXELS = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];

function drawHeart(ctx, x, y, color) {
  ctx.fillStyle = color;
  HEART_PIXELS.forEach((row, py) => {
    for (let px = 0; px < row.length; px++) {
      if (row[px] === '1') ctx.fillRect(x + px, y + py, 1, 1);
    }
  });
}

function drawStatus(ctx, state) {
  ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 9px monospace'; ctx.textBaseline = 'top';
  const stageLabel = state.stage === BOSS_STAGE ? 'STG 8 - BOSS' : `STAGE ${state.stage}/${BOSS_STAGE - 1}`;
  ctx.textAlign = 'left'; ctx.fillText(stageLabel, 10, 9);
  const heartsX = 10 + ctx.measureText(stageLabel).width + 8;
  const maxHealth = state.player.maxHealth ?? HEALTH_MAX;
  for (let i = 0; i < maxHealth; i++) {
    drawHeart(ctx, heartsX + i * 8, 11, i < state.player.health ? '#e95143' : '#593f3a');
  }
  const xpNeeded = xpNeededForLevel(state.player.level);
  const levelTxt = `LV ${state.player.level}/${MAX_PLAYER_LEVEL}`;
  ctx.textAlign = 'right'; ctx.fillText(levelTxt, VIEW_WIDTH - 10, 9);
  const levelLeft = VIEW_WIDTH - 10 - ctx.measureText(levelTxt).width - 6;
  const xpBarWidth = 60;
  const xpBarX = levelLeft - xpBarWidth;
  const xpRatio = state.player.level >= MAX_PLAYER_LEVEL ? 1 : xpNeeded === Infinity ? 1 : Math.min(1, state.player.xp / xpNeeded);
  ctx.fillStyle = '#593f3a';
  ctx.fillRect(xpBarX, 11, xpBarWidth, 5);
  ctx.fillStyle = '#ffe45c';
  ctx.fillRect(xpBarX, 11, xpBarWidth * xpRatio, 5);

  const boss = state.stage === BOSS_STAGE && state.monsters.find(monster => monster.isBoss);
  if (boss) {
    const bar = { x: 40, y: 23, width: 240, height: 8 };
    ctx.fillStyle = '#183b2c';
    ctx.fillRect(bar.x, bar.y, bar.width, bar.height);
    ctx.strokeStyle = '#fff4d6';
    ctx.lineWidth = 1;
    ctx.strokeRect(bar.x + 0.5, bar.y + 0.5, bar.width - 1, bar.height - 1);
    ctx.fillStyle = '#e95143';
    ctx.fillRect(bar.x + 2, bar.y + 2, (bar.width - 4) * Math.max(0, boss.hp / boss.maxHp), bar.height - 4);
  }
}

function drawOverlay(ctx, state) {
  if (state.libraryOpen) {
    ctx.fillStyle = '#14231e'; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.textBaseline = 'top';
    ctx.fillStyle = '#ffe45c'; ctx.font = 'bold 12px monospace'; ctx.textAlign = 'center';
    ctx.fillText('MONSTER LIBRARY', VIEW_WIDTH / 2, 9);
    ctx.fillStyle = '#fff4d6'; ctx.font = '6px monospace';
    ctx.fillText('DEFEAT EACH MONSTER TO DISCOVER IT', VIEW_WIDTH / 2, 25);

    MONSTER_LIBRARY_NAMES.forEach((name, index) => {
      const level = index + 1;
      const x = 40 + (index % 4) * 80;
      const y = index < 4 ? 61 : 122;
      const discovered = state.discoveredMonsters.has(level);
      drawMonster(ctx, { x, y, level, isBoss: level === BOSS_STAGE, silhouette: !discovered });
      ctx.fillStyle = discovered ? '#fff4d6' : '#8b9690';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(discovered ? name : '???', x, y + 15);
    });
    ctx.textAlign = 'left';
    return;
  }

  if (state.ready || state.paused) {
    ctx.fillStyle = '#14231e'; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    if (LOGO.complete && LOGO.naturalWidth > 0) {
      ctx.drawImage(LOGO, 100, 2, 120, 90);
    } else {
      ctx.fillStyle = '#ffe45c'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
      ctx.fillText(state.ready ? 'READY' : 'PAUSED', VIEW_WIDTH / 2, 39);
    }
    ctx.textBaseline = 'top'; ctx.textAlign = 'center';
    ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 7px monospace';
    const stageName = state.stage === BOSS_STAGE ? 'STAGE 8 - BOSS' : `STAGE ${state.stage}/${BOSS_STAGE - 1}`;
    ctx.fillText(state.ready ? stageName : `DEATHS ${state.deaths}  •  MONSTERS ${state.score}`, VIEW_WIDTH / 2, 157);
    ctx.fillStyle = '#8b9690'; ctx.font = '7px monospace';
    ctx.fillText(`v${APP_VERSION}`, VIEW_WIDTH / 2, VIEW_HEIGHT - 9);
    ctx.textAlign = 'left';
  }

  const showingUpgrade = state.upgradeOpen || (state.pendingUpgrades > 0 && !state.paused && !state.defeated);
  if (state.heartContainer && !state.defeated && !state.ready && !state.paused && !showingUpgrade) {
    ctx.fillStyle = 'rgba(20,35,30,.65)'; ctx.fillRect(VIEW_WIDTH / 2 - 75, VIEW_HEIGHT - 50, 150, 14);
    ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 8px monospace'; ctx.textAlign = 'center';
    ctx.fillText('MOVE TO THE HEART CONTAINER', VIEW_WIDTH / 2, VIEW_HEIGHT - 47);
    ctx.textAlign = 'left';
  }

  if (state.defeated || state.levelComplete) {
    ctx.fillStyle = '#14231e'; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.fillStyle = '#ffe45c'; ctx.font = 'bold 18px monospace'; ctx.textAlign = 'center';
    const finalVictory = state.levelComplete && state.stage === BOSS_STAGE;
    ctx.fillText(state.defeated ? 'GAME OVER' : finalVictory ? 'CONGRATULATIONS!' : 'STAGE CLEAR', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 30);
    ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 9px monospace';
    if (state.defeated || finalVictory) {
      ctx.fillText(`DEATHS ${state.deaths}  •  MONSTERS ${state.score}`, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 8);
    } else {
      ctx.fillText(`STAGE ${state.stage}`, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 8);
    }
    ctx.textAlign = 'left';
  }
}

function drawUpgradeChoice(ctx, state) {
  ctx.fillStyle = '#14231e'; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textBaseline = 'top'; ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe45c'; ctx.font = 'bold 14px monospace';
  const readOnly = state.pendingUpgrades === 0;
  ctx.fillText(readOnly ? 'UPGRADES' : 'LEVEL UP!', VIEW_WIDTH / 2, 22);
  ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 8px monospace';
  const extra = state.pendingUpgrades > 1 ? `  (${state.pendingUpgrades} LEFT)` : '';
  ctx.fillText((readOnly ? 'FIREBALL UPGRADE STATUS' : 'UPGRADE YOUR FIREBALL') + extra, VIEW_WIDTH / 2, 40);

  const { upgrades } = state.player;
  UPGRADES.forEach((upgrade, index) => {
    const r = choiceRect(index);
    const rank = upgrades[upgrade.key];
    const maxed = rank >= MAX_UPGRADE_RANK;
    ctx.fillStyle = maxed || readOnly ? '#593f3a' : '#203b86';
    ctx.fillRect(r.x, r.y, r.width, r.height);
    ctx.strokeStyle = maxed || readOnly ? '#8d7a70' : '#ffe45c'; ctx.lineWidth = 1;
    ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.width - 1, r.height - 1);

    ctx.textAlign = 'left'; ctx.font = 'bold 8px monospace';
    ctx.fillStyle = maxed || readOnly ? '#c1a99d' : '#fff4d6';
    ctx.fillText(`${index + 1} ${upgrade.label}`, r.x + 6, r.y + 4);
    ctx.font = '7px monospace';
    const detail = maxed ? `${upgrade.describe(rank)}  MAX` :
      readOnly ? `${upgrade.describe(rank)}  CURRENT` :
        `${upgrade.describe(rank)} > ${upgrade.describe(rank + 1)}`;
    ctx.fillText(detail, r.x + 6, r.y + 13);

    // Rank pips: filled for each upgrade already taken.
    for (let i = 0; i < MAX_UPGRADE_RANK; i++) {
      ctx.fillStyle = i < rank ? '#ffe45c' : '#593f3a';
      ctx.fillRect(r.x + r.width - 34 + i * 10, r.y + 8, 7, 7);
    }
  });
  ctx.textAlign = 'left';
}

export function drawHud(ctx, state, world, heldDirections) {
  const buttons = getCanvasButtons(state);
  if (state.libraryOpen) {
    drawOverlay(ctx, state);
    buttons.forEach(button => drawCanvasButton(ctx, button));
    return;
  }
  drawStatus(ctx, state);
  drawMinimap(ctx, state, world, groundPalette(state.stage));
  drawOverlay(ctx, state);
  if (!state.defeated && (state.upgradeOpen || (state.pendingUpgrades > 0 && !state.paused))) drawUpgradeChoice(ctx, state);
  buttons.forEach(button => drawCanvasButton(ctx, button));
  if (!state.ready && !state.paused && !state.defeated && !state.levelComplete && state.pendingUpgrades === 0) {
    drawDirectionControls(ctx, heldDirections);
  }
}
