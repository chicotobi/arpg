import { HUD_DARK, HUD_LIGHT, IS_PREVIEW, VIEW_HEIGHT, VIEW_WIDTH } from './constants.js';
import { drawPixelText, measurePixelText } from './pixelfont.js';
import { getScreen } from './progression.js';
import { ELEMENTS, ELEMENT_KEYS } from './upgrades.js';

const BUTTON_HEIGHT = 26;
const LABEL_SCALE = 2;

// Cartoon button colours: body, highlight band, top glint row, bottom shade band.
const BUTTON_COLORS = {
  green: { body: '#4fb848', light: '#8ee07a', glint: '#c9f5a8', shade: '#2f8a3a' },
  orange: { body: '#f2a531', light: '#ffd35c', glint: '#fff0a8', shade: '#c46a1f' },
  blue: { body: '#4a7fe0', light: '#7fb0ff', glint: '#c4dcff', shade: '#2f52a8' },
  red: { body: '#e04a3c', light: '#ff8a76', glint: '#ffc9bd', shade: '#a82c22' },
  fire: { body: '#e87524', light: '#ffb34e', glint: '#ffe45c', shade: '#a83d20' },
  ice: { body: '#328dbb', light: '#8ceaff', glint: '#d8fbff', shade: '#205a91' },
  lightning: { body: '#b88b21', light: '#ffe45c', glint: '#fff4bd', shade: '#76551b' },
};

// Start / pause menu column right of the logo (which ends at x=152); wide enough for
// 'START NEXT LEVEL' at 2x. Between the first two buttons sits the run caption.
// The caption sits just below the first button's shadow, clear of the UPGRADE badge (which pokes 7px up).
export const MENU = { x: 162, width: 150, y: 20, captionGap: 20, gap: 10, restartY: 148 };
export const menuCaptionY = () => MENU.y + BUTTON_HEIGHT + 5;
// One plus-shaped touch pad; the four arm rects are both the drawing and the hit areas.
const DPAD = { cx: 34, cy: 146, arm: 20 };
const half = DPAD.arm / 2;
const DIRECTION_CONTROLS = [
  { direction: 'up', x: DPAD.cx - half, y: DPAD.cy - half - DPAD.arm },
  { direction: 'left', x: DPAD.cx - half - DPAD.arm, y: DPAD.cy - half },
  { direction: 'right', x: DPAD.cx + half, y: DPAD.cy - half },
  { direction: 'down', x: DPAD.cx - half, y: DPAD.cy + half },
].map(control => ({ ...control, width: DPAD.arm, height: DPAD.arm }));

function centeredButton(label, action, y, color = 'green') {
  const width = Math.max(64, measurePixelText(label, LABEL_SCALE) + 24);
  return { label, action, color, x: Math.floor((VIEW_WIDTH - width) / 2), y, width, height: BUTTON_HEIGHT };
}

const ELEMENT_WHEEL = { cx: MENU.x + MENU.width / 2, cy: 98, radius: 62 };
const SECTOR_ANGLE = (Math.PI * 2) / 3;
const SECTOR_START = (-Math.PI * 5) / 6;

function elementButton(element, index) {
  const startAngle = SECTOR_START + index * SECTOR_ANGLE;
  return {
    label: ELEMENTS[element].label,
    action: `choose-${element}`,
    ariaLabel: `Start a new run with ${element} magic`,
    color: element,
    element,
    shape: 'sector',
    cx: ELEMENT_WHEEL.cx,
    cy: ELEMENT_WHEEL.cy,
    radius: ELEMENT_WHEEL.radius,
    startAngle,
    endAngle: startAngle + SECTOR_ANGLE,
  };
}

