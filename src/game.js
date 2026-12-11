import { castFireball, updateCombat } from './combat.js';
import { drawHud } from './hud.js';
import { BOSS_STAGE, HEALTH_MAX } from './constants.js';
import { advanceLevel, createGameState, MAX_PLAYER_LEVEL, MAX_STAGE, resetRun, startStage } from './progression.js';
import { createInput } from './input.js';
import { MAX_UPGRADE_RANK, UPGRADES, applyUpgrade, choiceAt, createUpgrades } from './upgrades.js';
import { createWorld, drawWorld } from './world.js';
import { getCanvasButtons } from './ui.js';

const BOSS_TEST_HEART_UPGRADES = 7;
const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const state = createGameState();
const world = createWorld();

function reset(stage = state.stage, options) {
  resetRun(state, stage, options);
  input.clear();
}

function advance() {
  if (state.levelComplete && state.stage >= MAX_STAGE) {
    reset(1);
    return;
  }
  advanceLevel(state);
}

function jumpToBossStage() {
  state.stage = BOSS_STAGE;
  state.defeated = false;
  state.levelComplete = false;
  state.pendingUpgrades = 0;
  const upgrades = createUpgrades();
  for (const { key } of UPGRADES) upgrades[key] = MAX_UPGRADE_RANK;
  state.player.level = MAX_PLAYER_LEVEL;
  state.player.xp = 0;
  state.player.upgrades = upgrades;
  state.player.maxHealth = HEALTH_MAX + BOSS_TEST_HEART_UPGRADES;
  state.player.health = state.player.maxHealth;
  state.savedLevel = state.player.level;
  state.savedXp = state.player.xp;
  state.savedUpgrades = { ...upgrades };
  state.savedMaxHealth = state.player.maxHealth;
  startStage(state);
  input.clear();
}

function togglePause() {
  if (state.libraryOpen) {
    state.libraryOpen = false;
    return;
  }
  if (state.defeated || state.levelComplete || state.pendingUpgrades > 0) return;
  if (state.ready) return;
  state.paused = !state.paused;
}

const input = createInput({
  canvas,
  getCamera: () => ({ x: state.cameraX, y: state.cameraY }),
  getState: () => state,
  canCast: () => !state.defeated && !state.levelComplete && !state.ready && !state.paused && !state.libraryOpen && !state.heartContainer && state.pendingUpgrades === 0,
  canMove: () => !state.defeated && !state.levelComplete && !state.ready && !state.paused && !state.libraryOpen && state.pendingUpgrades === 0,
  isChoosing: () => state.pendingUpgrades > 0 && !state.defeated,
  onChoose: ({ index, screenX, screenY }) => {
    const choice = index ?? choiceAt(screenX, screenY);
    if (UPGRADES[choice]) applyUpgrade(state, UPGRADES[choice].key);
  },
  onCast: (x, y) => castFireball(state, x, y),
  onCheat: jumpToBossStage,
  onPause: togglePause,
  onAction: activateDefaultAction,
  onButton: activateButton,
});

function activateDefaultAction() {
  if (state.libraryOpen) activateButton('back');
  else if (state.ready || state.paused) activateButton('resume');
  else activateButton('action');
}

function activateButton(action) {
  if (action === 'resume') {
    if (!state.ready && !state.paused) return;
    state.ready = false;
    state.paused = false;
    state.libraryOpen = false;
    input.clear();
  } else if (action === 'library') {
    const finalVictory = state.levelComplete && state.stage >= MAX_STAGE && !state.defeated;
    if (state.ready || state.paused || finalVictory) state.libraryOpen = true;
  } else if (action === 'back') {
    state.libraryOpen = false;
  } else if (action === 'pause') {
    togglePause();
  } else if (action === 'action') {
    if (state.levelComplete) advance();
    else if (state.defeated) reset(state.stage, { preserveCounters: true });
  }
}

function updateCanvasLabel() {
  const actions = getCanvasButtons(state).map(({ label }) => label);
  const actionDescription = actions.length ? ` On-screen actions: ${actions.join(', ')}.` : '';
  const label = `Little Wizard.${actionDescription} Move with arrows or WASD; click or tap to cast. Touch movement controls are at the lower left. Press Enter to activate the main action, L for the monster library in menus, Escape to pause or return, or B for the boss-stage test.`;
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
