// Element upgrades chosen on level up. Each one can be taken at most MAX_UPGRADE_RANK times.
export const MAX_UPGRADE_RANK = 3;

const FIRE_UPGRADES = [
  { key: 'range', label: 'RANGE', describe: rank => `${fireballRange(rank)} PX` },
  { key: 'number', label: 'NUMBER', describe: rank => `${fireballCount(rank)} BALLS` },
  { key: 'cooldown', label: 'COOLDOWN', describe: rank => `${fireballCooldown(rank).toFixed(2)} S` },
  { key: 'damage', label: 'DAMAGE', describe: rank => `${fireballDamage(rank)} DMG` },
];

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

export const ELEMENTS = {
  fire: { label: 'FIRE', color: '#ff832e', upgrades: FIRE_UPGRADES },
  ice: { label: 'ICE', color: '#65dcff', upgrades: ICE_UPGRADES },
  lightning: { label: 'LIGHTNING', color: '#ffe45c', upgrades: LIGHTNING_UPGRADES },
};

export const ELEMENT_KEYS = Object.keys(ELEMENTS);

export function getUpgrades(element) {
  return ELEMENTS[element].upgrades;
}

export function createUpgrades(element) {
  return Object.fromEntries(getUpgrades(element).map(({ key }) => [key, 0]));
}

export function fireballRange(rank) { return 116 + 40 * rank; }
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

export function getSpellStats(element, u) {
  if (element === 'fire') {
    return { count: fireballCount(u.number), speed: 145, damage: fireballDamage(u.damage), range: fireballRange(u.range), cooldown: fireballCooldown(u.cooldown) };
  }
  if (element === 'ice') {
    return { count: 1, speed: 125, damage: iceDamage(u.frost), range: 120, cooldown: iceCooldown(u.cooldown), hitsRemaining: icePierce(u.pierce) + 1, hitEnemies: true, chillDuration: iceChillDuration(u.chill) };
  }
  return { count: 1, speed: 200, damage: lightningDamage(u.damage), range: lightningRange(u.range), cooldown: lightningCooldown(u.cooldown), jumps: lightningJumps(u.jumps) };
}

export function canUpgrade(upgrades, key) {
  return upgrades[key] < MAX_UPGRADE_RANK;
}

export function applyUpgrade(state, key) {
  if (state.skillPoints <= 0 || !canUpgrade(state.player.upgrades, key)) return false;
  state.player.upgrades[key]++;
  state.skillPoints--;
  return true;
}

// Layout of the choice overlay in screen coordinates; shared by drawing and hit testing.
export const CHOICE_LAYOUT = { x: 70, y: 58, width: 180, height: 22, gap: 4 };

export function choiceRect(index) {
  const { x, y, width, height, gap } = CHOICE_LAYOUT;
  return { x, y: y + index * (height + gap), width, height };
}

export function choiceAt(screenX, screenY, element) {
  return getUpgrades(element).findIndex((_, index) => {
    const r = choiceRect(index);
    return screenX >= r.x && screenX < r.x + r.width && screenY >= r.y && screenY < r.y + r.height;
  });
}
