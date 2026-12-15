import { BOSS_STAGE, VIEW_HEIGHT, VIEW_WIDTH } from './constants.js';
import { drawPixelText, measurePixelText } from './pixelfont.js';

const BUTTON_HEIGHT = 22;
const DIRECTION_CONTROL_WIDTH = 22;
const DIRECTION_CONTROL_HEIGHT = 20;
const DIRECTION_CONTROLS = [
  { direction: 'up', x: 25, y: 114, label: '^' },
  { direction: 'left', x: 2, y: 137, label: '<' },
  { direction: 'right', x: 48, y: 137, label: '>' },
  { direction: 'down', x: 25, y: 158, label: 'v' },
];

function centeredButton(label, action, y) {
  const width = Math.max(56, Math.ceil(label.length * 6 + 18));
  return { label, action, x: Math.floor((VIEW_WIDTH - width) / 2), y, width, height: BUTTON_HEIGHT };
}

export function getCanvasButtons(state) {
  if (state.libraryOpen) return [centeredButton('BACK', 'back', VIEW_HEIGHT - BUTTON_HEIGHT - 6)];
  if (state.upgradeOpen) return [{ label: 'BACK', action: 'upgradeBack', x: 4, y: 4, width: 44, height: 18 }];
  if (state.defeated) return [centeredButton('PLAY AGAIN', 'action', 112)];
  if (state.levelComplete) {
    const buttons = [centeredButton(state.stage >= BOSS_STAGE ? 'RESTART GAME' : 'NEXT LEVEL', 'action', 104)];
    if (state.stage >= BOSS_STAGE) buttons.push(centeredButton('MONSTER LIBRARY', 'library', 138));
    return buttons;
  }
  if (state.ready || state.paused) {
    const menuX = VIEW_WIDTH - 136;
    const menuWidth = 128;
    const menuY = 44;
    const menuGap = 9;
    return [
      {
        ...centeredButton(state.ready ? (state.nextLevelReady ? 'START NEXT LEVEL' : 'START') : 'RESUME', 'resume', menuY),
        x: menuX, width: menuWidth,
      },
      {
        ...centeredButton('UPGRADE', 'upgrade', menuY + BUTTON_HEIGHT + menuGap),
        x: menuX, width: menuWidth,
        badgeCount: state.skillPoints,
      },
      { ...centeredButton('MONSTER LIBRARY', 'library', menuY + (BUTTON_HEIGHT + menuGap) * 2), x: menuX, width: menuWidth },
    ];
  }
  // Small icon at the right end of the top status bar keeps the play area clear.
  return [{
    label: '||', ariaLabel: 'PAUSE', icon: 'pause', action: 'pause',
    x: 302, y: 1, width: 16, height: 11, fontSize: 7, compact: true,
    badgeCount: state.skillPoints,
  }];
}

export function getDirectionControlAt(x, y) {
  return DIRECTION_CONTROLS.find(control =>
    x >= control.x && x < control.x + DIRECTION_CONTROL_WIDTH &&
    y >= control.y && y < control.y + DIRECTION_CONTROL_HEIGHT,
  )?.direction;
}

export function drawCanvasButton(ctx, button, pressed = false) {
  const { x, y, width, height, fontSize = 8 } = button;
  const inset = pressed ? 1 : 0;

  ctx.fillStyle = '#102b20';
  ctx.fillRect(x + 2, y + 2, width, height);
  ctx.fillStyle = '#173c2d';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = '#fff4d6';
  ctx.fillRect(x, y, width, 1);
  ctx.fillRect(x, y, 1, height);
  ctx.fillStyle = '#102b20';
  ctx.fillRect(x + width - 1, y + 1, 1, height - 1);
  ctx.fillRect(x + 1, y + height - 1, width - 1, 1);
  ctx.fillStyle = pressed ? '#ffe45c' : '#fff4d6';
  if (button.icon === 'pause') {
    // Two crisp 2x6 bars instead of antialiased '||' text.
    const top = y + Math.floor((height - 6) / 2) + inset;
    const left = x + Math.floor(width / 2) - 3 + inset;
    ctx.fillRect(left, top, 2, 6);
    ctx.fillRect(left + 4, top, 2, 6);
  } else {
    ctx.font = `bold ${fontSize}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(button.label, x + width / 2 + inset, y + height / 2 + inset);
  }

  if (button.badgeCount > 0 && button.compact) {
    drawCompactBadge(ctx, button.badgeCount, x - 2, y + 1);
  } else if (button.badgeCount > 0) {
    const badgeX = x + width - 2;
    const badgeY = y + 2;
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#e95143';
    ctx.fill();
    ctx.strokeStyle = '#fff4d6';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#fff4d6';
    ctx.font = `bold ${button.badgeCount > 9 ? 6 : 7}px monospace`;
    ctx.fillText(String(button.badgeCount), badgeX, badgeY);
  }
}

// Pixel badge right-aligned at `right`, for compact buttons where the round badge would leave the canvas.
function drawCompactBadge(ctx, count, right, top) {
  const text = String(count);
  const width = measurePixelText(text) + 4;
  const left = right - width;
  ctx.fillStyle = '#fff4d6';
  ctx.fillRect(left + 1, top, width - 2, 9);
  ctx.fillRect(left, top + 1, width, 7);
  ctx.fillStyle = '#e95143';
  ctx.fillRect(left + 1, top + 1, width - 2, 7);
  drawPixelText(ctx, text, left + 2, top + 2, { color: '#fff4d6' });
}

export function drawDirectionControls(ctx, heldDirections) {
  for (const control of DIRECTION_CONTROLS) {
    const pressed = heldDirections.has(control.direction);
    drawCanvasButton(ctx, { ...control, width: DIRECTION_CONTROL_WIDTH, height: DIRECTION_CONTROL_HEIGHT, fontSize: 11 }, pressed);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}
