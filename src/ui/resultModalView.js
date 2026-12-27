import { BASE_POINTS, TAI_POINTS, WINDS, TILE_NAMES, getAiLevelMeta } from "../engine/constants.js";
import { sortTiles } from "../engine/tiles.js";
import { plainDistanceShort, buildPlainReviewExplanation, buildRoundPlainSummary } from "../engine/review.js";
import { renderTileHTML, renderMeldHTML } from "./tileSvg.js";
import { renderMiniUkeireRow } from "./coachView.js";

export function hideResultModal() {
  document.getElementById("result-modal")?.classList.add("hidden");
}

export function openResultModal({ store }) {
  const { game, ui, settings } = store;
  const appSettings = settings;
  if (!game || !game.pendingResult) return;
  const res = game.pendingResult;
  const aiLabel = getAiLevelMeta(appSettings.aiLevel).label;
  const header = document.getElementById("result-header");
  if (res.kind === "win") {
    const wp = game.players[res.winnerSeat];
    header.innerHTML = `
      <div>
        <div class="text-xs opacity-80">${WINDS[game.roundWind]}風局結算｜對手 ${aiLabel}</div>
        <h2 class="mj-font-serif font-bold text-xl tracking-wide">${wp.name}${res.isTsumo ? "自摸" : "胡牌"}・${res.scoreRes.totalTai} 台</h2>
      </div>
      <div class="text-right font-mono">
        <div class="text-xs opacity-80">本局點數</div>
        <div class="text-lg font-bold text-[#F7E8C3]">${res.deltas[res.winnerSeat] > 0 ? "+" : ""}${res.deltas[res.winnerSeat]}</div>
      </div>
    `;
  } else {
    header.innerHTML = `
      <div>
        <div class="text-xs opacity-80">${WINDS[game.roundWind]}風局結算｜對手 ${aiLabel}</div>
        <h2 class="mj-font-serif font-bold text-xl tracking-wide">流局（臭莊）</h2>
      </div>
      <div class="text-xs opacity-90">莊家連莊繼續</div>
    `;
  }

  document.getElementById("result-footer-hint").textContent = res.nextIsStreak
    ? `下一局：${game.players[res.nextDealer].name} 連 ${res.nextStreak} 莊`
    : `下一局：輪由 ${game.players[res.nextDealer].name} 坐莊`;

  renderResultTab({ store });
  document.getElementById("result-modal").classList.remove("hidden");
}

