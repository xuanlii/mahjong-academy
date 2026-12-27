import { highlightMatchingTableTiles } from "./tableView.js";

export function bindAppEvents({ store, controller, audio, actions }) {
  document.getElementById("mode-game-btn").onclick = () => {
    store.ui.currentMode = "game";
    actions.renderAll();
  };
  document.getElementById("mode-drill-btn").onclick = () => {
    store.ui.currentMode = "drill";
    actions.renderAll();
  };

  document.querySelectorAll(".hint-btn").forEach(btn => {
    btn.onclick = () => actions.setHintLevel(Number(btn.dataset.hint));
  });

  document.querySelectorAll(".ai-lv-btn").forEach(btn => {
    btn.onclick = () => actions.setAiLevel(Number(btn.dataset.aiLevel));
  });

  // Player hand delegation (hover highlights identical river tiles; click selects or discards)
  const handEl = document.getElementById("player-hand");
  handEl.addEventListener("mouseover", e => {
    const btn = e.target.closest("[data-tile]");
    if (!btn) return;
    const t = Number(btn.dataset.tile);
    if (store.ui.hoveredTile !== t) {
      store.ui.hoveredTile = t;
      highlightMatchingTableTiles(t);
    }
  });
  handEl.addEventListener("mouseleave", () => {
    const disp = store.game ? controller.getDisplayHand0().tiles : [];
    store.ui.hoveredTile = store.ui.selectedHandIndex !== null ? (disp[store.ui.selectedHandIndex] ?? null) : null;
    highlightMatchingTableTiles(store.ui.hoveredTile);
  });
  handEl.addEventListener("click", e => {
    const btn = e.target.closest("[data-hand-idx]");
    const game = store.game;
    if (!btn || !game || game.phase !== "discard" || game.turnSeat !== 0) return;
    const idx = Number(btn.dataset.handIdx);
    const disp = controller.getDisplayHand0().tiles;
    const tile = disp[idx];
    if (tile === undefined) return;

    if (!store.settings.confirmDiscard) {
      controller.playerDiscard(tile);
      return;
    }
    if (store.ui.selectedHandIndex === idx) {
      controller.playerDiscard(tile);
    } else {
      store.ui.selectedHandIndex = idx;
      store.ui.hoveredTile = tile;
      audio.playClack(1.22, 0.1);
      actions.renderTableWithCoach();
    }
  });

  // Keyboard shortcuts: Enter discards selected tile; Escape clears selection/modals
  document.addEventListener("keydown", e => {
    const game = store.game;
    if (e.key === "Escape") {
      store.ui.selectedHandIndex = null;
      document.getElementById("reference-drawer").classList.add("hidden");
      document.getElementById("settings-modal").classList.add("hidden");
      document.getElementById("mobile-coach-modal").classList.add("hidden");
      if (store.ui.currentMode === "game" && game?.phase !== "over") actions.renderTableWithCoach();
    } else if (
      e.key === "Enter" &&
      store.ui.currentMode === "game" &&
      game?.phase === "discard" &&
      game.turnSeat === 0 &&
      store.ui.selectedHandIndex !== null
    ) {
      const disp = controller.getDisplayHand0().tiles;
      if (disp[store.ui.selectedHandIndex] !== undefined) {
        controller.playerDiscard(disp[store.ui.selectedHandIndex]);
      }
    }
  });

  // Quick Reference Drawer
  const openRef = () => {
    actions.renderReference();
    document.getElementById("reference-drawer").classList.remove("hidden");
  };
  document.getElementById("btn-reference").onclick = openRef;
  document.getElementById("btn-reference-mobile").onclick = openRef;
  document.getElementById("reference-close").onclick = () => document.getElementById("reference-drawer").classList.add("hidden");
  document.getElementById("reference-backdrop").onclick = () => document.getElementById("reference-drawer").classList.add("hidden");
  document.querySelectorAll(".ref-tab-btn").forEach(btn => {
    btn.onclick = () => {
      store.ui.activeRefTab = btn.dataset.refTab;
      actions.renderReference();
    };
  });

  // Mobile Coach Drawer
  document.getElementById("mobile-coach-strip").onclick = () => {
    actions.renderCoach();
    document.getElementById("mobile-coach-modal").classList.remove("hidden");
  };
  document.getElementById("mobile-coach-close").onclick = () => document.getElementById("mobile-coach-modal").classList.add("hidden");
  document.getElementById("mobile-coach-backdrop").onclick = () => document.getElementById("mobile-coach-modal").classList.add("hidden");

  // Sound Toggle (desktop & mobile)
  const toggleSound = () => {
    store.settings.sound = !store.settings.sound;
    actions.saveStorage();
    actions.renderSound();
    if (store.settings.sound) audio.playClack(1.1, 0.16);
  };
  document.getElementById("btn-sound").onclick = toggleSound;
  const btnSoundMob = document.getElementById("btn-sound-mobile");
  if (btnSoundMob) btnSoundMob.onclick = toggleSound;

  // Settings Modal
  const openSettings = () => {
    actions.renderAiSettings();
    document.getElementById("opt-flowers").checked = store.settings.withFlowers;
    document.getElementById("opt-index").checked = store.settings.showIndex;
    document.getElementById("opt-confirm-discard").checked = store.settings.confirmDiscard;
    document.getElementById("opt-sound").checked = store.settings.sound;
    document.getElementById("opt-speed").value = store.settings.speed;
    document.getElementById("settings-modal").classList.remove("hidden");
  };
  document.getElementById("btn-settings").onclick = openSettings;
  const btnAiLevel = document.getElementById("btn-ai-level");
  if (btnAiLevel) btnAiLevel.onclick = openSettings;
  const btnAiLevelMob = document.getElementById("btn-ai-level-mobile");
  if (btnAiLevelMob) btnAiLevelMob.onclick = openSettings;
  const closeSettings = () => document.getElementById("settings-modal").classList.add("hidden");
  document.getElementById("settings-close").onclick = closeSettings;
  document.getElementById("settings-done").onclick = closeSettings;
  document.getElementById("settings-backdrop").onclick = closeSettings;

  document.getElementById("opt-flowers").onchange = e => { store.settings.withFlowers = e.target.checked; actions.saveStorage(); };
  document.getElementById("opt-index").onchange = e => {
    store.settings.showIndex = e.target.checked;
    actions.syncTileRenderOptions();
    actions.saveStorage();
    actions.renderAll();
  };
  document.getElementById("opt-confirm-discard").onchange = e => { store.settings.confirmDiscard = e.target.checked; actions.saveStorage(); actions.renderTableWithCoach(); };
  document.getElementById("opt-sound").onchange = e => { store.settings.sound = e.target.checked; actions.saveStorage(); actions.renderSound(); };
  document.getElementById("opt-speed").onchange = e => { store.settings.speed = e.target.value; actions.saveStorage(); };
  document.getElementById("btn-reset-stats").onclick = () => {
    store.resetStats();
    actions.saveStorage();
    actions.renderAll();
  };

  // New Game
  document.getElementById("btn-new-game").onclick = () => {
    store.ui.currentMode = "game";
    controller.startNewRound(true);
  };

  // Result Modal tabs + next round
  document.querySelectorAll(".res-tab-btn").forEach(btn => {
    btn.onclick = () => {
      store.ui.activeResTab = btn.dataset.resTab;
      actions.renderResult();
    };
  });
  document.getElementById("btn-next-round").onclick = () => controller.goToNextRound();

  // Drill category switcher
  document.querySelectorAll(".drill-cat-btn").forEach(btn => {
    btn.onclick = () => {
      store.drill.category = btn.dataset.drillCat;
      actions.loadDrill();
    };
  });
}
