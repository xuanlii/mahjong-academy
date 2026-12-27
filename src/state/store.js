import { DEFAULT_SETTINGS, DEFAULT_STATS } from "../services/storage.js";

export function createInitialMatchState() {
  return {
    scores: [10000, 10000, 10000, 10000],
    dealerSeat: 0,
    roundWind: 0, // 0:東 1:南 2:西 3:北
    dealerStreak: 0,
    handNumber: 1
  };
}

export function createInitialUiState() {
  return {
    currentMode: "game", // "game" | "drill"
    activeRefTab: "basics",
    activeResTab: "summary",
    hoveredTile: null,
    selectedHandIndex: null,
    showChiPicker: false,
    cachedAnalysis: null,
    lastFeedback: null // feedback on player's latest discard
  };
}

export function createInitialDrillState() {
  return {
    category: "all",
    classicIdx: 0,
    puzzle: null,
    selectedIdx: null,
    answered: false,
    chosenTile: null
  };
}

export function createStore(initialData = {}) {
  const store = {
    settings: { ...DEFAULT_SETTINGS, ...(initialData.settings || {}) },
    stats: { ...DEFAULT_STATS, ...(initialData.stats || {}) },
    match: createInitialMatchState(),
    game: null,
    ui: createInitialUiState(),
    drill: createInitialDrillState(),

    resetStats() {
      this.stats = { ...DEFAULT_STATS };
    },

    resetMatch() {
      this.match = createInitialMatchState();
    },

    resetRoundUi() {
      this.ui.selectedHandIndex = null;
      this.ui.hoveredTile = null;
      this.ui.showChiPicker = false;
      this.ui.cachedAnalysis = null;
      this.ui.lastFeedback = null;
    }
  };

  return store;
}
