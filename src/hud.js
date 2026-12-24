import { APP_VERSION, BOSS_STAGE, HEALTH_MAX, HUD_DARK, HUD_LIGHT, VIEW_HEIGHT, VIEW_WIDTH, WORLD_HEIGHT, WORLD_WIDTH } from './constants.js';
import { MAX_PLAYER_LEVEL, getScreen, xpNeededForLevel } from './progression.js';
import { ELEMENTS, ELEMENT_KEYS, MAX_UPGRADE_RANK, choiceRect, getUpgrades } from './upgrades.js';
import { drawMonster } from './renderers.js';
import { groundPalette } from './world.js';
import { MENU, drawCanvasButton, drawDirectionControls, getCanvasButtons, menuCaptionY } from './ui.js';
import { drawPixelText } from './pixelfont.js';

const MONSTER_LIBRARY_NAMES = ['MONSTER I', 'MONSTER II', 'MONSTER III', 'MONSTER IV', 'MONSTER V', 'MONSTER VI', 'MONSTER VII', 'BOSS'];
const LOGO = new Image();
LOGO.src = './logo.png';

// Exact 1/10 scale (world 640x360 -> 64x36) so every mark lands on a whole pixel.
const MINIMAP_SCALE = 10;
const MINIMAP = { width: WORLD_WIDTH / MINIMAP_SCALE, height: WORLD_HEIGHT / MINIMAP_SCALE };
const minimapTerrainCache = new Map();
const MINIMAP_ALPHA = 0.5;
let minimapLayer = null;

// Terrain never changes within a stage palette, so it is rendered once into an offscreen canvas.
function minimapTerrain(world, ground) {
  let entry = minimapTerrainCache.get(ground);
  if (entry?.world === world) return entry.canvas;
  const canvas = document.createElement('canvas');
  canvas.width = MINIMAP.width;
  canvas.height = MINIMAP.height;
  const ctx = canvas.getContext('2d');
  const px = (value) => Math.floor(value / MINIMAP_SCALE);
  ctx.fillStyle = ground.base;
  ctx.fillRect(0, 0, MINIMAP.width, MINIMAP.height);
  ctx.fillStyle = ground.grass;
  world.grass.forEach(([x, y], index) => {
    if (index % 6 === 0) ctx.fillRect(px(x), px(y), 1, 1);
  });
  for (const h of world.hazards ?? []) {
    ctx.fillStyle = h.type === 'lava' ? '#ff832e' : h.type === 'ice' ? '#d8fbff' : '#3d2e1e';
    ctx.fillRect(px(h.x - h.r), px(h.y - h.r), Math.max(2, px(h.r * 2)), Math.max(2, px(h.r * 2)));
  }
  for (const stone of world.stones) {
    ctx.fillStyle = ground.stone?.[1] ?? '#a8a58d';
    ctx.fillRect(px(stone.x), px(stone.y), 1, 1);
  }
  for (const tree of world.trees) {
    const x = px(tree.x);
    const y = px(tree.y);
    ctx.fillStyle = ground.tree?.[0] ?? '#1d4a2b';
    ctx.fillRect(x, y, 2, 2);
    ctx.fillStyle = ground.tree?.[2] ?? '#3d8a4f';
    ctx.fillRect(x, y, 1, 1);
  }
  minimapTerrainCache.set(ground, { world, canvas });
  return canvas;
}

