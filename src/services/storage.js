import { clampAiLevel } from "../engine/constants.js";

export const STORAGE_KEY = "mahjong_academy_v1";

export const DEFAULT_SETTINGS = {
  withFlowers: true,
  showIndex: false,
  confirmDiscard: true,
  sound: true,
  speed: "normal",
  hintLevel: 2,
  aiLevel: 3
};

export const DEFAULT_STATS = {
  handsPlayed: 0,
  totalDiscards: 0,
  bestDiscards: 0,
  drillCorrect: 0,
  drillTotal: 0,
  drillStreak: 0
};

export function loadPersistedState(storage = globalThis.localStorage) {
  const settings = { ...DEFAULT_SETTINGS };
  const stats = { ...DEFAULT_STATS };
  try {
    const raw = storage?.getItem?.(STORAGE_KEY);
    if (!raw) return { settings, stats };
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object") {
      if (parsed.settings && typeof parsed.settings === "object") {
        Object.assign(settings, parsed.settings);
        settings.aiLevel = clampAiLevel(settings.aiLevel);
      }
      if (parsed.stats && typeof parsed.stats === "object") {
        Object.assign(stats, parsed.stats);
      }
    }
  } catch (_) {}
  return { settings, stats };
}

export function savePersistedState(settings, stats, storage = globalThis.localStorage) {
  try {
    storage?.setItem?.(STORAGE_KEY, JSON.stringify({ settings, stats }));
  } catch (_) {}
}
