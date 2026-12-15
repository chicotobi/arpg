import { BOSS_STAGE, HUD_DARK, HUD_LIGHT, VIEW_HEIGHT, VIEW_WIDTH } from './constants.js';
import { drawPixelText, measurePixelText } from './pixelfont.js';

const BUTTON_HEIGHT = 22;
// One plus-shaped touch pad; the four arm rects are both the drawing and the hit areas.
const DPAD = { cx: 34, cy: 146, arm: 20 };
const half = DPAD.arm / 2;
const DIRECTION_CONTROLS = [
  { direction: 'up', x: DPAD.cx - half, y: DPAD.cy - half - DPAD.arm },
  { direction: 'left', x: DPAD.cx - half - DPAD.arm, y: DPAD.cy - half },
  { direction: 'right', x: DPAD.cx + half, y: DPAD.cy - half },
  { direction: 'down', x: DPAD.cx - half, y: DPAD.cy + half },
].map(control => ({ ...control, width: DPAD.arm, height: DPAD.arm }));

function centeredButton(label, action, y) {
  const width = Math.max(56, measurePixelText(label) + 20);
  return { label, action, x: Math.floor((VIEW_WIDTH - width) / 2), y, width, height: BUTTON_HEIGHT };
}

export function getCanvasButtons(state) {
  if (state.libraryOpen) return [centeredButton('BACK', 'back', VIEW_HEIGHT - BUTTON_HEIGHT - 6)];
  if (state.upgradeOpen) return [{ label: 'BACK', action: 'upgradeBack', x: 4, y: 4, width: 44, height: 18 }];
  if (state.defeated) return [centeredButton('PLAY AGAIN', 'action', 112)];
  // levelComplete is only set when the boss is defeated (victory).
  if (state.levelComplete) {
    return [centeredButton('RESTART GAME', 'action', 104), centeredButton('MONSTER LIBRARY', 'library', 138)];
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
    x: 302, y: 1, width: 16, height: 11, compact: true,
    badgeCount: state.skillPoints,
  }];
}

export function getDirectionControlAt(x, y) {
  return DIRECTION_CONTROLS.find(control =>
    x >= control.x && x < control.x + control.width &&
    y >= control.y && y < control.y + control.height,
  )?.direction;
}

export function drawCanvasButton(ctx, button, pressed = false) {
  const { x, y, width, height } = button;
  const inset = pressed ? 1 : 0;

  ctx.fillStyle = HUD_DARK;
  ctx.fillRect(x + 2, y + 2, width, height);
  ctx.fillStyle = '#173c2d';
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = HUD_LIGHT;
  ctx.fillRect(x, y, width, 1);
  ctx.fillRect(x, y, 1, height);
  ctx.fillStyle = HUD_DARK;
  ctx.fillRect(x + width - 1, y + 1, 1, height - 1);
  ctx.fillRect(x + 1, y + height - 1, width - 1, 1);
  const color = pressed ? '#ffe45c' : HUD_LIGHT;
  if (button.icon === 'pause') {
    // Two crisp 2x6 bars instead of '||' text.
    const top = y + Math.floor((height - 6) / 2) + inset;
    const left = x + Math.floor(width / 2) - 3 + inset;
    ctx.fillStyle = color;
    ctx.fillRect(left, top, 2, 6);
    ctx.fillRect(left + 4, top, 2, 6);
  } else {
    drawPixelText(ctx, button.label, x + width / 2 + inset, y + Math.floor((height - 5) / 2) + inset, {
      color, align: 'center', shadow: HUD_DARK,
    });
  }

  if (button.badgeCount > 0) {
    // Compact buttons sit at the canvas edge, so their badge goes to the left of the button.
    if (button.compact) drawCompactBadge(ctx, button.badgeCount, x - 2, y + 1);
    else drawCompactBadge(ctx, button.badgeCount, x + width + 3, y - 3);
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

// Filled pixel triangle pointing in `direction`, centred on (cx, cy): 7 wide, 4 deep.
function drawArrow(ctx, direction, cx, cy) {
  for (let i = 0; i < 4; i++) {
    const span = 7 - i * 2;
    const offset = direction === 'up' || direction === 'left' ? 1 - i : i - 2;
    if (direction === 'up' || direction === 'down') ctx.fillRect(cx - (span - 1) / 2, cy + offset, span, 1);
    else ctx.fillRect(cx + offset, cy - (span - 1) / 2, 1, span);
  }
}

export function drawDirectionControls(ctx, heldDirections) {
  const outer = DPAD.arm * 1.5;
  const left = DPAD.cx - outer;
  const top = DPAD.cy - outer;
  const size = outer * 2;
  const crossRects = (grow, dx = 0, dy = 0) => [
    [DPAD.cx - half - grow + dx, top - grow + dy, DPAD.arm + grow * 2, size + grow * 2],
    [left - grow + dx, DPAD.cy - half - grow + dy, size + grow * 2, DPAD.arm + grow * 2],
  ];

  // Drop shadow, dark outline, then the body: drawn as two overlapping bars so the cross stays one shape.
  ctx.fillStyle = 'rgba(16, 43, 32, 0.55)';
  for (const r of crossRects(1, 2, 2)) ctx.fillRect(...r);
  ctx.fillStyle = HUD_DARK;
  for (const r of crossRects(1)) ctx.fillRect(...r);
  ctx.fillStyle = 'rgba(23, 60, 45, 0.92)';
  for (const r of crossRects(0)) ctx.fillRect(...r);

  for (const control of DIRECTION_CONTROLS) {
    const pressed = heldDirections.has(control.direction);
    const { x, y, width: w, height: h } = control;
    if (pressed) {
      ctx.fillStyle = '#2f6b4f';
      ctx.fillRect(x, y, w, h);
    }
    // Bevel only on the outer edges of each arm: light top/left, dark bottom/right (swapped when held).
    const light = pressed ? HUD_DARK : HUD_LIGHT;
    const dark = pressed ? HUD_LIGHT : HUD_DARK;
    ctx.fillStyle = light;
    if (control.direction !== 'down') ctx.fillRect(x, y, w, 1);
    if (control.direction !== 'right') ctx.fillRect(x, y, 1, h);
    ctx.fillStyle = dark;
    if (control.direction !== 'up') ctx.fillRect(x, y + h - 1, w, 1);
    if (control.direction !== 'left') ctx.fillRect(x + w - 1, y, 1, h);

    const inset = pressed ? 1 : 0;
    const ax = x + w / 2 + inset;
    const ay = y + h / 2 + inset;
    ctx.fillStyle = HUD_DARK;
    drawArrow(ctx, control.direction, ax + 1, ay + 1);
    ctx.fillStyle = pressed ? '#ffe45c' : HUD_LIGHT;
    drawArrow(ctx, control.direction, ax, ay);
  }

  // Recessed hub in the middle of the cross.
  ctx.fillStyle = HUD_DARK;
  ctx.fillRect(DPAD.cx - 3, DPAD.cy - 3, 6, 6);
  ctx.fillStyle = '#0c2018';
  ctx.fillRect(DPAD.cx - 2, DPAD.cy - 2, 4, 4);
  ctx.fillStyle = 'rgba(255, 244, 214, 0.35)';
  ctx.fillRect(DPAD.cx - 2, DPAD.cy + 2, 4, 1);
  ctx.fillRect(DPAD.cx + 2, DPAD.cy - 2, 1, 5);
}