export function getCanvasButtons(state) {
  const screen = getScreen(state);
  if (screen === 'library') return [centeredButton('BACK', 'back', VIEW_HEIGHT - BUTTON_HEIGHT - 6)];
  if (screen === 'upgrade') return [{ label: 'BACK', action: 'upgradeBack', color: 'green', x: 4, y: 4, width: 56, height: 22 }];
  if (screen === 'gameover') return [centeredButton('PLAY AGAIN', 'action', 112)];
  // levelComplete is only set when the boss is defeated (victory).
  if (screen === 'victory') {
    return [centeredButton('RESTART GAME', 'action', 100), centeredButton('MONSTER LIBRARY', 'library', 136, 'blue')];
  }
  if (screen === 'start' || screen === 'pause') {
    const item = (label, action, y, color) => ({ ...centeredButton(label, action, y, color), x: MENU.x, width: MENU.width });
    const upgradeY = MENU.y + BUTTON_HEIGHT + MENU.captionGap;
    if (state.ready && !state.element) {
      const buttons = ELEMENT_KEYS.map((element, index) => elementButton(element, index));
      if (IS_PREVIEW) {
        buttons.push({
          label: 'BOSS LV12',
          action: 'toggle-boss-jump',
          ariaLabel: `Start directly at boss with level 12: ${state.jumpToBoss ? 'on' : 'off'}`,
          shape: 'checkbox',
          checked: state.jumpToBoss,
          x: 16, y: 142, width: 120, height: 18,
        });
      }
      return buttons;
    }
    const buttons = [
      item(state.ready ? (state.nextLevelReady ? 'START NEXT LEVEL' : 'START') : 'RESUME', 'resume', MENU.y, 'green'),
      { ...item('UPGRADE', 'upgrade', upgradeY, 'orange'), badgeCount: state.skillPoints },
      item('MONSTER LIBRARY', 'library', upgradeY + BUTTON_HEIGHT + MENU.gap, 'blue'),
    ];
    // Only once a run is under way is there anything to restart.
    if (state.runStarted) buttons.push(item('RESTART GAME', 'restart', MENU.restartY, 'red'));
    return buttons;
  }
  // Pause icon in the top-right corner, hanging below the status bar. The hit area runs
  // into the canvas corner because the screen edge makes small targets hard to touch.
  return [{
    label: '||', ariaLabel: 'PAUSE', icon: 'pause', action: 'pause', color: 'blue',
    x: 294, y: 1, width: 24, height: 20, compact: true,
    hit: { x: 284, y: 0, width: VIEW_WIDTH - 284, height: 30 },
    badgeCount: state.skillPoints,
  }];
}

export function isPointInButton(button, x, y) {
  if (button.shape === 'sector') {
    const dx = x - button.cx;
    const dy = y - button.cy;
    if (Math.hypot(dx, dy) > button.radius) return false;
    const tau = Math.PI * 2;
    const angle = Math.atan2(dy, dx);
    const delta = ((angle - button.startAngle) % tau + tau) % tau;
    const span = ((button.endAngle - button.startAngle) % tau + tau) % tau;
    return delta <= span;
  }
  const { x: bx, y: by, width, height } = button.hit ?? button;
  return x >= bx && x <= bx + width && y >= by && y <= by + height;
}

export function getDirectionControlAt(x, y) {
  return DIRECTION_CONTROLS.find(control =>
    x >= control.x && x < control.x + control.width &&
    y >= control.y && y < control.y + control.height,
  )?.direction;
}

// Rect with 2px rounded (notched) corners.
function roundedRect(ctx, x, y, width, height) {
  ctx.fillRect(x + 2, y, width - 4, height);
  ctx.fillRect(x + 1, y + 1, width - 2, height - 2);
  ctx.fillRect(x, y + 2, width, height - 4);
}

// Text with a 1px dark outline on all sides, so it pops off the coloured body.
function outlinedText(ctx, text, x, y, scale) {
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1], [2, 2]]) {
    drawPixelText(ctx, text, x + dx, y + dy, { color: HUD_DARK, align: 'center', scale });
  }
  drawPixelText(ctx, text, x, y, { color: HUD_LIGHT, align: 'center', scale });
}

const ELEMENT_SYMBOLS = {
  fire: ['0001000', '0011100', '0111110', '0111110', '0111110', '0011100', '0010000'],
  ice: ['1001001', '0101010', '0011100', '1110111', '0011100', '0101010', '1001001'],
  lightning: ['0001100', '0001000', '0011000', '1111110', '0001100', '0001000', '0010000'],
};

