import { castFireball, updateCombat } from './combat.js';
import { drawHud } from './hud.js';
import { createGameState, MAX_STAGE, resetRun } from './progression.js';
import { createInput } from './input.js';
import { UPGRADES, applyUpgrade, choiceAt } from './upgrades.js';
import { createWorld, drawWorld } from './world.js';
import { getCanvasButtons } from './ui.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const state = createGameState();
const world = createWorld();

function reset(stage = state.stage, options) {
  resetRun(state, stage, options);
  input.clear();
}

function togglePause() {
  if (state.libraryOpen) {
    state.libraryOpen = false;
    return;
  }
  if (state.defeated || state.levelComplete) return;
  if (state.upgradeOpen) {
    state.upgradeOpen = false;
    return;
  }
  if (state.ready) return;
  state.paused = !state.paused;
}

const input = createInput({
  canvas,
  getCamera: () => ({ x: state.cameraX, y: state.cameraY }),
  getState: () => state,
  canCast: () => !state.defeated && !state.levelComplete && !state.ready && !state.paused && !state.libraryOpen && !state.heartContainer,
  canMove: () => !state.defeated && !state.levelComplete && !state.ready && !state.paused && !state.libraryOpen,
  isChoosing: () => state.skillPoints > 0 && state.upgradeOpen && !state.defeated,
  onChoose: ({ index, screenX, screenY }) => {
    const choice = index ?? choiceAt(screenX, screenY);
    if (UPGRADES[choice]) applyUpgrade(state, UPGRADES[choice].key);
  },
  onCast: (x, y) => castFireball(state, x, y),
  onPause: togglePause,
  onAction: activateDefaultAction,
  onButton: activateButton,
});

function activateDefaultAction() {
  if (state.upgradeOpen) activateButton('upgradeBack');
  else if (state.libraryOpen) activateButton('back');
  else if (state.ready || state.paused) activateButton('resume');
  else activateButton('action');
}

function activateButton(action) {
  if (action === 'resume') {
    if (!state.ready && !state.paused) return;
    state.ready = false;
    state.paused = false;
    state.nextLevelReady = false;
    state.runStarted = true;
    state.upgradeOpen = false;
    state.libraryOpen = false;
    input.clear();
  } else if (action === 'upgrade') {
    if (state.ready || state.paused) state.upgradeOpen = true;
  } else if (action === 'upgradeBack') {
    state.upgradeOpen = false;
  } else if (action === 'library') {
    const finalVictory = state.levelComplete && state.stage >= MAX_STAGE && !state.defeated;
    if (state.ready || state.paused || finalVictory) state.libraryOpen = true;
  } else if (action === 'back') {
    state.libraryOpen = false;
  } else if (action === 'restart') {
    // New run from stage 1, straight into the game.
    if (!state.runStarted || !(state.ready || state.paused)) return;
    reset(1);
    activateButton('resume');
  } else if (action === 'pause') {
    togglePause();
  } else if (action === 'action') {
    // levelComplete only happens after the boss: start a new run.
    if (state.levelComplete) reset(1);
    else if (state.defeated) reset(state.stage, { keepProgress: true });
  }
}

function updateCanvasLabel() {
  const actions = getCanvasButtons(state).map(({ label, ariaLabel }) => ariaLabel ?? label);
  const actionDescription = actions.length ? ` On-screen actions: ${actions.join(', ')}.` : '';
  const label = `Little Wizard.${actionDescription} Move with arrows or WASD; click or tap to cast. Touch movement controls are at the lower left. Press Enter to activate the main action, L for the monster library in menus, or Escape to pause or return.`;
  if (canvas.getAttribute('aria-label') !== label) canvas.setAttribute('aria-label', label);
}

function frame(now) {
  const dt = state.lastTime ? Math.min((now - state.lastTime) / 1000, 0.05) : 0;
  state.lastTime = now;
  updateCanvasLabel();
  updateCombat(state, dt, input.heldDirections);
  drawWorld(ctx, state, world);
  drawHud(ctx, state, world, input.heldDirections);
  requestAnimationFrame(frame);
}

reset();
requestAnimationFrame(frame);