export function renderReviewBoardSnapshot(entry, opts = {}) {
  const { compact = false, isHighlight = false } = opts;
  const snap = entry?.tableSnapshot || null;
  const handBefore = Array.isArray(entry?.handBefore) ? entry.handBefore.slice() : [];
  const chosenTile = entry?.chosenTile;
  const bestTile = entry?.bestTile;
  const isSameTile = bestTile === chosenTile;
  const drawnTile = snap && snap.drawnTile !== null && snap.drawnTile !== undefined ? snap.drawnTile : null;

  // Single-copy-marked display hand (avoid isDrawn:true since it triggers mobile 9-col rack grid rules)
  const dispHand = sortTiles(handBefore);
  let drawnIdx = -1;
  if (drawnTile !== null) {
    const fIdx = dispHand.indexOf(drawnTile);
    if (fIdx >= 0) {
      dispHand.splice(fIdx, 1);
      dispHand.push(drawnTile);
      drawnIdx = dispHand.length - 1;
    }
  }
  let chosenIdx = -1;
  if (drawnIdx !== -1 && dispHand[drawnIdx] === chosenTile) {
    chosenIdx = drawnIdx;
  } else {
    for (let i = dispHand.length - 1; i >= 0; i--) {
      if (dispHand[i] === chosenTile) { chosenIdx = i; break; }
    }
  }
  let bestIdx = -1;
  if (!isSameTile) {
    for (let i = dispHand.length - 1; i >= 0; i--) {
      if (i !== chosenIdx && dispHand[i] === bestTile) { bestIdx = i; break; }
    }
  }

  const seat0 = snap ? snap.seats[0] : null;
  const seat1 = snap ? snap.seats[1] : null;
  const seat2 = snap ? snap.seats[2] : null;
  const seat3 = snap ? snap.seats[3] : null;
  const dealerName = snap ? (snap.seats[snap.dealerSeat]?.name || "") : "";
  const hasAnyTableAction = snap
    ? snap.seats.some(s => s.discards.length > 0 || s.melds.length > 0 || s.flowers.length > 0)
    : false;

  const riverHighlightClass = t => {
    if (isSameTile && isHighlight) return t === chosenTile ? "mj-tile-river-best" : "";
    if (t === chosenTile) return "mj-tile-river-chosen";
    if (!isSameTile && t === bestTile) return "mj-tile-river-best";
    return "";
  };

  const renderSeatBox = s => {
    if (!s) return "";
    const windChar = WINDS[s.wind] || "";
    const windCls = s.isDealer ? "bg-[#B73728] text-[#FAF6EE]" : "bg-[#C29D53]/90 text-[#1F2421]";
    const riverHTML = s.discards.length > 0
      ? `<div class="flex flex-wrap gap-[2px]">${s.discards.map(t => renderTileHTML(t, {
          size: "xxs",
          flat: true,
          extraClass: riverHighlightClass(t)
        })).join("")}</div>`
      : `<div class="text-[10px] text-[#E8DFCE]/55 leading-tight">尚未出牌</div>`;
    const meldsHTML = s.melds.length > 0
      ? `<div class="flex flex-wrap items-center gap-1">${s.melds.map(m => renderMeldHTML(m, "xxs")).join("")}</div>`
      : "";
    const flowersHTML = s.flowers.length > 0
      ? `<span class="px-1 py-[1px] rounded bg-white/12 text-[#F7E8C3] text-[10px] leading-none shrink-0">花×${s.flowers.length}</span>`
      : "";
    return `
      <div class="rounded-lg bg-black/22 border border-white/10 p-1.5 sm:p-2 space-y-1 min-w-0">
        <div class="flex items-center justify-between gap-1 text-[11px] text-[#F7F2E8] min-w-0">
          <div class="flex items-center gap-1 min-w-0">
            <span class="w-4 h-4 rounded-full inline-flex items-center justify-center font-bold mj-font-serif text-[10px] shrink-0 ${windCls}">${windChar}</span>
            <span class="font-semibold truncate">${s.name}</span>
            ${flowersHTML}
          </div>
          <span class="text-[10px] font-mono tabular-nums text-[#E8DFCE]/75 shrink-0">${s.handCount}張</span>
        </div>
        ${meldsHTML}
        ${riverHTML}
      </div>
    `;
  };

  // Count publicly visible copies on the tabletop (all discards + non-hidden melds)
  let seenNoteHTML = "";
  if (snap && hasAnyTableAction) {
    let seenChosen = 0;
    let seenBest = 0;
    for (const s of snap.seats) {
      for (const d of s.discards) {
        if (d === chosenTile) seenChosen++;
        if (d === bestTile) seenBest++;
      }
      for (const m of s.melds) {
        if (m.type === "ankan" && s.seat !== 0) continue;
        for (const t of m.tiles) {
          if (t === chosenTile) seenChosen++;
          if (t === bestTile) seenBest++;
        }
      }
    }
    if (isSameTile && seenChosen > 0) {
      seenNoteHTML = `<div class="text-[11px] text-[#F7E8C3]/90 leading-snug">牌面已見：「${TILE_NAMES[chosenTile]}」${seenChosen} 張</div>`;
    } else if (!isSameTile && (seenChosen > 0 || seenBest > 0)) {
      seenNoteHTML = `<div class="text-[11px] text-[#F7E8C3]/90 leading-snug">牌面已見：打出的「${TILE_NAMES[chosenTile]}」${seenChosen} 張・推薦的「${TILE_NAMES[bestTile]}」${seenBest} 張</div>`;
    }
  }

  const headerLeft = snap
    ? `<div class="flex items-center gap-1.5 flex-wrap text-[11px] text-[#F7F2E8]">
         <span class="font-bold text-[#F7E8C3]">${WINDS[snap.roundWind]}風局・莊家：${dealerName}${snap.dealerStreak > 0 ? `（連${snap.dealerStreak}）` : ""}</span>
         <span class="px-1.5 py-[1px] rounded-full bg-black/30 border border-white/15 font-mono tabular-nums text-[10px]">餘 ${snap.wallLeft} 張</span>
       </div>`
    : `<span class="text-[11px] text-[#F7E8C3] font-medium">當時手牌（共 ${handBefore.length} 張）</span>`;

  const legendItems = [];
  if (isSameTile) {
    legendItems.push(`<span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-[#38B57F] inline-block"></span>${isHighlight ? "最佳一手" : "你打的（最順）"}</span>`);
  } else {
    legendItems.push(`<span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-[#E5B95C] inline-block"></span>你打的</span>`);
    legendItems.push(`<span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-[#38B57F] inline-block"></span>改打更好</span>`);
  }
  if (drawnIdx !== -1) {
    legendItems.push(`<span class="inline-flex items-center gap-1"><span class="w-2.5 h-2.5 rounded-sm bg-black/75 border border-white/30 inline-block"></span>剛摸</span>`);
  }

  const tableSectionHTML = snap
    ? (hasAnyTableAction
        ? `<div class="space-y-1.5">
             ${renderSeatBox(seat2)}
             <div class="grid grid-cols-2 gap-1.5">
               ${renderSeatBox(seat3)}
               ${renderSeatBox(seat1)}
             </div>
             ${seat0 && seat0.discards.length > 0 ? `
               <div class="rounded-lg bg-black/18 border border-white/10 p-1.5 sm:p-2 space-y-1">
                 <div class="text-[10px] text-[#E8DFCE]/80 leading-none">你的牌河</div>
                 <div class="flex flex-wrap gap-[2px]">
                   ${seat0.discards.map(t => renderTileHTML(t, {
                     size: "xxs",
                     flat: true,
                     extraClass: riverHighlightClass(t)
                   })).join("")}
                 </div>
               </div>
             ` : ""}
             ${seenNoteHTML}
           </div>`
        : `<div class="px-2.5 py-1.5 rounded-lg bg-black/22 border border-white/10 text-center text-[11px] text-[#E8DFCE]/85">開局第 1 手・四家尚未出牌或吃碰</div>`)
    : "";

  const playerExtrasHTML = seat0 && (seat0.melds.length > 0 || seat0.flowers.length > 0)
    ? `<div class="flex flex-wrap items-center gap-2 text-[10px] text-[#E8DFCE]/85">
         ${seat0.melds.length > 0 ? `<div class="flex items-center flex-wrap gap-1"><span>你的副露：</span>${seat0.melds.map(m => renderMeldHTML(m, "xs")).join("")}</div>` : ""}
         ${seat0.flowers.length > 0 ? `<div class="flex items-center flex-wrap gap-0.5"><span class="mr-0.5">花牌：</span>${seat0.flowers.map(f => renderTileHTML(f, { size: "xxs", flat: true })).join("")}</div>` : ""}
       </div>`
    : "";

  const handTilesHTML = dispHand.map((t, i) => {
    const isChosen = i === chosenIdx;
    const isBest = i === bestIdx;
    const isDr = i === drawnIdx;
    let badge = "";
    let badgeTone = "dark";
    let latest = false;
    let recRing = false;
    if (isSameTile && isChosen) {
      badge = isDr ? "摸・佳" : "佳";
      badgeTone = "green";
      recRing = true;
    } else if (isChosen) {
      badge = isDr ? "摸・打" : "打";
      badgeTone = "gold";
      latest = true;
    } else if (isBest) {
      badge = isDr ? "摸・推" : "推";
      badgeTone = "green";
      recRing = true;
    } else if (isDr) {
      badge = "摸";
      badgeTone = "dark";
    }
    return renderTileHTML(t, {
      size: "xs",
      flat: true,
      latest,
      recRing,
      badge,
      badgeTone,
      extraClass: isDr ? "ml-1.5" : ""
    });
  }).join("");

  return `
    <div class="mj-table-scope rounded-xl mj-felt-surface border border-[#C29D53]/35 ${compact ? "p-2 space-y-1.5" : "p-2.5 sm:p-3 space-y-2"} min-w-0">
      <div class="flex items-center justify-between flex-wrap gap-1.5 pb-1.5 border-b border-white/10">
        ${headerLeft}
        <div class="flex items-center flex-wrap gap-2 text-[10px] text-[#E8DFCE]/90">${legendItems.join("")}</div>
      </div>
      ${tableSectionHTML}
      <div class="pt-1.5 ${snap ? "border-t border-white/10" : ""} space-y-1.5">
        <div class="flex items-center justify-between gap-2 text-[10px] text-[#E8DFCE]/80">
          <span>當時你的手牌（共 ${handBefore.length} 張）</span>
        </div>
        ${playerExtrasHTML}
        <div class="flex flex-wrap items-end justify-center gap-x-[3px] gap-y-6 pt-5 pb-0.5 px-2">
          ${handTilesHTML}
        </div>
      </div>
    </div>
  `;
}

