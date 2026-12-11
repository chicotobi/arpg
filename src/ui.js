import { BOSS_STAGE, VIEW_HEIGHT, VIEW_WIDTH } from './constants.js';

const BUTTON_HEIGHT = 16;
const DIRECTION_CONTROLS = [
  { direction: 'up', x: 25, y: 125, label: '^' },
  { direction: 'left', x: 6, y: 144, label: '<' },
  { direction: 'right', x: 44, y: 144, label: '>' },
  { direction: 'down', x: 25, y: 162, label: 'v' },
];

function centeredButton(label, action, y, kind = 'default') {
  const width = Math.max(42, Math.ceil(label.length * 5 + 14));
  return { label, action, x: Math.floor((VIEW_WIDTH - width) / 2), y, width, height: BUTTON_HEIGHT, kind };
}

export function getCanvasButtons(state) {
  if (state.libraryOpen) return [centeredButton('BACK', 'back', VIEW_HEIGHT - BUTTON_HEIGHT - 6)];
  if (state.pendingUpgrades > 0) return [];
  if (state.defeated) return [centeredButton('PLAY AGAIN', 'action', 112, 'danger')];
  if (state.levelComplete) {
    const buttons = [centeredButton(state.stage >= BOSS_STAGE ? 'RESTART GAME' : 'NEXT LEVEL', 'action', 108, 'danger')];
    if (state.stage >= BOSS_STAGE) buttons.push(centeredButton('MONSTER LIBRARY', 'library', 132));
    return buttons;
  }
  if (state.ready || state.paused) {
    return [
      centeredButton(state.ready ? 'READY' : 'RESUME', 'resume', 108),
      centeredButton('MONSTER LIBRARY', 'library', 132),
    ];
  }
  return [{
    label: 'PAUSE',
    action: 'pause',
    x: VIEW_WIDTH - 54,
    y: 7,
    width: 48,
    height: BUTTON_HEIGHT,
    kind: 'default',
  }];
}

export function getDirectionControlAt(x, y) {
  return DIRECTION_CONTROLS.find(control => x >= control.x && x < control.x + 18 && y >= control.y && y < control.y + 16)?.direction;
}

export function drawCanvasButton(ctx, button, pressed = false) {
  const { x, y, width, height, kind } = button;
  const fill = kind === 'danger' ? '#78382e' : '#173c2d';
  const edge = kind === 'danger' ? '#e95143' : '#fff4d6';
  const inset = pressed ? 1 : 0;

  ctx.fillStyle = '#102b20';
  ctx.fillRect(x + 2, y + 2, width, height);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = edge;
  ctx.fillRect(x, y, width, 1);
  ctx.fillRect(x, y, 1, height);
  ctx.fillStyle = kind === 'danger' ? '#492923' : '#102b20';
  ctx.fillRect(x + width - 1, y + 1, 1, height - 1);
  ctx.fillRect(x + 1, y + height - 1, width - 1, 1);
  ctx.fillStyle = pressed ? '#ffe45c' : '#fff4d6';
  ctx.font = 'bold 7px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(button.label, x + width / 2 + inset, y + height / 2 + inset);
}

export function drawDirectionControls(ctx, heldDirections) {
  for (const control of DIRECTION_CONTROLS) {
    const pressed = heldDirections.has(control.direction);
    drawCanvasButton(ctx, { ...control, width: 18, height: 16, kind: 'default' }, pressed);
  }

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}
