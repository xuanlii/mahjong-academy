import { clampAiLevel } from "./engine/constants.js";
import { loadPersistedState, savePersistedState } from "./services/storage.js";
import { createAudioService } from "./services/audio.js";
import { createScheduler } from "./services/scheduler.js";
import { createStore } from "./state/store.js";
import { createGameController } from "./game/controller.js";
import { setDefaultShowIndex } from "./ui/tileSvg.js";
import { renderSoundIcon, renderHeaderControls, renderAiLevelSettingsUI } from "./ui/headerView.js";
import { showCallout, renderTable } from "./ui/tableView.js";
import { renderCoachPanels } from "./ui/coachView.js";
import { openResultModal, hideResultModal, renderResultTab } from "./ui/resultModalView.js";
import { loadDrillPuzzle, renderDrill } from "./ui/drillView.js";
import { renderReferenceDrawer } from "./ui/referenceView.js";
import { bindAppEvents } from "./ui/bindEvents.js";

// Composition root wiring domain engine, platform services, state store, controller & views
function bootstrap() {
  const persisted = loadPersistedState();
  const store = createStore(persisted);
  setDefaultShowIndex(store.settings.showIndex);

  const audio = createAudioService({ isEnabled: () => store.settings.sound });
  const scheduler = createScheduler();

  const saveStorage = () => savePersistedState(store.settings, store.stats);
  const syncTileRenderOptions = () => setDefaultShowIndex(store.settings.showIndex);

  let controller;

  const renderCoach = () => renderCoachPanels({
    store,
    controller,
    onSelectTile(tile) {
      const disp = controller.getDisplayHand0().tiles;
      const idx = disp.indexOf(tile);
      if (idx >= 0) {
        store.ui.selectedHandIndex = idx;
        store.ui.hoveredTile = tile;
        document.getElementById("mobile-coach-modal").classList.add("hidden");
        renderTableWithCoach();
        audio.playClack(1.15, 0.1);
      }
    },
    onSetHintLevel(lv) {
      setHintLevel(lv);
    }
  });

  const renderTableWithCoach = () => renderTable({ store, controller, onRenderCoach: renderCoach });

  const renderDrillView = () => renderDrill({
    store,
    audio,
    onSaveStorage: saveStorage,
    onLoadNext: loadDrill
  });

  const loadDrill = () => loadDrillPuzzle({ store, onRender: renderDrillView });

  const renderAll = () => {
    renderHeaderControls(store);
    if (store.ui.currentMode === "game") {
      renderTableWithCoach();
    } else {
      renderDrillView();
    }
  };

  function setHintLevel(lv) {
    store.settings.hintLevel = lv;
    saveStorage();
    renderHeaderControls(store);
    if (store.ui.currentMode === "game") renderTableWithCoach();
  }

  function setAiLevel(lv) {
    store.settings.aiLevel = clampAiLevel(lv);
    saveStorage();
    renderHeaderControls(store);
    renderAiLevelSettingsUI(store);
  }

  controller = createGameController({
    store,
    audio,
    scheduler,
    callbacks: {
      onRenderAll: renderAll,
      onCallout: (text, tone) => showCallout(scheduler, text, tone),
      onOpenResult: () => openResultModal({ store }),
      onHideResult: () => hideResultModal(),
      onSaveStorage: saveStorage
    }
  });

  const actions = {
    renderAll,
    renderTableWithCoach,
    renderCoach,
    renderResult: () => renderResultTab({ store }),
    renderReference: () => renderReferenceDrawer(store),
    renderSound: () => renderSoundIcon(store),
    renderAiSettings: () => renderAiLevelSettingsUI(store),
    setHintLevel,
    setAiLevel,
    saveStorage,
    syncTileRenderOptions,
    loadDrill
  };

  // Preserve global console/backwards-compatible helpers
  window.setHintLevel = setHintLevel;
  window.setAiLevel = setAiLevel;

  bindAppEvents({ store, controller, audio, actions });
  controller.startNewRound(true);
}

bootstrap();
