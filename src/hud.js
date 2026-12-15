import { APP_VERSION, BOSS_STAGE, HEALTH_MAX, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { MAX_PLAYER_LEVEL, xpNeededForLevel } from './progression.js';
import { MAX_UPGRADE_RANK, UPGRADES, choiceRect, fireballDamage } from './upgrades.js';
import { drawMonster } from './renderers.js';
import { groundPalette } from './world.js';
import { drawCanvasButton, drawDirectionControls, getCanvasButtons } from './ui.js';
import { drawPixelText } from './pixelfont.js';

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

  // Same bevel as the canvas buttons: drop shadow, light top/left edge, dark bottom/right edge.
  ctx.fillStyle = '#102b20';
  ctx.fillRect(frame.x + 2, frame.y + 2, frame.width, frame.height);
  ctx.fillStyle = 'rgba(20, 35, 30, 0.95)';
  ctx.fillRect(frame.x, frame.y, frame.width, frame.height);
  ctx.fillStyle = '#fff4d6';
  ctx.fillRect(frame.x, frame.y, frame.width, 1);
  ctx.fillRect(frame.x, frame.y, 1, frame.height);
  ctx.fillStyle = '#102b20';
  ctx.fillRect(frame.x + frame.width - 1, frame.y + 1, 1, frame.height - 1);
  ctx.fillRect(frame.x + 1, frame.y + frame.height - 1, frame.width - 1, 1);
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

  for (const monster of state.monsters) {
    const markerX = Math.round(mapX(monster.x));
    const markerY = Math.round(mapY(monster.y));
    if (monster.isBoss) {
      ctx.fillStyle = '#102b20';
      ctx.fillRect(markerX - 2, markerY - 2, 5, 5);
      ctx.fillStyle = '#e95143';
      ctx.fillRect(markerX - 1, markerY - 1, 3, 3);
    } else {
      ctx.fillStyle = '#f2c84b';
      ctx.fillRect(markerX - 1, markerY - 1, 2, 2);
    }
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
  const playerX = Math.round(mapX(state.player.x));
  const playerY = Math.round(mapY(state.player.y));
  ctx.fillStyle = '#102b20';
  ctx.fillRect(playerX - 2, playerY - 2, 5, 5);
  ctx.fillStyle = '#4f7cf0';
  ctx.fillRect(playerX - 1, playerY - 1, 3, 3);
  ctx.fillStyle = '#ffe45c';
  ctx.fillRect(playerX, playerY, 1, 1);
}

// 7x6 pixel-art heart; each row is a bitmask of filled columns.
const HEART_PIXELS = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
const HUD_DARK = '#102b20';
const HUD_LIGHT = '#fff4d6';
const PANEL_HEIGHT = 14;

function drawHeartShape(ctx, x, y) {
  HEART_PIXELS.forEach((row, py) => {
    for (let px = 0; px < row.length; px++) {
      if (row[px] === '1') ctx.fillRect(x + px, y + py, 1, 1);
    }
  });
}

// Draws a 9x8 heart: dark 1px outline around the 7x6 shape, so it reads on any background.
function drawHeart(ctx, x, y, filled) {
  ctx.fillStyle = HUD_DARK;
  for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) drawHeartShape(ctx, x + dx, y + dy);
  ctx.fillStyle = filled ? '#e95143' : '#593f3a';
  drawHeartShape(ctx, x + 1, y + 1);
  if (filled) {
    ctx.fillStyle = '#ffb3a8';
    ctx.fillRect(x + 2, y + 2, 1, 1);
  }
}

// Bar with a 1px dark frame, a dark track and a fill with a lighter top row.
function drawPixelBar(ctx, x, y, width, height, ratio, fill, highlight) {
  ctx.fillStyle = HUD_DARK;
  ctx.fillRect(x - 1, y - 1, width + 2, height + 2);
  ctx.fillStyle = '#593f3a';
  ctx.fillRect(x, y, width, height);
  const filled = Math.round(width * Math.max(0, Math.min(1, ratio)));
  if (filled > 0) {
    ctx.fillStyle = fill;
    ctx.fillRect(x, y, filled, height);
    ctx.fillStyle = highlight;
    ctx.fillRect(x, y, filled, 1);
  }
}