export function renderResultTab({ store }) {
  const { game, match: matchState, ui } = store;
  const res = game?.pendingResult;
  if (!res) return;

  const log = game.roundLog || [];
  const mistakesAll = log.filter(x => x.rating === "mistake" || x.rating === "suboptimal");
  const summaryInfo = buildRoundPlainSummary(log, res);

  document.querySelectorAll(".res-tab-btn").forEach(btn => {
    const act = btn.dataset.resTab === ui.activeResTab;
    if (btn.dataset.resTab === "review") {
      btn.textContent = log.length === 0
        ? "白話覆盤"
        : (mistakesAll.length > 0 ? `白話覆盤 (${mistakesAll.length})` : "白話覆盤 ✓");
    }
    btn.className = `res-tab-btn px-3 py-2 text-xs sm:text-sm font-medium border-b-2 transition-colors ${
      act ? "border-[#204B3D] text-[var(--foreground,#1F2421)]" : "border-transparent text-[var(--muted-foreground,#5F665F)]"
    }`;
  });

  const body = document.getElementById("result-body");
  if (ui.activeResTab === "summary") {
    const teaserHTML = `
      <div class="p-3.5 rounded-xl border border-[#204B3D]/20 bg-[#EAF3EE]/60 flex flex-wrap items-center justify-between gap-3">
        <div class="space-y-0.5 min-w-0 flex-1">
          <div class="text-xs font-bold text-[#145137]">本盤學習小卡｜${summaryInfo.gradeLabel}</div>
          <div class="text-xs leading-relaxed text-[#1F2421]/90">
            ${summaryInfo.endNote || ""}${log.length > 0 ? (mistakesAll.length > 0 ? ` 有 ${mistakesAll.length} 手可以打得更順，點右邊就能看白話解說與當時牌面。` : " 每一手都很穩健，點右邊可以回顧本盤精彩一手與當時牌面！") : " 下一盤輪到你出牌後，這裡會幫你整理白話覆盤。"}
          </div>
        </div>
        <button type="button" id="btn-jump-review" class="px-3.5 py-2 rounded-lg bg-[#204B3D] hover:bg-[#183B30] text-[#FAF6EE] text-xs font-medium shrink-0 transition-colors">看這盤的白話覆盤 →</button>
      </div>
    `;

    if (res.kind === "win") {
      const wp = game.players[res.winnerSeat];
      body.innerHTML = `
        <div class="space-y-3">
          <div class="text-xs font-medium text-[var(--muted-foreground,#5F665F)]">${wp.name} 完整牌型（金框為胡牌張）</div>
          <div class="mj-table-scope p-3 rounded-xl mj-felt-surface flex flex-wrap items-center gap-2 justify-center">
            <div class="flex flex-wrap gap-1 justify-center">
              ${res.hand17.map((t, i) => {
                const isWin = t === res.winTile && i === res.hand17.indexOf(res.winTile);
                return renderTileHTML(t, { size: "sm", flat: true, latest: isWin });
              }).join("")}
            </div>
            ${wp.melds.length ? `<div class="flex flex-wrap gap-1.5">${wp.melds.map(m => renderMeldHTML(m, "xs")).join("")}</div>` : ""}
            ${wp.flowers.length ? `<div class="flex gap-0.5">${wp.flowers.map(f => renderTileHTML(f, { size: "xs", flat: true })).join("")}</div>` : ""}
          </div>
        </div>

        <div class="space-y-2">
          <div class="flex items-center justify-between text-xs font-bold text-[var(--muted-foreground,#5F665F)]">
            <span>台數明細</span>
            <span>底 ${BASE_POINTS} ＋ ${res.scoreRes.totalTai} 台 × ${TAI_POINTS}</span>
          </div>
          <div class="divide-y divide-[var(--border,#DDD3C2)] border border-[var(--border,#DDD3C2)] rounded-xl overflow-hidden">
            ${res.scoreRes.items.map(it => `
              <div class="flex items-center justify-between gap-3 px-3.5 py-2 text-xs sm:text-sm bg-[var(--card,#FAF6EE)]">
                <div>
                  <span class="font-bold">${it.name}</span>
                  <span class="text-xs text-[var(--muted-foreground,#5F665F)] ml-2">${it.note}</span>
                </div>
                <strong class="font-mono shrink-0 text-[#B73728]">${it.tai} 台</strong>
              </div>
            `).join("")}
          </div>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${[0,1,2,3].map(s => `
            <div class="p-2.5 rounded-xl bg-[var(--content,#ECE5D7)] text-center text-xs">
              <div class="font-bold">${game.players[s].name}</div>
              <div class="font-mono tabular-nums mt-0.5">${matchState.scores[s].toLocaleString()}</div>
              <div class="font-mono font-bold mt-0.5 ${res.deltas[s] > 0 ? "text-[#1A6848]" : res.deltas[s] < 0 ? "text-[#B73728]" : "text-[var(--muted-foreground,#5F665F)]"}">
                ${res.deltas[s] > 0 ? "+" : ""}${res.deltas[s]}
              </div>
            </div>
          `).join("")}
        </div>

        ${teaserHTML}
      `;
    } else {
      body.innerHTML = `
        <div class="p-4 rounded-xl bg-[var(--content,#ECE5D7)] text-sm leading-relaxed">
          牌牆剩餘最後 16 張（鐵八墩），這盤沒有人胡牌，宣告<strong>臭莊（流局）</strong>。點數不會加減，由莊家繼續連莊再打一盤。
        </div>
        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${[0,1,2,3].map(s => {
            const isTenpai = res.tenpaiSeats.includes(s);
            return `
              <div class="p-3 rounded-xl border border-[var(--border,#DDD3C2)] text-center text-xs">
                <div class="font-bold">${game.players[s].name}</div>
                <div class="mt-1 px-2 py-0.5 rounded-full inline-block ${isTenpai ? "bg-[#1A6848] text-[#FAF6EE]" : "bg-[var(--content,#ECE5D7)] text-[var(--muted-foreground,#5F665F)]"}">${isTenpai ? "已聽牌" : "未聽牌"}</div>
              </div>
            `;
          }).join("")}
        </div>
        ${teaserHTML}
      `;
    }

    const jumpBtn = document.getElementById("btn-jump-review");
    if (jumpBtn) jumpBtn.onclick = () => { ui.activeResTab = "review"; renderResultTab({ store }); };
  } else {
    // Plain-language review tab (白話覆盤)
    const mistakes = mistakesAll.slice()
      .sort((a, b) => b.impactScore - a.impactScore)
      .slice(0, 3);

    const gradeTone = mistakesAll.length === 0 && log.length > 0
      ? "bg-[#1A6848] text-[#FAF6EE]"
      : (summaryInfo.accuracy !== null && summaryInfo.accuracy >= 70)
        ? "bg-[#204B3D] text-[#FAF6EE]"
        : "bg-[#C29D53] text-[#1F2421]";

    const topCardHTML = `
      <div class="p-4 rounded-xl bg-[var(--content,#ECE5D7)]/85 border border-[var(--border,#DDD3C2)] space-y-2.5">
        <div class="flex items-start justify-between gap-3">
          <div class="space-y-1">
            <div class="flex items-center gap-2 flex-wrap">
              <span class="px-2 py-0.5 rounded-full text-xs font-bold ${gradeTone}">${summaryInfo.gradeLabel}</span>
              ${summaryInfo.accuracy !== null ? `<span class="text-xs font-mono font-bold text-[var(--foreground,#1F2421)]">準確度 ${summaryInfo.accuracy}%</span>` : ""}
            </div>
            <p class="text-xs sm:text-sm font-medium leading-relaxed text-[var(--foreground,#1F2421)]">${summaryInfo.headline}</p>
            ${summaryInfo.endNote ? `<p class="text-xs leading-relaxed text-[var(--muted-foreground,#5F665F)]">${summaryInfo.endNote}</p>` : ""}
          </div>
        </div>
        <div class="p-3 rounded-lg bg-[var(--card,#FAF6EE)] border border-[#C29D53]/40 text-xs leading-relaxed space-y-0.5">
          <div class="font-bold text-[#7A571A]">💡 下一盤只要注意這一點${summaryInfo.topHabitLabel ? `：${summaryInfo.topHabitLabel}` : ""}</div>
          <p class="text-[var(--foreground,#1F2421)]/90">${summaryInfo.topHabitTip}</p>
        </div>
      </div>
    `;

    let mainSectionHTML = "";
    if (log.length === 0) {
      mainSectionHTML = `
        <div class="p-4 rounded-xl border border-[var(--border,#DDD3C2)] text-xs sm:text-sm leading-relaxed text-[var(--muted-foreground,#5F665F)]">
          這盤還沒輪到你出手就結束了，不用擔心！按「下一局」繼續打，系統會在每盤結束後用白話幫你找出最值得改進的地方。
        </div>
      `;
    } else if (mistakes.length === 0) {
      const hm = summaryInfo.highlightMove;
      const hmTurn = hm ? (hm.playerTurn || hm.turn) : 1;
      mainSectionHTML = `
        <div class="p-4 rounded-xl border border-[#1A6848]/30 bg-[#EAF3EE] text-[#144732] space-y-2.5">
          <div class="text-sm font-bold">這盤打得超漂亮！沒有明顯失誤</div>
          <p class="text-xs leading-relaxed">你沒有拆壞任何好組合，也沒多繞遠路。繼續用這個節奏整理手牌，胡牌會越來越順！</p>
          ${hm ? `
            <div class="pt-2.5 border-t border-[#1A6848]/20 space-y-2">
              <div class="text-xs leading-relaxed">
                <div class="font-bold">本盤精彩一手（你的第 ${hmTurn} 手）：打出「${TILE_NAMES[hm.chosenTile]}」</div>
                <div class="opacity-90">打完後${plainDistanceShort(hm.best.shanten)}，幫自己留住了 ${hm.best.totalUkeire} 張能往前推進的好牌！</div>
              </div>
              ${renderReviewBoardSnapshot(hm, { isHighlight: true })}
            </div>
          ` : ""}
        </div>
      `;
    } else {
      mainSectionHTML = `
        <div class="space-y-3">
          <div class="text-xs font-bold text-[var(--muted-foreground,#5F665F)]">這盤最值得回頭看的 ${mistakes.length} 手（還原當時牌面・用白話看懂差異）</div>
          ${mistakes.map(m => {
            const plain = buildPlainReviewExplanation(m);
            const turnNum = m.playerTurn || m.turn;
            return `
              <div class="p-3.5 rounded-xl border border-[var(--border,#DDD3C2)] bg-[var(--card,#FAF6EE)] space-y-3">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <span class="text-sm font-bold text-[var(--foreground,#1F2421)]">你的第 ${turnNum} 手</span>
                  <span class="px-2.5 py-0.5 rounded-full bg-[#FAECE9] border border-[#B73728]/30 text-[#9B2A1E] text-xs font-bold">${plain.badgeText}</span>
                </div>

                ${renderReviewBoardSnapshot(m)}

                <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <div class="p-2.5 rounded-lg bg-[#FAECE9]/75 border border-[#B73728]/25 flex items-center gap-2.5">
                    ${renderTileHTML(m.chosenTile, { size: "sm", flat: true })}
                    <div class="min-w-0">
                      <div class="font-bold text-[#8B271C]">你當時打：${TILE_NAMES[m.chosenTile]}</div>
                      <div class="opacity-85 leading-snug mt-0.5">打完後：${plainDistanceShort(m.chosen.shanten)}<br/>${m.shantenDiff > 0 ? `需靠 ${m.chosen.totalUkeire} 張牌先補回剛才那步` : `還有 ${m.chosen.totalUkeire} 張好牌可幫你前進`}</div>
                    </div>
                  </div>
                  <div class="p-2.5 rounded-lg bg-[#EAF3EE]/85 border border-[#1A6848]/30 flex items-center gap-2.5">
                    ${renderTileHTML(m.bestTile, { size: "sm", flat: true })}
                    <div class="min-w-0">
                      <div class="font-bold text-[#145137]">改打更好：${TILE_NAMES[m.bestTile]}</div>
                      <div class="opacity-85 leading-snug mt-0.5">打完後：${plainDistanceShort(m.best.shanten)}<br/>${m.shantenDiff > 0 ? `直接往前領先，再拚 ${m.best.totalUkeire} 張好牌` : `共有 ${m.best.totalUkeire} 張好牌可幫你前進`}</div>
                    </div>
                  </div>
                </div>

                <div class="p-3 rounded-lg bg-[var(--content,#ECE5D7)]/65 space-y-2 text-xs leading-relaxed">
                  <div>
                    <div class="font-bold text-[#8B271C]">❌ 為什麼打「${TILE_NAMES[m.chosenTile]}」比較可惜？</div>
                    <p class="text-[var(--foreground,#1F2421)]/90 mt-0.5">${plain.whatWentWrong}</p>
                  </div>
                  <div>
                    <div class="font-bold text-[#145137]">✅ 為什麼改打「${TILE_NAMES[m.bestTile]}」更順？</div>
                    <p class="text-[var(--foreground,#1F2421)]/90 mt-0.5">${plain.whyBestIsBetter}</p>
                  </div>
                  ${m.shantenDiff === 0 && m.lostUkeire && m.lostUkeire.length > 0 ? `
                    <div class="pt-1.5 border-t border-[var(--border,#DDD3C2)] space-y-1">
                      <div class="font-bold text-[#145137]">👀 改打「${TILE_NAMES[m.bestTile]}」多出來的好牌（下方數字＝還剩幾張）：</div>
                      ${renderMiniUkeireRow(m.lostUkeire, 6, "neutral")}
                    </div>
                  ` : ""}
                  <div class="pt-1.5 border-t border-[var(--border,#DDD3C2)] text-[#5C4315]">
                    <strong>💡 下次記住這一句：</strong>${plain.simpleTip}
                  </div>
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
    }

    const timelineHTML = log.length > 0 ? `
      <details class="rounded-xl border border-[var(--border,#DDD3C2)] bg-[var(--card,#FAF6EE)] overflow-hidden">
        <summary class="px-3.5 py-2.5 text-xs font-bold cursor-pointer select-none hover:bg-[var(--content,#ECE5D7)]/60 transition-colors">
          查看本盤全部出牌紀錄（共 ${log.length} 手・點各手展開當時牌面）
        </summary>
        <div class="divide-y divide-[var(--border,#DDD3C2)] border-t border-[var(--border,#DDD3C2)] text-xs">
          ${log.map(item => {
            const tn = item.playerTurn || item.turn;
            const statusTxt = item.rating === "best"
              ? `<span class="text-[#1A6848] font-bold">最順 ✓</span>`
              : item.rating === "good"
                ? `<span class="text-[#8C6622] font-medium">不錯（可試 ${TILE_NAMES[item.bestTile]}）</span>`
                : `<span class="text-[#B73728] font-bold">可改打「${TILE_NAMES[item.bestTile]}」</span>`;
            const moveLine = item.bestTile === item.chosenTile
              ? `打完後：${plainDistanceShort(item.chosen.shanten)}・留住 ${item.chosen.totalUkeire} 張好牌`
              : item.shantenDiff > 0
                ? `打完後：${plainDistanceShort(item.chosen.shanten)}（比改打「${TILE_NAMES[item.bestTile]}」慢 ${item.shantenDiff} 步）`
                : `打完後：${plainDistanceShort(item.chosen.shanten)}・留住 ${item.chosen.totalUkeire} 張好牌（改打「${TILE_NAMES[item.bestTile]}」可留 ${item.best.totalUkeire} 張）`;
            return `
              <details class="group">
                <summary class="px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer select-none hover:bg-[var(--content,#ECE5D7)]/60 transition-colors">
                  <div class="flex items-center gap-2 min-w-0">
                    <span class="font-mono text-[var(--muted-foreground,#5F665F)] shrink-0">第 ${tn} 手</span>
                    ${renderTileHTML(item.chosenTile, { size: "xs", flat: true })}
                    <span class="font-medium truncate">打「${TILE_NAMES[item.chosenTile]}」</span>
                  </div>
                  <div class="shrink-0 text-right flex items-center gap-1.5">
                    ${statusTxt}
                    <span class="text-[10px] text-[var(--muted-foreground,#5F665F)] inline-block transition-transform group-open:rotate-180">▾</span>
                  </div>
                </summary>
                <div class="px-2.5 sm:px-3 pb-3 pt-1.5 space-y-2 bg-[var(--content,#ECE5D7)]/35 border-t border-[var(--border,#DDD3C2)]/60">
                  ${renderReviewBoardSnapshot(item, { compact: true, isHighlight: item.bestTile === item.chosenTile })}
                  <div class="text-xs leading-relaxed text-[var(--muted-foreground,#5F665F)]">${moveLine}</div>
                </div>
              </details>
            `;
          }).join("")}
        </div>
      </details>
    ` : "";

    body.innerHTML = topCardHTML + mainSectionHTML + timelineHTML;
  }
}
