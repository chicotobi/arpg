import { castFireball, updateCombat } from './combat.js';
import { drawHud } from './hud.js';
import { advanceLevel, createGameState, resetRun } from './progression.js';
import { createInput } from './input.js';
import { UPGRADES, applyUpgrade, choiceAt } from './upgrades.js';
import { createWorld, drawWorld } from './world.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const state = createGameState();
const world = createWorld();
const again = document.querySelector('#again');

function reset() {
  resetRun(state);
  input.clear();
  again.textContent = 'PLAY AGAIN';
  again.style.display = 'none';
}

function advance() {
  if (advanceLevel(state) && !state.levelComplete && !state.defeated) again.style.display = 'none';
}

const input = createInput({
  canvas,
  getCamera: () => ({ x: state.cameraX, y: state.cameraY }),
  canCast: () => !state.defeated && !state.levelComplete && !state.heartContainer && state.pendingUpgrades === 0,
  isChoosing: () => state.pendingUpgrades > 0 && !state.defeated,
  onChoose: ({ index, screenX, screenY }) => {
    const choice = index ?? choiceAt(screenX, screenY);
    if (UPGRADES[choice]) applyUpgrade(state, UPGRADES[choice].key);
  },
  onCast: (x, y) => castFireball(state, x, y),
  onAction: () => {
    if (state.levelComplete) advance();
    else if (state.defeated) reset();
  },
});

again.addEventListener('click', () => {
  if (state.levelComplete) advance();
  else reset();
});

function syncActionButton() {
  if (state.defeated) {
    again.textContent = 'PLAY AGAIN';
    again.style.display = 'block';
  } else if (state.levelComplete) {
    again.textContent = 'NEXT LEVEL';
    again.style.display = 'block';
  }
}

function frame(now) {
  const dt = state.lastTime ? Math.min((now - state.lastTime) / 1000, 0.05) : 0;
  state.lastTime = now;
  updateCombat(state, dt, input.heldDirections);
  syncActionButton();
  drawWorld(ctx, state, world);
  drawHud(ctx, state, world);
  requestAnimationFrame(frame);
}

reset();
requestAnimationFrame(frame);