function drawStatus(ctx, state) {
  // Opaque top strip separates the status from the world; bevel lines match the canvas buttons.
  ctx.fillStyle = 'rgba(20, 35, 30, 0.9)';
  ctx.fillRect(0, 0, VIEW_WIDTH, PANEL_HEIGHT);
  ctx.fillStyle = HUD_LIGHT;
  ctx.fillRect(0, PANEL_HEIGHT, VIEW_WIDTH, 1);
  ctx.fillStyle = HUD_DARK;
  ctx.fillRect(0, PANEL_HEIGHT + 1, VIEW_WIDTH, 1);

  const maxHealth = state.player.maxHealth ?? HEALTH_MAX;
  for (let i = 0; i < maxHealth; i++) {
    drawHeart(ctx, 4 + i * 9, 3, i < state.player.health);
  }

  const isBossStage = state.stage === BOSS_STAGE;
  drawPixelText(ctx, isBossStage ? 'BOSS' : `STAGE ${state.stage}/${BOSS_STAGE - 1}`, VIEW_WIDTH / 2, 5, {
    color: isBossStage ? '#e95143' : HUD_LIGHT, align: 'center', shadow: HUD_DARK,
  });

  // Right side, leaving room for the pause icon (x=302) and its skillpoint badge.
  const levelRight = 280;
  const levelWidth = drawPixelText(ctx, `LV ${state.player.level}`, levelRight, 5, { color: HUD_LIGHT, align: 'right', shadow: HUD_DARK });
  const xpNeeded = xpNeededForLevel(state.player.level);
  const xpRatio = state.player.level >= MAX_PLAYER_LEVEL || xpNeeded === Infinity ? 1 : state.player.xp / xpNeeded;
  const xpBarWidth = 48;
  drawPixelBar(ctx, levelRight - levelWidth - 6 - xpBarWidth, 5, xpBarWidth, 4, xpRatio, '#ffe45c', HUD_LIGHT);

  const boss = isBossStage && state.monsters.find(monster => monster.isBoss);
  if (boss) {
    const bar = { x: 64, y: 22, width: 220, height: 4 };
    // Dark plaque so the label and bar stay readable on the red boss-stage ground.
    const plaque = { x: bar.x - 26, y: bar.y - 4, width: bar.width + 30, height: bar.height + 8 };
    ctx.fillStyle = 'rgba(20, 35, 30, 0.9)';
    ctx.fillRect(plaque.x, plaque.y, plaque.width, plaque.height);
    ctx.fillStyle = HUD_DARK;
    ctx.fillRect(plaque.x, plaque.y + plaque.height, plaque.width, 1);
    drawPixelText(ctx, 'BOSS', bar.x - 5, bar.y - 1, { color: '#e95143', align: 'right', shadow: HUD_DARK });
    drawPixelBar(ctx, bar.x, bar.y, bar.width, bar.height, boss.hp / boss.maxHp, '#e95143', '#ffb3a8');
  }
}

function drawOverlay(ctx, state) {
  // Canvas text state leaks between frames (buttons draw with 'middle'); overlays below assume 'top'.
  ctx.textBaseline = 'top';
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
      ctx.drawImage(LOGO, 8, 12, 144, 108);
    } else {
      ctx.fillStyle = '#ffe45c'; ctx.font = 'bold 16px monospace'; ctx.textAlign = 'center';
      ctx.fillText(state.ready ? 'READY' : 'PAUSED', 80, 66);
    }
    ctx.textBaseline = 'top'; ctx.textAlign = 'center';
    ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 7px monospace';
    const stageName = state.stage === BOSS_STAGE ? 'STAGE 8 - BOSS' : `STAGE ${state.stage}/${BOSS_STAGE - 1}`;
    ctx.fillText(state.ready ? stageName : `DEATHS ${state.deaths}  •  MONSTERS ${state.score}`, 80, 140);
    ctx.fillStyle = '#8b9690'; ctx.font = '7px monospace';
    ctx.fillText(`v${APP_VERSION}`, 80, VIEW_HEIGHT - 9);
    ctx.textAlign = 'left';
  }

  const showingUpgrade = state.upgradeOpen;
  if (state.heartContainer && !state.defeated && !state.ready && !state.paused && !showingUpgrade) {
    ctx.fillStyle = 'rgba(20, 35, 30, 0.9)'; ctx.fillRect(VIEW_WIDTH / 2 - 62, VIEW_HEIGHT - 50, 124, 13);
    ctx.fillStyle = HUD_DARK; ctx.fillRect(VIEW_WIDTH / 2 - 62, VIEW_HEIGHT - 37, 124, 1);
    drawPixelText(ctx, 'MOVE TO THE HEART CONTAINER', VIEW_WIDTH / 2, VIEW_HEIGHT - 46, { color: HUD_LIGHT, align: 'center', shadow: HUD_DARK });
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
  const readOnly = state.skillPoints === 0;
  ctx.fillText(readOnly ? 'UPGRADES' : 'SKILLPOINTS', VIEW_WIDTH / 2, 22);
  ctx.fillStyle = '#fff4d6'; ctx.font = 'bold 8px monospace';
  const extra = state.skillPoints > 0 ? ` (${state.skillPoints} LEFT)` : '';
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
  if (!state.defeated && state.upgradeOpen) drawUpgradeChoice(ctx, state);
  buttons.forEach(button => drawCanvasButton(ctx, button));
  if (!state.ready && !state.paused && !state.defeated && !state.levelComplete) {
    drawDirectionControls(ctx, heldDirections);
  }
}
