import { TILE_NAMES } from "../engine/constants.js";
import { analyzeDiscards17, shantenLabel } from "../engine/analyzer.js";
import { CLASSIC_DRILLS, generateRandomDrillPuzzle } from "../engine/drills.js";
import { renderTileHTML } from "./tileSvg.js";
import { buildHandGroupsHTML, renderMiniUkeireRow } from "./coachView.js";

export function loadDrillPuzzle({ store, onRender }) {
  const drillState = store.drill;
  if (drillState.category === "classic") {
    drillState.puzzle = CLASSIC_DRILLS[drillState.classicIdx % CLASSIC_DRILLS.length];
    drillState.classicIdx++;
  } else if (drillState.category === "random") {
    drillState.puzzle = generateRandomDrillPuzzle();
  } else {
    if (Math.random() < 0.55) {
      drillState.puzzle = CLASSIC_DRILLS[drillState.classicIdx % CLASSIC_DRILLS.length];
      drillState.classicIdx++;
    } else {
      drillState.puzzle = generateRandomDrillPuzzle();
    }
  }
  drillState.selectedIdx = null;
  drillState.answered = false;
  drillState.chosenTile = null;
  if (onRender) onRender();
}

export function renderDrill({ store, audio, onSaveStorage, onLoadNext }) {
  const drillState = store.drill;
  const stats = store.stats;
  if (!drillState.puzzle) {
    loadDrillPuzzle({ store, onRender: () => renderDrill({ store, audio, onSaveStorage, onLoadNext }) });
    return;
  }

  document.getElementById("drill-streak").textContent = stats.drillStreak;
  document.getElementById("drill-score").textContent = `${stats.drillCorrect}/${stats.drillTotal}`;
  document.querySelectorAll(".drill-cat-btn").forEach(btn => {
    const act = btn.dataset.drillCat === drillState.category;
    btn.className = `drill-cat-btn px-2.5 py-1 rounded-md text-xs font-medium transition-colors ${
      act ? "bg-[var(--card,#FAF6EE)] shadow-sm text-[var(--foreground,#1F2421)]" : "text-[var(--muted-foreground,#5F665F)]"
    }`;
  });

  const p = drillState.puzzle;
  const analysis = analyzeDiscards17(p.tiles, [], null, 0);
  const stage = document.getElementById("drill-stage");

  let feedbackHTML = "";
  if (drillState.answered && drillState.chosenTile !== null) {
    const chosen = analysis.candidates.find(c => c.tile === drillState.chosenTile) || analysis.best;
    const isBest = chosen.tier === "best";
    const top5 = analysis.candidates.slice(0, 5);
    const bestDet = analysis.best.detail;
    const chosenDet = chosen.detail;

    feedbackHTML = `
      <div class="space-y-4 pt-2 border-t border-[var(--border,#DDD3C2)]">
        <div class="p-4 rounded-xl border ${isBest ? "bg-[#EAF3EE] border-[#1A6848]/35 text-[#144732]" : "bg-[#FDF6E7] border-[#C29D53]/45 text-[#4C3A16]"} flex flex-wrap items-center justify-between gap-3">
          <div class="space-y-1 min-w-0 flex-1">
            <div class="text-sm font-bold">${isBest ? "回答正確！正是最佳解" : chosen.tier === "good" ? "不錯的選擇（接近最佳解）" : "這題有更寬的牌效選擇"}</div>
            <p class="text-xs leading-relaxed">
              你切了「${TILE_NAMES[chosen.tile]}」（${shantenLabel(chosen.shanten)}・${chosen.totalUkeire} 張進張）；最佳解是「${TILE_NAMES[analysis.best.tile]}」（${shantenLabel(analysis.best.shanten)}・${analysis.best.totalUkeire} 張進張）。
            </p>
          </div>
          <button type="button" id="drill-next-btn" class="px-4 py-2 rounded-lg bg-[#204B3D] hover:bg-[#183B30] text-[#FAF6EE] text-xs sm:text-sm font-medium shrink-0">下一題</button>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-[240px_minmax(0,1fr)] gap-3">
          <div class="p-3.5 rounded-xl bg-[var(--content,#ECE5D7)]/70 border border-[var(--border,#DDD3C2)] space-y-2">
            <div class="text-xs font-bold text-[var(--foreground,#1F2421)]">本題手牌結構拆解</div>
            ${buildHandGroupsHTML(analysis.detailedStructure)}
          </div>

          <div class="p-3.5 rounded-xl bg-[var(--card,#FAF6EE)] border border-[var(--border,#DDD3C2)] space-y-2.5 text-xs leading-relaxed">
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <span class="font-bold text-sm text-[#145137]">導師詳解：為什麼該打「${TILE_NAMES[analysis.best.tile]}」？</span>
              ${bestDet ? `<span class="px-2 py-0.5 rounded-full bg-[#EAF3EE] text-[#145137] font-medium">${bestDet.roleTag}</span>` : ""}
            </div>
            ${bestDet ? bestDet.bullets.filter(b => b.label !== "局勢與防守").map(b => `
              <div><strong class="text-[#145137]">${b.label}：</strong>${b.text}</div>
            `).join("") : `<p>${analysis.best.reason}</p>`}
            ${!isBest && chosenDet ? `
              <div class="p-2.5 rounded-lg bg-[#FAECE9]/65 border border-[#B73728]/20 space-y-1.5">
                <div><strong class="text-[#8B271C]">你的選擇「${TILE_NAMES[chosen.tile]}」差異：</strong>${chosenDet.compareText}</div>
                ${chosenDet.lostUkeire && chosenDet.lostUkeire.length > 0 ? renderMiniUkeireRow(chosenDet.lostUkeire, 6, "lost") : ""}
              </div>
            ` : ""}
            ${p.lesson || bestDet?.principle ? `
              <div class="pt-2 border-t border-[var(--border,#DDD3C2)] text-[var(--muted-foreground,#5F665F)]">
                <strong class="text-[var(--foreground,#1F2421)]">核心觀念：</strong>${p.lesson || bestDet.principle}
              </div>
            ` : ""}
          </div>
        </div>

        <div class="space-y-1.5">
          <div class="text-xs font-bold text-[var(--muted-foreground,#5F665F)]">前 5 名候選牌效排行與原因比較</div>
          <div class="divide-y divide-[var(--border,#DDD3C2)] border border-[var(--border,#DDD3C2)] rounded-xl overflow-hidden">
            ${top5.map((c, idx) => `
              <div class="p-3 sm:px-4 space-y-1.5 ${c.tile === drillState.chosenTile ? "bg-[var(--content,#ECE5D7)]/70" : "bg-[var(--card,#FAF6EE)]"}">
                <div class="flex flex-wrap items-center justify-between gap-3">
                  <div class="flex items-center gap-2.5 min-w-0">
                    <span class="w-5 h-5 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 ${idx === 0 ? "bg-[#C29D53] text-[#1F2421]" : "bg-[var(--content,#ECE5D7)]"}">${idx + 1}</span>
                    ${renderTileHTML(c.tile, { size: "sm", flat: true })}
                    <div class="min-w-0">
                      <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="text-xs sm:text-sm font-bold">${TILE_NAMES[c.tile]}</span>
                        ${c.shortTag ? `<span class="px-1.5 py-0.5 rounded bg-[var(--content,#ECE5D7)] text-xs font-medium">${c.shortTag}</span>` : ""}
                        ${c.tile === drillState.chosenTile ? `<span class="text-xs font-bold text-[#204B3D]">（你的選擇）</span>` : ""}
                      </div>
                      <div class="text-xs text-[var(--muted-foreground,#5F665F)]">切後 ${shantenLabel(c.shanten)}・進張 ${c.totalUkeire} 張（${c.totalKinds} 種）</div>
                    </div>
                  </div>
                  <div class="flex flex-wrap gap-1 items-center">
                    ${c.ukeire.slice(0, 7).map(u => `
                      <div class="flex flex-col items-center">
                        ${renderTileHTML(u.tile, { size: "xs", flat: true })}
                        <span class="text-xs font-mono leading-none mt-0.5 text-[var(--muted-foreground,#5F665F)]">${u.remaining}</span>
                      </div>
                    `).join("")}
                    ${c.ukeire.length > 7 ? `<span class="text-xs text-[var(--muted-foreground,#5F665F)] ml-0.5 self-center">+${c.ukeire.length - 7}種</span>` : ""}
                  </div>
                </div>
                ${c.detail ? `<div class="text-xs text-[var(--muted-foreground,#5F665F)] pl-7 leading-relaxed">${c.detail.compareText}</div>` : ""}
              </div>
            `).join("")}
          </div>
        </div>
      </div>
    `;
  } else {
    feedbackHTML = `
      <div class="flex items-center justify-between gap-3 text-xs text-[var(--muted-foreground,#5F665F)]">
        <span>小提示：${p.tip}</span>
        <button type="button" id="drill-skip-btn" class="px-3 py-1 rounded-lg border border-[var(--border,#DDD3C2)] hover:bg-[var(--content,#ECE5D7)] shrink-0">換一題</button>
      </div>
    `;
  }

  stage.innerHTML = `
    <div class="flex items-center justify-between flex-wrap gap-2">
      <div class="flex items-center gap-2">
        <span class="px-2 py-0.5 rounded-full bg-[#204B3D] text-[#FAF6EE] text-xs font-medium">${p.tag}</span>
        <h3 class="mj-font-serif font-bold text-base sm:text-lg">${p.title}</h3>
      </div>
      <span class="text-xs font-medium text-[var(--muted-foreground,#5F665F)]">當前局面：${shantenLabel(analysis.shantenBefore)}（假設無副露、無外露牌）</span>
    </div>

    <div class="mj-table-scope">
      <div class="mj-wood-frame rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5">
        <div class="mj-felt-surface rounded-lg sm:rounded-xl px-2 py-6 sm:px-4 sm:py-9 sm:overflow-x-auto mj-scroll">
          <div class="mj-hand-rack">
            ${p.tiles.map(t => renderTileHTML(t, {
              size: "hand",
              selected: drillState.answered && t === analysis.best.tile,
              badge: drillState.answered && t === analysis.best.tile ? "最佳" : "",
              badgeTone: "gold",
              disabled: drillState.answered,
              dataAttr: `data-drill-tile="${t}"`
            })).join("")}
          </div>
        </div>
      </div>
    </div>

    ${feedbackHTML}
  `;

  // Bind drill clicks
  if (!drillState.answered) {
    stage.querySelectorAll("[data-drill-tile]").forEach(btn => {
      btn.onclick = () => {
        const t = Number(btn.dataset.drillTile);
        drillState.answered = true;
        drillState.chosenTile = t;
        const chosen = analysis.candidates.find(c => c.tile === t);
        stats.drillTotal++;
        if (chosen && chosen.tier === "best") {
          stats.drillCorrect++;
          stats.drillStreak++;
          audio.playChime([523.25, 659.25], 0.06);
        } else {
          stats.drillStreak = 0;
          audio.playClack(0.85, 0.2);
        }
        onSaveStorage();
        renderDrill({ store, audio, onSaveStorage, onLoadNext });
      };
    });
    const skip = document.getElementById("drill-skip-btn");
    if (skip) skip.onclick = onLoadNext;
  } else {
    const next = document.getElementById("drill-next-btn");
    if (next) next.onclick = onLoadNext;
  }
}