function drawElementSymbol(ctx, element, centerX, centerY, color) {
  const rows = ELEMENT_SYMBOLS[element];
  const s = 2;
  const left = Math.round(centerX - (rows[0].length * s) / 2);
  const top = Math.round(centerY - (rows.length * s) / 2);
  const paint = (ox, oy) => rows.forEach((row, py) => {
    for (let px = 0; px < row.length; px++) {
      if (row[px] === '1') ctx.fillRect(left + px * s + ox, top + py * s + oy, s, s);
    }
  });
  ctx.fillStyle = HUD_DARK;
  for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]]) paint(ox, oy);
  ctx.fillStyle = color;
  paint(0, 0);
  if (element === 'fire') {
    ctx.fillStyle = '#e87524';
    ctx.fillRect(left + 3 * s, top + 4 * s, s, s * 2);
  }
}

function drawSectorButton(ctx, button) {
  const { cx, cy, radius, startAngle, endAngle } = button;
  const colors = BUTTON_COLORS[button.color] ?? BUTTON_COLORS.green;
  const traceSector = (r) => {
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, startAngle, endAngle);
    ctx.closePath();
  };

  traceSector(radius);
  ctx.fillStyle = colors.shade;
  ctx.fill();
  traceSector(radius - 4);
  ctx.fillStyle = colors.body;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(cx, cy, radius - 7, startAngle + 0.08, endAngle - 0.08);
  ctx.lineWidth = 3;
  ctx.strokeStyle = colors.light;
  ctx.stroke();
  traceSector(radius);
  ctx.lineWidth = 3;
  ctx.strokeStyle = HUD_DARK;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fillStyle = HUD_DARK;
  ctx.fill();
  ctx.fillStyle = HUD_LIGHT;
  ctx.fillRect(cx - 1, cy - 1, 2, 2);

  const midAngle = (startAngle + endAngle) / 2;
  const contentRadius = radius * 0.56;
  const sx = Math.round(cx + Math.cos(midAngle) * contentRadius);
  const sy = Math.round(cy + Math.sin(midAngle) * contentRadius);
  drawElementSymbol(ctx, button.element, sx, sy - 6, colors.glint);
  outlinedText(ctx, button.label, sx, sy + 6, 1);
}

function drawCheckboxButton(ctx, button) {
  const { x, y, checked, label } = button;
  const box = 12;
  ctx.fillStyle = HUD_DARK;
  ctx.fillRect(x, y + 3, box, box);
  ctx.fillStyle = checked ? '#4fb848' : '#262626';
  ctx.fillRect(x + 1, y + 4, box - 2, box - 2);
  ctx.fillStyle = HUD_LIGHT;
  ctx.fillRect(x + 1, y + 4, box - 2, 1);
  ctx.fillRect(x + 1, y + 4, 1, box - 2);
  if (checked) {
    ctx.fillStyle = HUD_LIGHT;
    ctx.fillRect(x + 3, y + 9, 2, 2);
    ctx.fillRect(x + 5, y + 11, 2, 2);
    ctx.fillRect(x + 7, y + 9, 2, 2);
    ctx.fillRect(x + 9, y + 7, 1, 2);
  }
  drawPixelText(ctx, label, x + box + 5, y + 6, { color: checked ? '#ffe45c' : HUD_LIGHT, align: 'left', scale: 1, shadow: HUD_DARK });
}

