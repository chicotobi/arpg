import { FIREBALL_SPEED } from './constants.js';

// Element upgrades chosen on level up. Each one can be taken at most MAX_UPGRADE_RANK times.
export const MAX_UPGRADE_RANK = 3;

const FIRE_UPGRADES = [
  { key: 'range', label: 'RANGE', describe: rank => `${Math.round(fireballLifetime(rank) * FIREBALL_SPEED)} PX` },
  { key: 'number', label: 'NUMBER', describe: rank => `${fireballCount(rank)} BALLS` },
  { key: 'cooldown', label: 'COOLDOWN', describe: rank => `${fireballCooldown(rank).toFixed(2)} S` },
  { key: 'damage', label: 'DAMAGE', describe: rank => `${fireballDamage(rank)} DMG` },
];

export const ELEMENTS = {
  fire: { label: 'FIRE', color: '#ff832e' },
  ice: { label: 'ICE', color: '#65dcff' },
  lightning: { label: 'LIGHTNING', color: '#ffe45c' },
};

const ICE_UPGRADES = [
  { key: 'chill', label: 'CHILL', describe: rank => `${iceChillDuration(rank).toFixed(1)} S SLOW` },
  { key: 'pierce', label: 'PIERCE', describe: rank => `${icePierce(rank)} EXTRA HITS` },
  { key: 'cooldown', label: 'COOLDOWN', describe: rank => `${iceCooldown(rank).toFixed(2)} S` },
  { key: 'frost', label: 'FROSTBITE', describe: rank => `${iceDamage(rank)} DMG ${rank ? `+${iceFrostbiteBonus(rank).toFixed(1)}X COLD` : 'BASE DAMAGE'}` },
];

const LIGHTNING_UPGRADES = [
  { key: 'range', label: 'ARC', describe: rank => `${lightningRange(rank)} PX` },
  { key: 'jumps', label: 'JUMPS', describe: rank => `${lightningJumps(rank)} EXTRA` },
  { key: 'cooldown', label: 'RECHARGE', describe: rank => `${lightningCooldown(rank).toFixed(2)} S` },
  { key: 'damage', label: 'VOLTAGE', describe: rank => `${lightningDamage(rank)} DMG` },
];

export function getUpgrades(element = 'fire') {
  if (element === 'ice') return ICE_UPGRADES;
  if (element === 'lightning') return LIGHTNING_UPGRADES;
  return FIRE_UPGRADES;
}

export function createUpgrades(element = 'fire') {
  if (element === 'ice') return { chill: 0, pierce: 0, cooldown: 0, frost: 0 };
  if (element === 'lightning') return { range: 0, jumps: 0, cooldown: 0, damage: 0 };
  return { range: 0, number: 0, cooldown: 0, damage: 0 };
}

// Lifetime scales range, since fireball speed stays constant.
export function fireballLifetime(rank) { return 0.8 * (1 + 0.35 * rank); }
export function fireballCount(rank) { return 1 + 2 * rank; }
export function fireballCooldown(rank) { return 0.5 - 0.1 * rank; }
export function fireballDamage(rank) { return 1 + Math.round(10/3 * rank) / 10; }
export function iceChillDuration(rank) { return 1.5 + 0.5 * rank; }
export function icePierce(rank) { return rank; }
export function iceCooldown(rank) { return 0.8 - 0.1 * rank; }
export function iceDamage(rank) { return Math.round((1.2 + 0.4 * rank) * 10) / 10; }
export function iceFrostbiteBonus(rank) { return 0.25 * rank; }
export function lightningRange(rank) { return 110 + 25 * rank; }
export function lightningJumps(rank) { return 1 + rank; }
export function lightningCooldown(rank) { return 1.2 - 0.15 * rank; }
export function lightningDamage(rank) { return 2 + rank; }

export function canUpgrade(upgrades, key) {
  return upgrades[key] < MAX_UPGRADE_RANK;
}

export function applyUpgrade(state, key) {
  if (state.skillPoints <= 0 || !canUpgrade(state.player.upgrades, key)) return false;
  state.player.upgrades[key]++;
  state.savedUpgrades = { ...state.player.upgrades };
  state.skillPoints--;
  return true;
}

// Layout of the choice overlay in screen coordinates; shared by drawing and hit testing.
export const CHOICE_LAYOUT = { x: 70, y: 58, width: 180, height: 22, gap: 4 };

export function choiceRect(index) {
  const { x, y, width, height, gap } = CHOICE_LAYOUT;
  return { x, y: y + index * (height + gap), width, height };
}

export function choiceAt(screenX, screenY) {
  return FIRE_UPGRADES.findIndex((_, index) => {
    const r = choiceRect(index);
    return screenX >= r.x && screenX < r.x + r.width && screenY >= r.y && screenY < r.y + r.height;
  });
}
