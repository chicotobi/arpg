import { castSpell, updateCombat } from './combat.js';
import { BOSS_STAGE, IS_PREVIEW } from './constants.js';
import { drawHud } from './hud.js';
import { createGameState, getScreen, MAX_PLAYER_LEVEL, resetRun, startStage } from './progression.js';
import { createInput } from './input.js';
import { ELEMENTS, applyUpgrade, choiceAt, createUpgrades, getUpgrades } from './upgrades.js';
import { drawWorld } from './world.js';
import { getCanvasButtons } from './ui.js';

const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const state = createGameState();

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
  if (state.paused) input.clear();
}

const input = createInput({
  canvas,
  getCamera: () => ({ x: state.cameraX, y: state.cameraY }),
  getState: () => state,
  canCast: () => getScreen(state) === 'game' && !state.heartContainer,
  canMove: () => getScreen(state) === 'game',
  isChoosing: () => state.skillPoints > 0 && state.upgradeOpen && !state.defeated,
  onChoose: ({ index, screenX, screenY }) => {
    const choice = index ?? choiceAt(screenX, screenY, state.element);
    const upgrades = getUpgrades(state.element);
    if (upgrades[choice]) applyUpgrade(state, upgrades[choice].key);
  },
  onCast: (x, y) => castSpell(state, x, y),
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
    if (state.ready && !state.element) return;
    state.ready = false;
    state.paused = false;
    state.nextLevelReady = false;
    state.runStarted = true;
    state.upgradeOpen = false;
    state.libraryOpen = false;
    input.clear();
  } else if (action === 'toggle-boss-jump') {
    if (IS_PREVIEW && state.ready && !state.element) state.jumpToBoss = !state.jumpToBoss;
  } else if (action.startsWith('choose-')) {
    const element = action.slice('choose-'.length);
    if (!state.ready || state.element || state.upgradeOpen || state.libraryOpen || !ELEMENTS[element]) return;
    state.element = element;
    state.player.element = element;
    state.player.upgrades = createUpgrades(element);
    if (IS_PREVIEW && state.jumpToBoss) {
      state.stage = BOSS_STAGE;
      state.player.level = MAX_PLAYER_LEVEL;
      state.player.xp = 0;
      state.skillPoints = MAX_PLAYER_LEVEL;
      state.player.maxHealth = 10;
      state.player.health = 10;
      startStage(state);
    }
    activateButton('resume');
  } else if (action === 'upgrade') {
    if ((state.ready && state.element) || state.paused) state.upgradeOpen = true;
  } else if (action === 'upgradeBack') {
    state.upgradeOpen = false;
  } else if (action === 'library') {
    const finalVictory = state.levelComplete && state.stage >= BOSS_STAGE && !state.defeated;
    if ((state.ready && state.element) || state.paused || finalVictory) state.libraryOpen = true;
  } else if (action === 'back') {
    state.libraryOpen = false;
  } else if (action === 'restart') {
    // A fresh run returns to the elemental choice screen.
    if (!state.runStarted || !(state.ready || state.paused)) return;
    reset(1);
  } else if (action === 'pause') {
    togglePause();
  } else if (action === 'action') {
    // levelComplete only happens after the boss: start a new run.
    if (state.levelComplete) reset(1);
    else if (state.defeated) reset(state.stage, { keepProgress: true });
  }
}

let lastLabelKey = '';
function updateCanvasLabel() {
  const key = `${getScreen(state)}:${state.element}:${state.nextLevelReady}:${state.runStarted}:${state.jumpToBoss}`;
  if (key === lastLabelKey) return;
  lastLabelKey = key;
  const actions = getCanvasButtons(state).map(({ label, ariaLabel }) => ariaLabel ?? label);
  const actionDescription = actions.length ? ` On-screen actions: ${actions.join(', ')}.` : '';
  const choiceDescription = state.ready && !state.element && !state.upgradeOpen && !state.libraryOpen ? ' Press 1, 2, or 3 to choose magic.' : '';
  const label = `Little Wizard.${actionDescription}${choiceDescription} Move with arrows or WASD; click or tap to cast. Touch movement controls are at the lower left. Press Enter to activate the main action, L for the monster library in menus, or Escape to pause or return.`;
  if (canvas.getAttribute('aria-label') !== label) canvas.setAttribute('aria-label', label);
}

function frame(now) {
  const dt = state.lastTime ? Math.min((now - state.lastTime) / 1000, 0.05) : 0;
  state.lastTime = now;
  updateCanvasLabel();
  updateCombat(state, dt, input.heldDirections);
  if (getScreen(state) === 'game' && !state.heartContainer) {
    const target = input.getCastTarget();
    if (target) castSpell(state, target.x + state.cameraX, target.y + state.cameraY);
  }
  if (getScreen(state) === 'game') drawWorld(ctx, state, state.world);
  drawHud(ctx, state, state.world, input.heldDirections);
  requestAnimationFrame(frame);
}

reset();
requestAnimationFrame(frame);