function drawMinimap(out, state, world, ground) {
  const frame = { x: VIEW_WIDTH - MINIMAP.width - 10, y: VIEW_HEIGHT - MINIMAP.height - 10, width: MINIMAP.width + 6, height: MINIMAP.height + 6 };
  if(!minimapLayer){minimapLayer=document.createElement("canvas");minimapLayer.width=frame.width+2;minimapLayer.height=frame.height+2;}
  const ctx=minimapLayer.getContext("2d");
  ctx.clearRect(0,0,minimapLayer.width,minimapLayer.height);
  ctx.save();ctx.translate(-frame.x,-frame.y);
  const map = { x: frame.x + 3, y: frame.y + 3 };
  const mapX = (worldX) => map.x + Math.floor(worldX / MINIMAP_SCALE);
  const mapY = (worldY) => map.y + Math.floor(worldY / MINIMAP_SCALE);
  const { x, y, width: w, height: h } = frame;

  // Frame: drop shadow, dark outline with notched corners, panel, light top/left and dark bottom/right bevel.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.fillRect(x + 2, y + 2, w, h);
  ctx.fillStyle = HUD_DARK;
  ctx.fillRect(x + 1, y, w - 2, h);
  ctx.fillRect(x, y + 1, w, h - 2);
  ctx.fillStyle = '#1c1c1c';
  ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = HUD_LIGHT;
  ctx.fillRect(x + 2, y + 1, w - 4, 1);
  ctx.fillRect(x + 1, y + 2, 1, h - 4);
  ctx.fillStyle = '#000000';
  ctx.fillRect(x + 2, y + h - 2, w - 4, 1);
  ctx.fillRect(x + w - 2, y + 2, 1, h - 4);
  // Inner dark line separates the map from the bevel.
  ctx.fillStyle = HUD_DARK;
  ctx.fillRect(map.x - 1, map.y - 1, MINIMAP.width + 2, MINIMAP.height + 2);
  ctx.drawImage(minimapTerrain(world, ground), map.x, map.y);

  // Visible part of the arena as a 1px outline.
  const view = {
    x: mapX(state.cameraX), y: mapY(state.cameraY),
    width: VIEW_WIDTH / MINIMAP_SCALE, height: VIEW_HEIGHT / MINIMAP_SCALE,
  };
  ctx.fillStyle = 'rgba(255, 244, 214, 0.85)';
  ctx.fillRect(view.x, view.y, view.width, 1);
  ctx.fillRect(view.x, view.y + view.height - 1, view.width, 1);
  ctx.fillRect(view.x, view.y + 1, 1, view.height - 2);
  ctx.fillRect(view.x + view.width - 1, view.y + 1, 1, view.height - 2);

  for (const monster of state.monsters) {
    const mx = mapX(monster.x);
    const my = mapY(monster.y);
    if (monster.isBoss) {
      ctx.fillStyle = HUD_DARK;
      ctx.fillRect(mx - 2, my - 2, 5, 5);
      ctx.fillStyle = '#e95143';
      ctx.fillRect(mx - 1, my - 1, 3, 3);
      ctx.fillStyle = '#ffb3a8';
      ctx.fillRect(mx - 1, my - 1, 1, 1);
    } else {
      ctx.fillStyle = '#f2c84b';
      ctx.fillRect(mx, my, 2, 2);
      ctx.fillStyle = '#a3561f';
      ctx.fillRect(mx + 1, my + 1, 1, 1);
    }
  }

  if (state.heartContainer) {
    const hx = mapX(state.heartContainer.x);
    const hy = mapY(state.heartContainer.y);
    ctx.fillStyle = '#e95143';
    ctx.fillRect(hx - 1, hy - 1, 1, 1);
    ctx.fillRect(hx + 1, hy - 1, 1, 1);
    ctx.fillRect(hx - 1, hy, 3, 1);
    ctx.fillRect(hx, hy + 1, 1, 1);
  }

  // Wizard last, as a plus with a dark outline so it stays visible on any ground.
  const px = mapX(state.player.x);
  const py = mapY(state.player.y);
  ctx.fillStyle = HUD_DARK;
  ctx.fillRect(px - 1, py - 2, 3, 5);
  ctx.fillRect(px - 2, py - 1, 5, 3);
  ctx.fillStyle = '#4f7cf0';
  ctx.fillRect(px, py - 1, 1, 3);
  ctx.fillRect(px - 1, py, 3, 1);
  ctx.fillStyle = '#ffe45c';
  ctx.fillRect(px, py, 1, 1);
  ctx.restore();
  out.save();out.globalAlpha=MINIMAP_ALPHA;
  out.drawImage(minimapLayer,frame.x,frame.y);out.restore();
}

