import { TILE_NAMES, TILE_SHORT } from "../engine/constants.js";
import { formatUkeireSummary } from "../engine/tiles.js";
import { shantenLabel } from "../engine/analyzer.js";
import { renderTileHTML } from "./tileSvg.js";

export function buildHandGroupsHTML(det) {
  if (!det) return "";
  const meldItems = det.melds.map(m => `${m.label}${m.open ? "(副)" : ""}`);
  const pairItems = det.pairs.map(p => p.label);
  const taatsuItems = det.taatsu.map(t => `${t.label}(${t.kind === "ryanmen" ? "兩面" : t.kind === "kanchan" ? "嵌張" : "邊張"})`);
  const singleItems = det.singles.map(t => TILE_NAMES[t]);
  const rows = [
    ["面子", meldItems.length ? meldItems.join("、") : "尚無"],
    ["搭子", taatsuItems.length ? taatsuItems.join("、") : "尚無"],
    ["對子", pairItems.length ? pairItems.join("、") : "尚無"],
    ["孤張", singleItems.length ? singleItems.join("、") : "無"]
  ];
  return `
    <div class="space-y-1 text-xs">
      ${rows.map(([k, v]) => `
        <div class="flex items-start gap-2">
          <span class="px-1.5 py-0.5 rounded bg-[var(--card,#FAF6EE)] border border-[var(--border,#DDD3C2)] text-[var(--muted-foreground,#5F665F)] font-bold shrink-0 leading-none mt-0.5">${k}</span>
          <span class="leading-relaxed text-[var(--foreground,#1F2421)]/90 break-words min-w-0">${v}</span>
        </div>
      `).join("")}
    </div>
  `;
}

export function renderMiniUkeireRow(list, max = 6, tone = "neutral") {
  if (!list || list.length === 0) return "";
  const numCls = tone === "lost" ? "text-[#B73728]" : "text-[var(--muted-foreground,#5F665F)]";
  return `
    <div class="flex flex-wrap gap-1.5 items-center">
      ${list.slice(0, max).map(u => `
        <div class="flex flex-col items-center gap-0.5">
          ${renderTileHTML(u.tile, { size: "xs", flat: true })}
          <span class="text-xs font-mono leading-none ${numCls}">${u.remaining}</span>
        </div>
      `).join("")}
      ${list.length > max ? `<span class="text-xs self-center text-[var(--muted-foreground,#5F665F)]">+${list.length - max}種</span>` : ""}
    </div>
  `;
}

