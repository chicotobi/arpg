import { BOSS_STAGE, IS_PREVIEW } from './constants.js';
import { ELEMENT_KEYS } from './upgrades.js';

const STORAGE_KEY = IS_PREVIEW ? 'little-wizard:preview:v1' : 'little-wizard:v1';

function readStorage() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStorage(data) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota or private-browsing errors.
  }
}

function sanitizeRecord(record) {
  if (!record || typeof record !== 'object') return null;
  const stage = Number(record.stage);
  const time = Number(record.time);
  const monsters = Number(record.monsters);
  const deaths = Number(record.deaths);
  if (![stage, time, monsters, deaths].every(Number.isFinite)) return null;
  return {
    cleared: Boolean(record.cleared),
    stage: Math.max(1, Math.min(BOSS_STAGE, Math.floor(stage))),
    time: Math.max(0, time),
    monsters: Math.max(0, Math.floor(monsters)),
    deaths: Math.max(0, Math.floor(deaths)),
  };
}

export function loadProgress() {
  const data = readStorage();
  const discoveredMonsters = new Set(
    Array.isArray(data.discoveredMonsters)
      ? data.discoveredMonsters.filter(n => Number.isInteger(n) && n >= 1 && n <= BOSS_STAGE)
      : [],
  );
  const highscores = {};
  if (data.highscores && typeof data.highscores === 'object') {
    for (const element of ELEMENT_KEYS) {
      const clean = sanitizeRecord(data.highscores[element]);
      if (clean) highscores[element] = clean;
    }
  }
  return { discoveredMonsters, highscores };
}

export function saveDiscoveredMonsters(discoveredMonsters) {
  const data = readStorage();
  data.discoveredMonsters = Array.from(discoveredMonsters).sort((a, b) => a - b);
  writeStorage(data);
}

export function isBetterRun(candidate, current) {
  if (!current) return true;
  if (candidate.cleared !== current.cleared) return candidate.cleared;
  if (candidate.cleared) {
    if (candidate.deaths !== current.deaths) return candidate.deaths < current.deaths;
    if (candidate.time !== current.time) return candidate.time < current.time;
    return candidate.monsters > current.monsters;
  }
  if (candidate.stage !== current.stage) return candidate.stage > current.stage;
  if (candidate.monsters !== current.monsters) return candidate.monsters > current.monsters;
  if (candidate.deaths !== current.deaths) return candidate.deaths < current.deaths;
  return candidate.time < current.time;
}

export function recordRunHighscore(state, { cleared = false } = {}) {
  if (!state.element || state.jumpToBoss) return { isNewBest: false, record: state.highscores?.[state.element] ?? null };
  const candidate = {
    cleared,
    stage: cleared ? BOSS_STAGE : state.stage,
    time: Math.round(state.runTime * 10) / 10,
    monsters: state.score,
    deaths: state.deaths,
  };
  const current = state.highscores[state.element] ?? null;
  if (!isBetterRun(candidate, current)) return { isNewBest: false, record: current };
  state.highscores[state.element] = candidate;
  const data = readStorage();
  data.highscores = { ...(data.highscores ?? {}), [state.element]: candidate };
  writeStorage(data);
  return { isNewBest: true, record: candidate };
}