// 7x6 pixel-art heart; each row is a bitmask of filled columns.
const HEART_PIXELS = ['0110110', '1111111', '1111111', '0111110', '0011100', '0001000'];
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
  ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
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
  const stageLabel = isBossStage ? 'SANCTUM' : `${groundPalette(state.stage).name} ${state.stage}/${BOSS_STAGE - 1}`;
  drawPixelText(ctx, stageLabel, VIEW_WIDTH / 2, 5, {
    color: isBossStage ? '#e95143' : ELEMENTS[state.element].color, align: 'center', shadow: HUD_DARK,
  });

  // Right side, leaving room for the pause icon (x=294) and its skillpoint badge to its left.
  const levelRight = 266;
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
    ctx.fillStyle = 'rgba(0, 0, 0, 0.88)';
    ctx.fillRect(plaque.x, plaque.y, plaque.width, plaque.height);
    ctx.fillStyle = HUD_DARK;
    ctx.fillRect(plaque.x, plaque.y + plaque.height, plaque.width, 1);
    drawPixelText(ctx, 'BOSS', bar.x - 5, bar.y - 1, { color: '#e95143', align: 'right', shadow: HUD_DARK });
    drawPixelBar(ctx, bar.x, bar.y, bar.width, bar.height, boss.hp / boss.maxHp, '#e95143', '#ffb3a8');
  }
}

const text = (ctx, value, x, y, color = HUD_LIGHT, { align = 'center', scale = 1 } = {}) =>
  drawPixelText(ctx, value, x, y, { color, align, scale, shadow: HUD_DARK });

function formatRunTime(seconds) {
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = String(total % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function formatHighscore(record) {
  const progress = record.cleared ? 'WIN' : `ST${record.stage}`;
  return `${progress} ${formatRunTime(record.time)} M${record.monsters} D${record.deaths}`;
}

function drawOverlay(ctx, state) {
  const screen = getScreen(state);
  if (screen === 'library') {
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    text(ctx, 'MONSTER LIBRARY', VIEW_WIDTH / 2, 8, '#ffe45c', { scale: 2 });
    text(ctx, 'DEFEAT EACH MONSTER TO DISCOVER IT', VIEW_WIDTH / 2, 24);

    MONSTER_LIBRARY_NAMES.forEach((name, index) => {
      const level = index + 1;
      const x = 40 + (index % 4) * 80;
      const y = index < 4 ? 61 : 122;
      const discovered = state.discoveredMonsters.has(level);
      drawMonster(ctx, { x, y, level, isBoss: level === BOSS_STAGE, silhouette: !discovered });
      text(ctx, discovered ? name : '???', x, y + 16, discovered ? HUD_LIGHT : '#8a8a8a');
    });
    return;
  }

  if (screen === 'start' || screen === 'pause') {
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    if (LOGO.complete && LOGO.naturalWidth > 0) {
      ctx.drawImage(LOGO, 8, 12, 144, 108);
    } else {
      text(ctx, state.ready ? 'READY' : 'PAUSED', 80, 58, '#ffe45c', { scale: 3 });
    }
    // Between stages, celebrate the cleared stage under the logo.
    if (state.ready && state.nextLevelReady) {
      text(ctx, `STAGE ${state.stage - 1} CLEAR!`, 80, 132, '#ffe45c');
      text(ctx, `NEXT: ${groundPalette(state.stage).name}`, 80, 141, HUD_LIGHT);
    }
    if (screen === 'pause') {
      text(ctx, `TIME ${formatRunTime(state.runTime)}`, 16, 128, HUD_LIGHT, { align: 'left' });
      text(ctx, `MONSTERS ${state.score}`, 16, 138, HUD_LIGHT, { align: 'left' });
      text(ctx, `DEATHS ${state.deaths}`, 16, 148, HUD_LIGHT, { align: 'left' });
    }
    // Run caption under the START / RESUME button; nothing to report before a run has started.
    if (state.runStarted) {
      const stage = state.stage === BOSS_STAGE ? 'BOSS' : `ST${state.stage}/${BOSS_STAGE - 1}`;
      const element = ELEMENTS[state.element].label;
      const caption = screen === 'pause' ? `${element} • ${stage}` : `${element} • ${stage} • M ${state.score} • D ${state.deaths}`;
      text(ctx, caption, MENU.x + MENU.width / 2, menuCaptionY());
    }
    if (state.ready && !state.element) {
      text(ctx, 'CHOOSE MAGIC', MENU.x + MENU.width / 2, 12, '#ffe45c', { scale: 2 });
      let rowY = 121;
      for (const key of ELEMENT_KEYS) {
        const record = state.highscores?.[key];
        if (!record) continue;
        text(ctx, `${ELEMENTS[key].label} ${formatHighscore(record)}`, 16, rowY, ELEMENTS[key].color, { align: 'left' });
        rowY += 7;
      }
    }
    text(ctx, `V${APP_VERSION}`, 80, VIEW_HEIGHT - 9, '#8a8a8a');
  }

  if (screen === 'game' && state.heartContainer) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.88)'; ctx.fillRect(VIEW_WIDTH / 2 - 62, VIEW_HEIGHT - 50, 124, 13);
    ctx.fillStyle = HUD_DARK; ctx.fillRect(VIEW_WIDTH / 2 - 62, VIEW_HEIGHT - 37, 124, 1);
    text(ctx, 'MOVE TO THE HEART CONTAINER', VIEW_WIDTH / 2, VIEW_HEIGHT - 46);
  }

  // levelComplete is only set after the boss, so it always means victory.
  if (screen === 'gameover' || screen === 'victory') {
    ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    text(ctx, state.defeated ? 'GAME OVER' : 'CONGRATULATIONS!', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 34, '#ffe45c', { scale: 3 });
    text(ctx, `TIME ${formatRunTime(state.runTime)} • MONSTERS ${state.score} • DEATHS ${state.deaths}`, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 - 8);
    const best = state.highscores?.[state.element];
    if (state.newBest) {
      text(ctx, 'NEW BEST!', VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 1, '#ffe45c');
    } else if (best) {
      text(ctx, `BEST ${formatHighscore(best)}`, VIEW_WIDTH / 2, VIEW_HEIGHT / 2 + 1, '#8a8a8a');
    }
  }
}