export function drawCanvasButton(ctx, button) {
  if (button.shape === 'sector') {
    drawSectorButton(ctx, button);
    return;
  }
  if (button.shape === 'checkbox') {
    drawCheckboxButton(ctx, button);
    return;
  }
  const { x, y, width: w, height: h } = button;
  const colors = BUTTON_COLORS[button.color] ?? BUTTON_COLORS.green;

  // Chunky drop shadow, 2px dark outline, then the body with a glossy top and shaded bottom.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  roundedRect(ctx, x + 1, y + 3, w, h);
  ctx.fillStyle = HUD_DARK;
  roundedRect(ctx, x, y, w, h);
  ctx.fillStyle = colors.body;
  roundedRect(ctx, x + 2, y + 2, w - 4, h - 4);
  ctx.fillStyle = colors.shade;
  ctx.fillRect(x + 2, y + h - 6, w - 4, 3);
  ctx.fillRect(x + 3, y + h - 3, w - 6, 1);
  ctx.fillStyle = colors.light;
  ctx.fillRect(x + 3, y + 2, w - 6, 1);
  ctx.fillRect(x + 2, y + 3, w - 4, 2);
  ctx.fillStyle = colors.glint;
  ctx.fillRect(x + 4, y + 3, 4, 1);
  ctx.fillRect(x + 4, y + 4, 1, 1);

  // Content is centred in the body above the shade band.
  const centerY = y + Math.floor((h - 3) / 2);
  if (button.icon === 'pause') {
    const top = centerY - 4;
    const left = x + Math.floor(w / 2) - 4;
    ctx.fillStyle = HUD_DARK;
    ctx.fillRect(left - 1, top - 1, 4, 10);
    ctx.fillRect(left + 4, top - 1, 4, 10);
    ctx.fillStyle = HUD_LIGHT;
    ctx.fillRect(left, top, 2, 8);
    ctx.fillRect(left + 5, top, 2, 8);
  } else {
    const scale = h >= 20 ? LABEL_SCALE : 1;
    outlinedText(ctx, button.label, x + w / 2, centerY - Math.floor(5 * scale / 2) + 1, scale);
  }

  if (button.badgeCount > 0) {
    // The pause icon sits in the canvas corner, so its badge goes to the left;
    // menu buttons get the badge stuck on their top-right corner.
    if (button.compact) drawBadge(ctx, button.badgeCount, x - 2 - badgeWidth(button.badgeCount), y + 2);
    else drawBadge(ctx, button.badgeCount, x + w - badgeWidth(button.badgeCount) + 6, y - 7);
  }
}

const badgeWidth = (count) => Math.max(16, measurePixelText(String(count), 2) + 8);

// Red pill with a dark outline and a 2x count, sized to stay readable on touch screens.
function drawBadge(ctx, count, left, top) {
  const width = badgeWidth(count);
  const height = 16;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
  roundedRect(ctx, left + 1, top + 2, width, height);
  ctx.fillStyle = HUD_DARK;
  roundedRect(ctx, left, top, width, height);
  ctx.fillStyle = '#e95143';
  roundedRect(ctx, left + 1, top + 1, width - 2, height - 2);
  ctx.fillStyle = '#ff9b8d';
  ctx.fillRect(left + 3, top + 2, width - 6, 1);
  ctx.fillStyle = '#b8352b';
  ctx.fillRect(left + 3, top + height - 3, width - 6, 1);
  drawPixelText(ctx, String(count), left + width / 2, top + 3, { color: HUD_LIGHT, align: 'center', scale: 2, shadow: HUD_DARK });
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
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  for (const r of crossRects(1, 2, 2)) ctx.fillRect(...r);
  ctx.fillStyle = HUD_DARK;
  for (const r of crossRects(1)) ctx.fillRect(...r);
  ctx.fillStyle = 'rgba(28, 28, 28, 0.9)';
  for (const r of crossRects(0)) ctx.fillRect(...r);

  for (const control of DIRECTION_CONTROLS) {
    const pressed = heldDirections.has(control.direction);
    const { x, y, width: w, height: h } = control;
    if (pressed) {
      ctx.fillStyle = '#444444';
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
  ctx.fillStyle = '#000000';
  ctx.fillRect(DPAD.cx - 2, DPAD.cy - 2, 4, 4);
  ctx.fillStyle = 'rgba(255, 244, 214, 0.35)';
  ctx.fillRect(DPAD.cx - 2, DPAD.cy + 2, 4, 1);
  ctx.fillRect(DPAD.cx + 2, DPAD.cy - 2, 1, 5);
}
