import { BOSS_STAGE, VIEW_HEIGHT, VIEW_WIDTH } from './constants.js';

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
    const buttons = [
      centeredButton(state.ready ? (state.nextLevelReady ? 'START NEXT LEVEL' : 'START') : 'RESUME', 'resume', 92),
    ];
    const upgradeButton = centeredButton('UPGRADE', 'upgrade', 124);
    const libraryButton = centeredButton('MONSTER LIBRARY', 'library', 124);
    const groupWidth = upgradeButton.width + 8 + libraryButton.width;
    upgradeButton.x = Math.floor((VIEW_WIDTH - groupWidth) / 2);
    libraryButton.x = upgradeButton.x + upgradeButton.width + 8;
    buttons.push(upgradeButton, libraryButton);
    return buttons;
  }
  if (state.pendingUpgrades > 0) return [];
  return [centeredButton('PAUSE', 'pause', VIEW_HEIGHT - BUTTON_HEIGHT - 6)];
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
  ctx.font = `bold ${fontSize}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(button.label, x + width / 2 + inset, y + height / 2 + inset);
}

export function drawDirectionControls(ctx, heldDirections) {
  for (const control of DIRECTION_CONTROLS) {
    const pressed = heldDirections.has(control.direction);
    drawCanvasButton(ctx, { ...control, width: DIRECTION_CONTROL_WIDTH, height: DIRECTION_CONTROL_HEIGHT, fontSize: 11 }, pressed);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}
