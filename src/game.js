import { castFireball, updateCombat } from './combat.js';
import { drawHud } from './hud.js';
import { BOSS_STAGE, HEALTH_MAX, VIEW_HEIGHT } from './constants.js';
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
const bossTestButton = document.querySelector('#boss-test');

function reset() {
  resetRun(state);
  input.clear();
  again.textContent = 'PLAY AGAIN';
  again.style.display = 'none';
}

function advance() {
  if (state.levelComplete && state.stage >= MAX_STAGE) {
    reset();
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
  onCheat: jumpToBossStage,
  onAction: () => {
    if (state.levelComplete) advance();
    else if (state.defeated) reset();
  },
});

again.addEventListener('click', () => {
  if (state.levelComplete) advance();
  else reset();
});

function positionBossTestButton() {
  const bounds = canvas.getBoundingClientRect();
  bossTestButton.style.left = `${Math.round(bounds.right - 54)}px`;
  bossTestButton.style.top = `${Math.round(bounds.top + bounds.height * 36 / VIEW_HEIGHT)}px`;
}

bossTestButton.addEventListener('click', jumpToBossStage);
window.addEventListener('resize', positionBossTestButton);
window.addEventListener('orientationchange', positionBossTestButton);
positionBossTestButton();

function syncActionButton() {
  if (state.defeated || (state.levelComplete && state.stage >= MAX_STAGE)) {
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
