import { getAiLevelMeta, clampAiLevel } from "../engine/constants.js";

export function renderSoundIcon(store) {
  const svg = store.settings.sound
    ? `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><path d="M15.54 8.46a5 5 0 0 1 0 7.07"></path><path d="M19.07 4.93a10 10 0 0 1 0 14.14"></path></svg>`
    : `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"></polygon><line x1="23" y1="9" x2="17" y2="15"></line><line x1="17" y1="9" x2="23" y2="15"></line></svg>`;
  const el = document.getElementById("sound-icon");
  if (el) el.innerHTML = svg;
  const elm = document.getElementById("sound-icon-mobile");
  if (elm) elm.innerHTML = svg;
}

export function renderHeaderControls(store) {
  const { settings, ui } = store;
  const currentMode = ui.currentMode;
  const mg = document.getElementById("mode-game-btn");
  const md = document.getElementById("mode-drill-btn");
  const activeCls = "bg-[var(--card,#FAF6EE)] text-[var(--foreground,#1F2421)] shadow-sm";
  const idleCls = "text-[var(--muted-foreground,#5F665F)] hover:text-[var(--foreground,#1F2421)]";
  mg.className = `px-2 sm:px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${currentMode === "game" ? activeCls : idleCls}`;
  md.className = `px-2 sm:px-3 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${currentMode === "drill" ? activeCls : idleCls}`;

  document.querySelectorAll(".hint-btn").forEach(btn => {
    const lv = Number(btn.dataset.hint);
    const isAct = lv === settings.hintLevel;
    btn.className = `hint-btn px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-md text-xs font-medium transition-all whitespace-nowrap ${
      isAct ? "bg-[#204B3D] text-[#FAF6EE] shadow-sm" : "text-[var(--muted-foreground,#5F665F)] hover:text-[var(--foreground,#1F2421)]"
    }`;
    btn.setAttribute("aria-checked", isAct ? "true" : "false");
  });

  document.getElementById("view-game").classList.toggle("hidden", currentMode !== "game");
  document.getElementById("view-drill").classList.toggle("hidden", currentMode !== "drill");

  const aiMeta = getAiLevelMeta(settings.aiLevel);
  const hAiLabel = document.getElementById("header-ai-level-label");
  if (hAiLabel) hAiLabel.textContent = `對手 ${aiMeta.short}`;
  const hAiName = document.getElementById("header-ai-level-name");
  if (hAiName) hAiName.textContent = aiMeta.name;
  const hAiDot = document.getElementById("header-ai-dot");
  if (hAiDot) hAiDot.style.backgroundColor = aiMeta.dot;
  const mAiLabel = document.getElementById("mobile-ai-level-label");
  if (mAiLabel) mAiLabel.textContent = `AI ${aiMeta.short}`;
  const mAiDot = document.getElementById("mobile-ai-dot");
  if (mAiDot) mAiDot.style.backgroundColor = aiMeta.dot;

  renderSoundIcon(store);
}

export function renderAiLevelSettingsUI(store) {
  const lv = clampAiLevel(store.settings.aiLevel);
  const meta = getAiLevelMeta(lv);
  const badge = document.getElementById("settings-ai-badge");
  if (badge) {
    badge.innerHTML = `<span class="inline-block w-1.5 h-1.5 rounded-full mr-1.5 align-middle" style="background:${meta.dot};"></span>${meta.label}`;
  }
  const desc = document.getElementById("settings-ai-desc");
  if (desc) desc.textContent = `${meta.badge}：${meta.desc}`;
  document.querySelectorAll(".ai-lv-btn").forEach(btn => {
    const isAct = Number(btn.dataset.aiLevel) === lv;
    btn.className = `ai-lv-btn py-1.5 px-1 rounded-md text-xs font-medium transition-all flex flex-col items-center leading-tight ${
      isAct ? "bg-[#204B3D] text-[#FAF6EE] shadow-sm" : "text-[var(--muted-foreground,#5F665F)] hover:text-[var(--foreground,#1F2421)] hover:bg-[var(--content,#ECE5D7)]/60"
    }`;
    btn.setAttribute("aria-checked", isAct ? "true" : "false");
  });
}
