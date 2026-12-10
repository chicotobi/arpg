import { FIREBALL_SPEED } from './constants.js';

// Fireball upgrades chosen on level up. Each one can be taken at most MAX_UPGRADE_RANK times.
export const MAX_UPGRADE_RANK = 3;

export const UPGRADES = [
  { key: 'range', label: 'RANGE', describe: rank => `${Math.round(fireballLifetime(rank) * FIREBALL_SPEED)} PX` },
  { key: 'number', label: 'NUMBER', describe: rank => `${fireballCount(rank)} BALLS` },
  { key: 'cooldown', label: 'COOLDOWN', describe: rank => `${fireballCooldown(rank).toFixed(2)} S` },
  { key: 'damage', label: 'DAMAGE', describe: rank => `${fireballDamage(rank)} DMG` },
];

export function createUpgrades() {
  return { range: 0, number: 0, cooldown: 0, damage: 0 };
}

// Lifetime scales range, since fireball speed stays constant.
export function fireballLifetime(rank) { return 0.8 * (1 + 0.35 * rank); }
export function fireballCount(rank) { return 1 + 2 * rank; }
export function fireballCooldown(rank) { return 0.5 - 0.1 * rank; }
export function fireballDamage(rank) { return 1 + Math.round(10/3 * rank) / 10; }

export function canUpgrade(upgrades, key) {
  return upgrades[key] < MAX_UPGRADE_RANK;
}

export function anyUpgradeLeft(upgrades) {
  return UPGRADES.some(({ key }) => canUpgrade(upgrades, key));
}

export function applyUpgrade(state, key) {
  if (state.pendingUpgrades <= 0 || !canUpgrade(state.player.upgrades, key)) return false;
  state.player.upgrades[key]++;
  state.savedUpgrades = { ...state.player.upgrades };
  state.pendingUpgrades = anyUpgradeLeft(state.player.upgrades) ? state.pendingUpgrades - 1 : 0;
  return true;
}

// Layout of the choice overlay in screen coordinates; shared by drawing and hit testing.
export const CHOICE_LAYOUT = { x: 70, y: 58, width: 180, height: 22, gap: 4 };

export function choiceRect(index) {
  const { x, y, width, height, gap } = CHOICE_LAYOUT;
  return { x, y: y + index * (height + gap), width, height };
}

export function choiceAt(screenX, screenY) {
  return UPGRADES.findIndex((_, index) => {
    const r = choiceRect(index);
    return screenX >= r.x && screenX < r.x + r.width && screenY >= r.y && screenY < r.y + r.height;
  });
}