export function buildCoachMarkup(store, controller, hideHeading = false) {
  const { game, settings, stats, ui } = store;
  if (!game) return "";
  const lv = settings.hintLevel;
  const lastFeedback = ui.lastFeedback;
  const cachedAnalysis = ui.cachedAnalysis;
  const selectedHandIndex = ui.selectedHandIndex;
  const acc = stats.totalDiscards > 0 ? Math.round((stats.bestDiscards / stats.totalDiscards) * 100) : 0;
  const roundBest = game.roundLog.filter(x => x.rating === "best").length;
  const roundAcc = game.roundLog.length > 0 ? Math.round((roundBest / game.roundLog.length) * 100) : 100;

  // Lv.0 minimal focus mode
  if (lv === 0) {
    return `
      <div class="space-y-3">
        <div class="flex items-center justify-between">
          <h2 class="mj-font-serif font-bold text-base">專注實戰模式</h2>
          <span class="px-2 py-0.5 rounded-full bg-[var(--content,#ECE5D7)] text-xs font-medium">Lv.0 已關閉</span>
        </div>
        <p class="text-xs leading-relaxed text-[var(--muted-foreground,#5F665F)]">
          對局中隱藏所有電腦提示，適合自我測驗。本局結束後仍可打開「關鍵覆盤分析」檢視每一手的詳細原因與最佳解。
        </p>
        <div class="pt-3 border-t border-[var(--border,#DDD3C2)] flex items-center justify-between text-xs">
          <span class="text-[var(--muted-foreground,#5F665F)]">本局牌效一致率</span>
          <strong class="font-mono tabular-nums">${game.roundLog.length ? roundAcc + "%" : "—"}</strong>
        </div>
        <div class="flex items-center justify-between text-xs">
          <span class="text-[var(--muted-foreground,#5F665F)]">歷史累計一致率</span>
          <strong class="font-mono tabular-nums">${stats.totalDiscards ? acc + "%" : "—"}</strong>
        </div>
        <button type="button" data-set-hint="2" class="w-full py-2 rounded-lg bg-[#204B3D] text-[#FAF6EE] text-xs font-medium hover:bg-[#183B30] transition-colors">
          開啟 Lv.2 進階提示
        </button>
      </div>
    `;
  }

  const p0 = game.players[0];
  const analysis = cachedAnalysis;
  const curShanten = analysis?.mode === "17" ? analysis.data.shantenBefore : (analysis?.data?.shanten ?? 4);
  const struct = analysis?.data?.structure || { melds: 0, pairs: 0, taatsu: 0, singles: 0 };
  const totalMelds = p0.melds.length + struct.melds;

  const parts = [];

  // Header + Shanten Badge
  const shantenTone = curShanten <= 0 ? "bg-[#B73728] text-[#FAF6EE]" : curShanten === 1 ? "bg-[#C29D53] text-[#1F2421]" : "bg-[#204B3D] text-[#FAF6EE]";
  parts.push(`
    <div class="flex items-center justify-between gap-2">
      <div>
        ${hideHeading ? "" : `<h2 class="mj-font-serif font-bold text-base tracking-wide">電腦小幫手</h2>`}
        <p class="text-xs text-[var(--muted-foreground,#5F665F)]">提示等級：Lv.${lv} ${lv === 1 ? "輕量" : lv === 2 ? "進階" : "手把手教學"}</p>
      </div>
      <span class="px-2.5 py-1 rounded-full text-xs font-bold shrink-0 ${shantenTone}">${shantenLabel(curShanten)}</span>
    </div>
  `);

  // Tenpai Waits if waiting (shown in Lv.1+)
  if (analysis?.mode !== "17" && analysis?.data?.shanten === 0 && analysis.data.waits.length > 0) {
    parts.push(`
      <div class="p-3 rounded-xl bg-[#FDF6E7] border border-[#C29D53]/50 text-[#1F2421] space-y-2">
        <div class="flex items-center justify-between text-xs font-bold">
          <span class="text-[#8C6622]">目前聽牌（剩餘可胡張數）</span>
          <span class="font-mono">${analysis.data.totalWaitCount} 張</span>
        </div>
        <div class="flex flex-wrap gap-1.5">
          ${analysis.data.waits.map(w => `
            <div class="flex flex-col items-center gap-0.5">
              ${renderTileHTML(w.tile, { size: "xs", flat: true })}
              <span class="text-xs font-mono leading-none ${w.remaining === 0 ? "text-[#B73728]" : "text-[#1A6848]"}">${w.remaining}</span>
            </div>
          `).join("")}
        </div>
      </div>
    `);
  }

  // Last-turn feedback (Lv.1 shows notable mistakes with lost tiles; Lv.3 always shows full lesson)
  if (lastFeedback) {
    const showFb = lv >= 3 || (lv === 1 && (lastFeedback.rating === "mistake" || lastFeedback.ukeireDiff >= 4));
    if (showFb) {
      const toneCls = lastFeedback.rating === "best"
        ? "bg-[#EAF3EE] border-[#1A6848]/30 text-[#163B2C]"
        : lastFeedback.rating === "good"
        ? "bg-[#F8F3E6] border-[#C29D53]/40 text-[#4D3B16]"
        : "bg-[#FAECE9] border-[#B73728]/35 text-[#661E16]";
      const label = lastFeedback.rating === "best" ? "上一手：最佳解" :
                    lastFeedback.rating === "good" ? "上一手：良好" :
                    lastFeedback.rating === "mistake" ? "上一手：退向聽" : "上一手：可再優化";
      const lostTxt = lastFeedback.lostUkeire && lastFeedback.lostUkeire.length > 0
        ? `流失進張：${formatUkeireSummary(lastFeedback.lostUkeire, 4)}。`
        : "";
      parts.push(`
        <div class="p-2.5 rounded-xl border text-xs space-y-1.5 ${toneCls}">
          <div class="flex items-center justify-between font-bold gap-2">
            <span>${label}</span>
            <span class="font-mono shrink-0">${TILE_SHORT[lastFeedback.chosenTile]}${lastFeedback.chosenTile !== lastFeedback.bestTile ? ` → 推薦 ${TILE_SHORT[lastFeedback.bestTile]}` : ""}</span>
          </div>
          <p class="leading-relaxed opacity-95">
            ${lastFeedback.chosenTile === lastFeedback.bestTile
              ? `精準選出「${TILE_NAMES[lastFeedback.chosenTile]}」（${lastFeedback.chosen.shortTag || "最寬解"}），維持 ${lastFeedback.chosen.totalUkeire} 張有效進張。`
              : `你的打法進張 ${lastFeedback.chosen.totalUkeire} 張；若切「${TILE_NAMES[lastFeedback.bestTile]}」則有 ${lastFeedback.best.totalUkeire} 張。${lostTxt}${lastFeedback.best.reason}`}
          </p>
          ${lv >= 3 && lastFeedback.best.detail?.principle ? `<div class="pt-1 border-t border-current/15 opacity-90"><strong>口訣：</strong>${lastFeedback.best.detail.principle}</div>` : ""}
        </div>
      `);
    }
  }

  // Lv.2+ Structure count tiles
  if (lv >= 2) {
    parts.push(`
      <div class="grid grid-cols-4 gap-1.5 text-center">
        <div class="p-2 rounded-lg bg-[var(--content,#ECE5D7)]">
          <div class="text-xs text-[var(--muted-foreground,#5F665F)]">面子</div>
          <div class="font-bold font-mono text-sm mt-0.5">${totalMelds}/5</div>
        </div>
        <div class="p-2 rounded-lg bg-[var(--content,#ECE5D7)]">
          <div class="text-xs text-[var(--muted-foreground,#5F665F)]">搭子</div>
          <div class="font-bold font-mono text-sm mt-0.5">${struct.taatsu}</div>
        </div>
        <div class="p-2 rounded-lg bg-[var(--content,#ECE5D7)]">
          <div class="text-xs text-[var(--muted-foreground,#5F665F)]">對子</div>
          <div class="font-bold font-mono text-sm mt-0.5">${struct.pairs}</div>
        </div>
        <div class="p-2 rounded-lg bg-[var(--content,#ECE5D7)]">
          <div class="text-xs text-[var(--muted-foreground,#5F665F)]">孤張</div>
          <div class="font-bold font-mono text-sm mt-0.5">${struct.singles}</div>
        </div>
      </div>
    `);
  }

  // Lv.3 Step 1: Concrete hand group breakdown
  if (lv >= 3 && analysis?.data?.detailedStructure) {
    parts.push(`
      <div class="p-3 rounded-xl bg-[var(--content,#ECE5D7)]/70 border border-[var(--border,#DDD3C2)] space-y-2">
        <div class="text-xs font-bold text-[var(--foreground,#1F2421)]">步驟一：目前手牌拆解</div>
        ${buildHandGroupsHTML(analysis.data.detailedStructure)}
      </div>
    `);
  }

  // Claim recommendation with structured trade-offs
  if (lv >= 2 && game.phase === "claim" && analysis?.callHint) {
    const ch = analysis.callHint;
    parts.push(`
      <div class="p-3 rounded-xl border border-[#C29D53]/50 bg-[#FDF8EC] text-[#1F2421] space-y-2">
        <div class="text-xs font-bold text-[#8C6622]">鳴牌決策建議</div>
        <div class="text-sm font-bold">${ch.label}</div>
        <p class="text-xs leading-relaxed text-[#4C4942]">${ch.reason}</p>
        ${ch.details && ch.details.length > 0 ? `
          <div class="pt-1.5 border-t border-[#C29D53]/25 space-y-1 text-xs text-[#4C4942]">
            ${ch.details.map(d => `<div><strong class="text-[#1F2421]">${d.label}：</strong>${d.text}</div>`).join("")}
          </div>
        ` : ""}
      </div>
    `);
  }

  // Lv.2+ Selected Tile Live Inspection + Detailed "Why Discard This?" + Top 3
  if (lv >= 2 && analysis?.mode === "17") {
    const disp = controller.getDisplayHand0().tiles;
    const selTile = selectedHandIndex !== null ? disp[selectedHandIndex] : null;
    const inspectItem = selTile !== null
      ? analysis.data.candidates.find(c => c.tile === selTile)
      : analysis.data.best;

    if (inspectItem) {
      const isSelectedBest = inspectItem.tile === analysis.data.best.tile;
      const safeTone = inspectItem.safety.tone === "safe" ? "bg-[#EAF3EE] text-[#1A6848]" :
                       inspectItem.safety.tone === "warn" ? "bg-[#FAECE9] text-[#B73728]" :
                       "bg-[var(--content,#ECE5D7)] text-[var(--muted-foreground,#5F665F)]";
      const det = inspectItem.detail;
      const isComparingNonBest = !isSelectedBest;
      const lv2Bullets = det ? det.bullets.filter(b =>
        b.label === "牌張定位" || b.label === "牌效與留牌" || (isComparingNonBest && b.label === "與其他手對比")
      ) : [];

      parts.push(`
        <div class="pt-2 border-t border-[var(--border,#DDD3C2)] space-y-2.5">
          <div class="flex items-center justify-between gap-2">
            <div class="flex items-center gap-2 min-w-0">
              ${renderTileHTML(inspectItem.tile, { size: "sm", flat: true })}
              <div class="min-w-0">
                <div class="text-xs font-bold truncate">${selTile !== null ? "已選取分析" : "導師首選推薦"}：${TILE_NAMES[inspectItem.tile]}</div>
                <div class="text-xs text-[var(--muted-foreground,#5F665F)]">切後 ${shantenLabel(inspectItem.shanten)}・進張 <strong class="text-[var(--foreground,#1F2421)]">${inspectItem.totalUkeire}</strong> 張</div>
              </div>
            </div>
            <span class="px-2 py-0.5 rounded-full text-xs font-medium shrink-0 ${safeTone}">${inspectItem.safety.label}</span>
          </div>

          ${det ? `
            <div class="p-3 rounded-xl border ${isSelectedBest ? "bg-[#EAF3EE]/60 border-[#1A6848]/25" : "bg-[#FDF6E7]/85 border-[#C29D53]/40"} space-y-2">
              <div class="flex items-center justify-between gap-1.5 flex-wrap">
                <span class="text-xs font-bold ${isSelectedBest ? "text-[#145137]" : "text-[#7A571A]"}">${lv >= 3 ? `步驟二：為什麼打「${TILE_NAMES[inspectItem.tile]}」` : `為什麼打「${TILE_NAMES[inspectItem.tile]}」`}</span>
                <span class="px-1.5 py-0.5 rounded bg-[var(--card,#FAF6EE)] border border-[var(--border,#DDD3C2)] text-xs font-medium text-[var(--foreground,#1F2421)]">${det.roleTag}</span>
              </div>
              <div class="text-xs font-bold leading-snug text-[var(--foreground,#1F2421)]">${det.headline}</div>
              <div class="space-y-1.5 text-xs leading-relaxed text-[var(--foreground,#1F2421)]/90">
                ${(lv >= 3 ? det.bullets : lv2Bullets).map(b => `
                  <div>
                    <strong class="${isSelectedBest ? "text-[#145137]" : "text-[#7A571A]"}">${b.label}：</strong>${b.text}
                  </div>
                `).join("")}
              </div>
              ${isComparingNonBest && det.lostUkeire && det.lostUkeire.length > 0 ? `
                <div class="pt-1.5 border-t border-[#C29D53]/25 space-y-1">
                  <div class="text-xs font-bold text-[#B73728]">相較最佳解「${TILE_NAMES[analysis.data.best.tile]}」流失的進張：</div>
                  ${renderMiniUkeireRow(det.lostUkeire, 6, "lost")}
                </div>
              ` : ""}
              ${lv >= 3 && det.principle ? `
                <div class="pt-1.5 border-t border-current/15 text-xs leading-relaxed text-[var(--muted-foreground,#5F665F)]">
                  <strong class="text-[var(--foreground,#1F2421)]">牌理口訣：</strong>${det.principle}
                </div>
              ` : ""}
            </div>
          ` : ""}

          ${inspectItem.ukeire.length > 0 ? `
            <div>
              <div class="text-xs text-[var(--muted-foreground,#5F665F)] mb-1">有效進張牌（下方數字為剩餘張數）</div>
              ${renderMiniUkeireRow(inspectItem.ukeire, 10, "neutral")}
            </div>
          ` : `<div class="text-xs text-[var(--muted-foreground,#5F665F)]">切後暫無可立即降低向聽的牌張。</div>`}
        </div>
      `);
    }

    // Top 3 Candidates list with short reason tag
    const top3 = analysis.data.candidates.slice(0, 3);
    parts.push(`
      <div class="pt-2 border-t border-[var(--border,#DDD3C2)] space-y-1.5">
        <div class="text-xs font-bold text-[var(--muted-foreground,#5F665F)]">推薦前三名出牌（點擊檢視原因）</div>
        ${top3.map((c, idx) => {
          const isSel = selTile === c.tile;
          return `
            <button type="button" data-pick-tile="${c.tile}" class="coach-pick-btn w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl border transition-colors text-left ${
              isSel ? "border-[#C29D53] bg-[#FDF6E7] text-[#1F2421]" : "border-[var(--border,#DDD3C2)] hover:bg-[var(--content,#ECE5D7)]/70"
            }">
              <div class="flex items-center gap-2 min-w-0">
                <span class="w-4 h-4 rounded-full text-xs font-bold inline-flex items-center justify-center shrink-0 ${idx === 0 ? "bg-[#C29D53] text-[#1F2421]" : "bg-[var(--content,#ECE5D7)] text-[var(--muted-foreground,#5F665F)]"}">${idx + 1}</span>
                ${renderTileHTML(c.tile, { size: "xs", flat: true })}
                <div class="min-w-0">
                  <div class="text-xs font-bold truncate">${TILE_NAMES[c.tile]}</div>
                  <div class="text-xs opacity-80 truncate">${c.shortTag || c.safety.label}</div>
                </div>
              </div>
              <div class="text-right shrink-0">
                <div class="text-xs font-bold font-mono tabular-nums">${c.totalUkeire} 張</div>
                <div class="text-xs opacity-70">${shantenLabel(c.shanten)}</div>
              </div>
            </button>
          `;
        }).join("")}
      </div>
    `);
  } else if (lv === 1) {
    parts.push(`
      <p class="text-xs leading-relaxed text-[var(--muted-foreground,#5F665F)]">
        輕量模式僅顯示向聽數與重大失誤提醒，培養獨立思考的閱讀牌河能力。需要更詳細的「為什麼打這張」解析與手牌拆解時，可隨時切換至 Lv.2 或 Lv.3。
      </p>
    `);
  }

  // Bottom Learning Metrics
  parts.push(`
    <div class="pt-3 border-t border-[var(--border,#DDD3C2)] space-y-2 text-xs">
      <div class="flex items-center justify-between">
        <span class="text-[var(--muted-foreground,#5F665F)]">本局牌效一致率</span>
        <strong class="font-mono tabular-nums">${game.roundLog.length ? roundAcc + "% (" + roundBest + "/" + game.roundLog.length + ")" : "尚未出牌"}</strong>
      </div>
      <div class="flex items-center justify-between">
        <span class="text-[var(--muted-foreground,#5F665F)]">累計總一致率</span>
        <strong class="font-mono tabular-nums">${stats.totalDiscards ? acc + "% (" + stats.bestDiscards + "/" + stats.totalDiscards + ")" : "尚無紀錄"}</strong>
      </div>
    </div>
  `);

  return parts.join("");
}

export function renderCoachPanels({ store, controller, onSelectTile, onSetHintLevel }) {
  const { game, settings, ui } = store;
  const cachedAnalysis = ui.cachedAnalysis;
  const lastFeedback = ui.lastFeedback;
  const selectedHandIndex = ui.selectedHandIndex;

  const desk = document.getElementById("coach-panel-content");
  const mob = document.getElementById("mobile-coach-content");
  if (desk) desk.innerHTML = buildCoachMarkup(store, controller, false);
  if (mob) mob.innerHTML = buildCoachMarkup(store, controller, true);

  // Update sticky 2-line mobile mini-coach bar
  const shBadge = document.getElementById("mobile-coach-shanten");
  const titleEl = document.getElementById("mobile-coach-title");
  const reasonEl = document.getElementById("mobile-coach-reason");
  if (shBadge && titleEl && game) {
    const s = cachedAnalysis?.mode === "17" ? cachedAnalysis.data.shantenBefore : (cachedAnalysis?.data?.shanten ?? 4);
    shBadge.textContent = shantenLabel(s);
    if (settings.hintLevel === 0) {
      titleEl.textContent = "專注模式（提示已關閉）";
      if (reasonEl) { reasonEl.textContent = ""; reasonEl.classList.add("hidden"); }
    } else if (cachedAnalysis?.mode === "17") {
      if (settings.hintLevel === 1) {
        titleEl.textContent = "輕量模式：點開查看向聽明細";
        if (reasonEl) {
          if (lastFeedback && (lastFeedback.rating === "mistake" || lastFeedback.ukeireDiff >= 4)) {
            reasonEl.textContent = `上一手建議改切「${TILE_NAMES[lastFeedback.bestTile]}」（少 ${lastFeedback.ukeireDiff} 張進張）`;
            reasonEl.classList.remove("hidden");
          } else {
            reasonEl.textContent = ""; reasonEl.classList.add("hidden");
          }
        }
      } else {
        const disp = controller.getDisplayHand0().tiles;
        const selTile = selectedHandIndex !== null ? disp[selectedHandIndex] : null;
        const item = selTile !== null
          ? cachedAnalysis.data.candidates.find(c => c.tile === selTile)
          : cachedAnalysis.data.best;
        if (item) {
          const isBest = item.tile === cachedAnalysis.data.best.tile;
          titleEl.textContent = selTile !== null
            ? `選中「${TILE_NAMES[item.tile]}」・${isBest ? "最佳解" : item.shortTag}`
            : `推薦打「${TILE_NAMES[item.tile]}」・${item.totalUkeire} 張進張`;
          if (reasonEl) {
            const det = item.detail;
            if (!isBest && det?.lostUkeire?.length > 0) {
              reasonEl.textContent = `比「${TILE_NAMES[cachedAnalysis.data.best.tile]}」少：${formatUkeireSummary(det.lostUkeire, 4)}`;
            } else {
              reasonEl.textContent = det ? det.headline : item.reason;
            }
            reasonEl.classList.remove("hidden");
          }
        }
      }
    } else if (game.phase === "claim" && game.pendingClaim) {
      titleEl.textContent = game.pendingClaim.callHint.label;
      if (reasonEl) {
        reasonEl.textContent = settings.hintLevel >= 2 ? game.pendingClaim.callHint.reason : "";
        reasonEl.classList.toggle("hidden", settings.hintLevel < 2);
      }
    } else {
      titleEl.textContent = `${game.players[game.turnSeat].name} 思考出牌中⋯`;
      if (reasonEl) {
        if (lastFeedback && settings.hintLevel >= 3) {
          reasonEl.textContent = lastFeedback.chosenTile === lastFeedback.bestTile
            ? `上一手「${TILE_NAMES[lastFeedback.chosenTile]}」為最佳解（${lastFeedback.chosen.totalUkeire} 張進張）`
            : `上一手可改打「${TILE_NAMES[lastFeedback.bestTile]}」（多 ${lastFeedback.ukeireDiff} 張進張）`;
          reasonEl.classList.remove("hidden");
        } else {
          reasonEl.textContent = ""; reasonEl.classList.add("hidden");
        }
      }
    }
  }

  // Bind candidate quick-pick clicks & declarative hint-level button (replaces inline onclick)
  document.querySelectorAll(".coach-pick-btn").forEach(btn => {
    btn.onclick = () => {
      if (onSelectTile) onSelectTile(Number(btn.dataset.pickTile));
    };
  });
  document.querySelectorAll("[data-set-hint]").forEach(btn => {
    btn.onclick = () => {
      if (onSetHintLevel) onSetHintLevel(Number(btn.dataset.setHint));
    };
  });
}