function drawUpgradeChoice(ctx, state) {
  ctx.fillStyle = '#000000'; ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  const upgradeChoices = getUpgrades(state.element);
  const element = ELEMENTS[state.element].label;
  const readOnly = state.skillPoints === 0;
  text(ctx, readOnly ? `${element} UPGRADES` : `${element} SKILLPOINTS`, VIEW_WIDTH / 2, 20, '#ffe45c', { scale: 2 });
  const extra = state.skillPoints > 0 ? ` (${state.skillPoints} LEFT)` : '';
  text(ctx, (readOnly ? `${element} MAGIC STATUS` : `UPGRADE YOUR ${element} MAGIC`) + extra, VIEW_WIDTH / 2, 40);

  const { upgrades } = state.player;
  upgradeChoices.forEach((upgrade, index) => {
    const r = choiceRect(index);
    const rank = upgrades[upgrade.key];
    const maxed = rank >= MAX_UPGRADE_RANK;
    const inactive = maxed || readOnly;
    ctx.fillStyle = inactive ? '#8d7a70' : '#ffe45c';
    ctx.fillRect(r.x, r.y, r.width, r.height);
    ctx.fillStyle = inactive ? '#593f3a' : '#203b86';
    ctx.fillRect(r.x + 1, r.y + 1, r.width - 2, r.height - 2);

    const color = inactive ? '#c1a99d' : HUD_LIGHT;
    text(ctx, `${index + 1} ${upgrade.label}`, r.x + 6, r.y + 5, color, { align: 'left' });
    const detail = maxed ? `${upgrade.describe(rank)}  MAX` :
      readOnly ? `${upgrade.describe(rank)}  CURRENT` :
        `${upgrade.describe(rank)} > ${upgrade.describe(rank + 1)}`;
    text(ctx, detail, r.x + 6, r.y + 13, color, { align: 'left' });

    // Rank pips: filled for each upgrade already taken.
    for (let i = 0; i < MAX_UPGRADE_RANK; i++) {
      ctx.fillStyle = i < rank ? '#ffe45c' : '#593f3a';
      ctx.fillRect(r.x + r.width - 34 + i * 10, r.y + 8, 7, 7);
    }
  });
}

export function drawHud(ctx, state, world, moveVector) {
  const screen = getScreen(state);
  const buttons = getCanvasButtons(state);
  if (screen === 'game') {
    drawStatus(ctx, state);
    drawMinimap(ctx, state, world, groundPalette(state.stage));
    drawOverlay(ctx, state);
    buttons.forEach(button => drawCanvasButton(ctx, button));
    drawDirectionControls(ctx, moveVector);
    return;
  }
  if (screen === 'upgrade') drawUpgradeChoice(ctx, state);
  else drawOverlay(ctx, state);
  buttons.forEach(button => drawCanvasButton(ctx, button));
}
