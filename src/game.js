import { castFireball, updateCombat } from './combat.js';
import { drawHud } from './hud.js';
import { BOSS_STAGE, HEALTH_MAX } from './constants.js';
import { advanceLevel, createGameState, MAX_PLAYER_LEVEL, MAX_STAGE, resetRun, startStage } from './progression.js';
import { createInput } from './input.js';
import { MAX_UPGRADE_RANK, UPGRADES, applyUpgrade, choiceAt, createUpgrades } from './upgrades.js';
import { createWorld, drawWorld } from './world.js';

const BOSS_TEST_HEART_UPGRADES = 7;
const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const state = createGameState();
const world = createWorld();
const again = document.querySelector('#again');
const readyButton = document.querySelector('#ready');
const libraryButton = document.querySelector('#library-link');
const libraryBackButton = document.querySelector('#library-back');
const pauseButton = document.querySelector('#pause');

function reset(stage = state.stage) {
  resetRun(state, stage);
  input.clear();
  again.textContent = 'PLAY AGAIN';
  again.style.display = 'none';
}

function advance() {
  if (state.levelComplete && state.stage >= MAX_STAGE) {
    reset(1);
    return;
  }
  if (advanceLevel(state) && !state.levelComplete && !state.defeated) again.style.display = 'none';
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
  again.style.display = 'none';
}

function togglePause() {
  if (state.defeated || state.levelComplete || state.pendingUpgrades > 0) return;
  if (state.libraryOpen) {
    state.libraryOpen = false;
    return;
  }
  if (state.ready) return;
  state.paused = !state.paused;
}

const input = createInput({
  canvas,
  getCamera: () => ({ x: state.cameraX, y: state.cameraY }),
  canCast: () => !state.defeated && !state.levelComplete && !state.ready && !state.paused && !state.libraryOpen && !state.heartContainer && state.pendingUpgrades === 0,
  isChoosing: () => state.pendingUpgrades > 0 && !state.defeated,
  onChoose: ({ index, screenX, screenY }) => {
    const choice = index ?? choiceAt(screenX, screenY);
    if (UPGRADES[choice]) applyUpgrade(state, UPGRADES[choice].key);
  },
  onCast: (x, y) => castFireball(state, x, y),
  onCheat: jumpToBossStage,
  onPause: togglePause,
  onAction: () => {
    if (state.libraryOpen) return;
    if (state.levelComplete) advance();
    else if (state.defeated) reset();
  },
});

readyButton.addEventListener('click', () => {
  if (!state.ready && !state.paused) return;
  state.ready = false;
  state.paused = false;
  state.libraryOpen = false;
  input.clear();
});

libraryButton.addEventListener('click', () => {
  const finalVictory = state.levelComplete && state.stage >= MAX_STAGE && !state.defeated;
  if ((state.ready || state.paused) || finalVictory) state.libraryOpen = true;
});

libraryBackButton.addEventListener('click', () => {
  state.libraryOpen = false;
});

pauseButton.addEventListener('click', togglePause);

again.addEventListener('click', () => {
  if (state.levelComplete) advance();
  else reset();
});

function syncActionButton() {
  if (state.libraryOpen) {
    again.style.display = 'none';
  } else if (state.defeated) {
    again.textContent = 'PLAY AGAIN';
    again.style.display = 'block';
  } else if (state.levelComplete && state.stage >= MAX_STAGE) {
    again.textContent = 'RESTART GAME';
    again.style.display = 'block';
  } else if (state.levelComplete) {
    again.textContent = 'NEXT LEVEL';
    again.style.display = 'block';
  }
}

function syncMenuButtons() {
  const menuOpen = state.ready || state.paused;
  const canOpenMenu = menuOpen && !state.defeated && !state.levelComplete && state.pendingUpgrades === 0;
  const finalVictory = state.levelComplete && state.stage >= MAX_STAGE && !state.defeated;
  const canOpenLibrary = canOpenMenu || finalVictory;
  readyButton.textContent = state.ready ? 'READY' : 'RESUME';
  readyButton.style.display = canOpenMenu && !state.libraryOpen ? 'block' : 'none';
  libraryButton.style.display = canOpenLibrary && !state.libraryOpen ? 'block' : 'none';
  libraryBackButton.style.display = canOpenLibrary && state.libraryOpen ? 'block' : 'none';
  pauseButton.style.display = !menuOpen && !state.libraryOpen && !state.defeated && !state.levelComplete && state.pendingUpgrades === 0
    ? 'block'
    : 'none';
}

function frame(now) {
  const dt = state.lastTime ? Math.min((now - state.lastTime) / 1000, 0.05) : 0;
  state.lastTime = now;
  updateCombat(state, dt, input.heldDirections);
  syncActionButton();
  syncMenuButtons();
  drawWorld(ctx, state, world);
  drawHud(ctx, state, world);
  requestAnimationFrame(frame);
}

reset();
requestAnimationFrame(frame);
