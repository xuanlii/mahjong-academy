import { DEAD_WALL_COUNT, WINDS, TILE_NAMES, TILE_SHORT } from "../engine/constants.js";
import { seatWindOf } from "../engine/tiles.js";
import { renderTileHTML, renderMeldHTML } from "./tileSvg.js";

export function showCallout(scheduler, text, tone = "gold") {
  const el = document.getElementById("table-callout");
  if (!el) return;
  const style = tone === "win"
    ? "bg-[#B73728] text-[#FAF6EE] border-[#E5C178]"
    : "bg-[#1C2A24]/92 text-[#F7E8C3] border-[#C29D53]";
  el.innerHTML = `<div class="mj-callout-anim px-6 py-2.5 rounded-2xl border-2 shadow-2xl mj-font-serif font-bold text-2xl sm:text-3xl tracking-[0.18em] ${style}">${text}</div>`;
  scheduler.schedule(() => {
    if (el) el.innerHTML = "";
  }, 1050);
}

// Lightweight river/meld match highlighting without re-rendering full hand DOM
export function highlightMatchingTableTiles(tile) {
  document.querySelectorAll("#river-0 .mj-tile, #river-1 .mj-tile, #river-2 .mj-tile, #river-3 .mj-tile, #seat-melds-0 .mj-tile, #seat-melds-1 .mj-tile, #seat-melds-2 .mj-tile, #seat-melds-3 .mj-tile").forEach(el => {
    const label = el.getAttribute("aria-label");
    const match = tile !== null && label === TILE_NAMES[tile];
    el.classList.toggle("mj-tile-match-highlight", match);
  });
}

export function renderActionBar({ store, controller }) {
  const { game, settings, ui } = store;
  const wrap = document.getElementById("action-bar-wrap");
  if (!game || game.phase === "over") { wrap.innerHTML = ""; return; }

  const items = [];
  if (game.phase === "claim" && game.pendingClaim) {
    const { options, tile, callHint } = game.pendingClaim;
    if (settings.hintLevel >= 2 && callHint) {
      const cls = callHint.tone === "win" ? "bg-[#B73728] text-[#FAF6EE]" :
                  callHint.tone === "good" ? "bg-[#1A6848] text-[#FAF6EE]" :
                  "bg-black/45 text-[#F7E8C3]";
      items.push(`<span class="px-2.5 py-1 rounded-full text-xs font-medium border border-white/15 ${cls}">小幫手：${callHint.label}</span>`);
    }
    if (options.canHu) {
      items.push(`<button type="button" id="act-hu" class="min-h-[38px] sm:min-h-0 px-5 py-1.5 rounded-xl bg-[#B73728] hover:bg-[#9D2E21] text-[#FAF6EE] text-sm font-bold shadow-lg border border-[#E5C178]">胡牌！</button>`);
    }
    if (options.canKan) {
      items.push(`<button type="button" id="act-kan" class="min-h-[38px] sm:min-h-0 px-4 py-1.5 rounded-xl bg-[#C29D53] hover:bg-[#B28C43] text-[#1F2421] text-sm font-bold shadow-md">明槓 ${TILE_SHORT[tile]}</button>`);
    }
    if (options.canPon) {
      items.push(`<button type="button" id="act-pon" class="min-h-[38px] sm:min-h-0 px-4 py-1.5 rounded-xl bg-[#FBF7EE] hover:bg-[#EFE7D6] text-[#1F2421] text-sm font-bold shadow-md border border-[#C29D53]">碰 ${TILE_SHORT[tile]}</button>`);
    }
    if (options.chiCombos.length === 1) {
      const c = options.chiCombos[0];
      items.push(`<button type="button" data-chi-idx="0" class="act-chi-direct min-h-[38px] sm:min-h-0 px-4 py-1.5 rounded-xl bg-[#FBF7EE] hover:bg-[#EFE7D6] text-[#1F2421] text-sm font-bold shadow-md border border-[#1A6848]">吃 ${c.all.map(t => TILE_SHORT[t]).join("-")}</button>`);
    } else if (options.chiCombos.length > 1) {
      items.push(`<button type="button" id="act-chi-toggle" class="min-h-[38px] sm:min-h-0 px-4 py-1.5 rounded-xl bg-[#FBF7EE] hover:bg-[#EFE7D6] text-[#1F2421] text-sm font-bold shadow-md border border-[#1A6848]">吃 ▾</button>`);
      if (ui.showChiPicker) {
        options.chiCombos.forEach((c, idx) => {
          items.push(`<button type="button" data-chi-idx="${idx}" class="act-chi-direct min-h-[36px] sm:min-h-0 px-3 py-1 rounded-lg bg-[#1A6848] text-[#FAF6EE] text-xs font-semibold shadow">${c.all.map(t => TILE_SHORT[t]).join("-")}</button>`);
        });
      }
    }
    items.push(`<button type="button" id="act-pass" class="min-h-[38px] sm:min-h-0 px-4 py-1.5 rounded-xl bg-black/45 hover:bg-black/60 text-[#F7F2E8] text-sm font-medium border border-white/20">過</button>`);
  } else if (game.phase === "discard" && game.turnSeat === 0) {
    const self = controller.getPlayerSelfActions();
    if (self.canTsumo) {
      items.push(`<button type="button" id="act-tsumo" class="min-h-[38px] sm:min-h-0 px-5 py-1.5 rounded-xl bg-[#B73728] hover:bg-[#9D2E21] text-[#FAF6EE] text-sm font-bold shadow-lg border border-[#E5C178]">自摸！</button>`);
    }
    for (const t of self.ankan) {
      items.push(`<button type="button" data-ankan="${t}" class="act-ankan min-h-[36px] sm:min-h-0 px-3.5 py-1.5 rounded-xl bg-[#C29D53] hover:bg-[#B28C43] text-[#1F2421] text-xs font-bold shadow">暗槓 ${TILE_SHORT[t]}</button>`);
    }
    for (const k of self.kakan) {
      items.push(`<button type="button" data-kakan-idx="${k.meldIndex}" data-kakan-tile="${k.tile}" class="act-kakan min-h-[36px] sm:min-h-0 px-3.5 py-1.5 rounded-xl bg-[#C29D53] hover:bg-[#B28C43] text-[#1F2421] text-xs font-bold shadow">加槓 ${TILE_SHORT[k.tile]}</button>`);
    }
    if (ui.selectedHandIndex !== null && settings.confirmDiscard) {
      const disp = controller.getDisplayHand0().tiles;
      const t = disp[ui.selectedHandIndex];
      if (t !== undefined) {
        items.push(`<button type="button" id="act-confirm-discard" class="min-h-[38px] sm:min-h-0 px-5 py-1.5 rounded-xl bg-[#FBF7EE] hover:bg-[#EFE7D6] text-[#1F2421] text-sm font-bold shadow-md border border-[#C29D53]">打出 ${TILE_NAMES[t]}</button>`);
      }
    }
  }

  wrap.innerHTML = items.join("");

  // Bind dynamic action buttons
  const huBtn = document.getElementById("act-hu");
  if (huBtn) huBtn.onclick = () => {
    const { discardedBy, tile } = game.pendingClaim;
    game.pendingClaim = null;
    controller.finishRoundWin(0, discardedBy, tile, false, false);
  };
  const tsumoBtn = document.getElementById("act-tsumo");
  if (tsumoBtn) tsumoBtn.onclick = () => {
    const p0 = game.players[0];
    controller.finishRoundWin(0, 0, p0.drawnTile ?? p0.hand[p0.hand.length - 1], true, false);
  };
  const kanBtn = document.getElementById("act-kan");
  if (kanBtn) kanBtn.onclick = () => controller.applyKanClaim(0, game.pendingClaim.discardedBy, game.pendingClaim.tile);
  const ponBtn = document.getElementById("act-pon");
  if (ponBtn) ponBtn.onclick = () => controller.applyPonClaim(0, game.pendingClaim.discardedBy, game.pendingClaim.tile);
  const chiToggle = document.getElementById("act-chi-toggle");
  if (chiToggle) chiToggle.onclick = () => { ui.showChiPicker = !ui.showChiPicker; renderActionBar({ store, controller }); };
  document.querySelectorAll(".act-chi-direct").forEach(b => {
    b.onclick = () => {
      const idx = Number(b.dataset.chiIdx);
      controller.applyChiClaim(0, game.pendingClaim.discardedBy, game.pendingClaim.tile, game.pendingClaim.options.chiCombos[idx]);
    };
  });
  const passBtn = document.getElementById("act-pass");
  if (passBtn) passBtn.onclick = () => controller.playerClaimPass();
  document.querySelectorAll(".act-ankan").forEach(b => {
    b.onclick = () => controller.applySelfAnkan(0, Number(b.dataset.ankan));
  });
  document.querySelectorAll(".act-kakan").forEach(b => {
    b.onclick = () => controller.applySelfKakan(0, Number(b.dataset.kakanIdx), Number(b.dataset.kakanTile));
  });
  const confBtn = document.getElementById("act-confirm-discard");
  if (confBtn) confBtn.onclick = () => {
    const disp = controller.getDisplayHand0().tiles;
    if (ui.selectedHandIndex !== null && disp[ui.selectedHandIndex] !== undefined) {
      controller.playerDiscard(disp[ui.selectedHandIndex]);
    }
  };
}

export function renderTable({ store, controller, onRenderCoach }) {
  const { game, match: matchState, settings, ui } = store;
  if (!game) return;

  // Hub
  document.getElementById("hub-round").textContent = `${WINDS[game.roundWind]}風${WINDS[(matchState.handNumber - 1) % 4]}局`;
  document.getElementById("hub-streak").textContent = game.dealerStreak > 0 ? `連 ${game.dealerStreak} 拉 ${game.dealerStreak}` : `莊家：${game.players[game.dealerSeat].name}`;
  document.getElementById("hub-wall").textContent = Math.max(0, game.wall.length - DEAD_WALL_COUNT);

  for (let s = 0; s < 4; s++) {
    const el = document.getElementById(`hub-wind-${s}`);
    if (!el) continue;
    const w = WINDS[seatWindOf(s, game.dealerSeat)];
    const active = game.turnSeat === s && game.phase === "discard";
    el.textContent = w;
    el.className = `px-1.5 rounded text-xs transition-colors ${active ? "bg-[#C29D53] text-[#1F2421] font-bold" : "text-[#D9D1C1]"}`;
  }

  // Seat headers, hands, melds, flowers
  for (let s = 0; s < 4; s++) {
    const p = game.players[s];
    const w = WINDS[seatWindOf(s, game.dealerSeat)];
    const isDealer = s === game.dealerSeat;
    const isTurn = s === game.turnSeat && game.phase === "discard";
    const header = document.getElementById(`seat-header-${s}`);
    const turnRing = isTurn ? "border-[#E5BF68] bg-[#204B3D]/90" : "border-white/10 bg-black/25";
    header.className = header.className.replace(/border-\S+/g, "").replace(/bg-\S+/g, "") + ` ${turnRing}`;
    if (s === 0 || s === 2) {
      const oppCountPill = s === 2 ? `<span class="sm:hidden px-1.5 py-[1px] rounded bg-white/15 text-[#F7E8C3] font-mono tabular-nums text-xs leading-tight">${p.hand.length}張</span>` : "";
      header.innerHTML =
        `<span class="w-5 h-5 rounded-full inline-flex items-center justify-center font-bold mj-font-serif ${isDealer ? "bg-[#B73728] text-[#FAF6EE]" : "bg-[#C29D53]/90 text-[#1F2421]"}">${w}</span>` +
        `<span class="font-semibold">${p.name}</span>` +
        `<span class="font-mono tabular-nums text-[#E8DFCE]">${matchState.scores[s].toLocaleString()}</span>` +
        oppCountPill;
    } else {
      header.innerHTML =
        `<div class="flex items-center gap-1"><span class="w-4 h-4 rounded-full inline-flex items-center justify-center font-bold mj-font-serif ${isDealer ? "bg-[#B73728] text-[#FAF6EE]" : "bg-[#C29D53]/90 text-[#1F2421]"}" style="font-size:11px;">${w}</span><span class="font-semibold">${p.name}</span></div>` +
        `<div class="flex items-center gap-1 font-mono tabular-nums text-[#E8DFCE]"><span>${matchState.scores[s].toLocaleString()}</span></div>` +
        `<span class="sm:hidden px-1.5 py-[1px] rounded bg-white/12 text-[#F7E8C3] font-mono tabular-nums text-xs leading-tight">${p.hand.length}張</span>`;
    }

    // Flowers
    const fEl = document.getElementById(`seat-flowers-${s}`);
    fEl.innerHTML = p.flowers.map(f => renderTileHTML(f, { size: "xs", flat: true })).join("");

    // Melds
    const mEl = document.getElementById(`seat-melds-${s}`);
    mEl.innerHTML = p.melds.map(m => renderMeldHTML(m, s === 0 ? "sm" : "xs", ui.hoveredTile)).join("");

    // Opponent face-down hands
    if (s === 2) {
      const h2 = document.getElementById("seat-hand-2");
      const count = Math.min(16, p.hand.length);
      h2.innerHTML = game.phase === "over" && game.pendingResult?.winnerSeat === 2
        ? p.hand.map(t => renderTileHTML(t, { size: "xs", flat: true })).join("")
        : Array.from({ length: count }).map(() => `<div class="w-4 h-6 sm:w-[19px] sm:h-[26px] rounded-[3px] bg-gradient-to-b from-[#3A7E66] to-[#1E4A3A] border border-[#122E24]/70 shadow-sm"></div>`).join("");
    } else if (s === 1 || s === 3) {
      const hs = document.getElementById(`seat-hand-${s}`);
      const count = Math.min(10, p.hand.length);
      hs.innerHTML = Array.from({ length: count }).map(() => `<div class="mj-tile-back-side"></div>`).join("") +
        (p.hand.length > 10 ? `<span class="text-xs text-[#E8DFCE]/80 leading-none mt-0.5">${p.hand.length}張</span>` : "");
    }
  }

  // Rivers
  const riverRender = (seat, size) => {
    const p = game.players[seat];
    return p.discards.map((t, idx) => {
      const isLatest = game.lastDiscard && game.lastDiscard.seat === seat && game.lastDiscard.riverIndex === idx;
      const isMatch = ui.hoveredTile !== null && ui.hoveredTile === t;
      return renderTileHTML(t, { size, flat: true, latest: isLatest, highlight: isMatch && !isLatest });
    }).join("");
  };
  document.getElementById("river-0").innerHTML = riverRender(0, "sm");
  document.getElementById("river-2").innerHTML = riverRender(2, "sm");
  document.getElementById("river-1").innerHTML = riverRender(1, "side");
  document.getElementById("river-3").innerHTML = riverRender(3, "side");
  const r1m = document.getElementById("river-1-mobile");
  const r3m = document.getElementById("river-3-mobile");
  if (r1m) r1m.innerHTML = riverRender(1, "xs");
  if (r3m) r3m.innerHTML = riverRender(3, "xs");

  // Player hand (2-row 9-col portrait rack on < 640px, single horizontal row on >= 640px)
  const { tiles: dispHand, hasDrawnSep } = controller.getDisplayHand0();
  const handEl = document.getElementById("player-hand");
  handEl.classList.toggle("mj-hand-short", dispHand.length <= 9);
  const isMyTurn = game.phase === "discard" && game.turnSeat === 0;
  const hintLv = settings.hintLevel;
  const cachedAnalysis = ui.cachedAnalysis;

  const top3Set = new Set();
  let bestTile = null;
  const candMap = new Map();
  if (isMyTurn && cachedAnalysis?.mode === "17") {
    cachedAnalysis.data.candidates.forEach((c, idx) => {
      candMap.set(c.tile, c);
      if (idx < 3) top3Set.add(c.tile);
    });
    bestTile = cachedAnalysis.data.best.tile;
  }

  // For 2-row 9-col portrait grid, place drawn tile in col `(len - 10) + 2` (or next row start if >9)
  let drawnCol = null;
  if (hasDrawnSep && dispHand.length >= 10) {
    const colAfterGap = (dispHand.length - 10) + 2;
    drawnCol = colAfterGap <= 9 ? colAfterGap : null;
  }

  handEl.innerHTML = dispHand.map((t, i) => {
    const isSelected = ui.selectedHandIndex === i;
    const isDrawn = hasDrawnSep && i === dispHand.length - 1;
    const cand = candMap.get(t);
    let badge = "";
    let badgeTone = "dark";
    let bestDot = false;
    if (isMyTurn && cand) {
      if (hintLv === 3) {
        if (t === bestTile) { badge = `★${cand.totalUkeire}張`; badgeTone = "gold"; }
        else if (top3Set.has(t)) { badge = `${cand.totalUkeire}張`; badgeTone = "green"; }
        else if (cand.shanten > cachedAnalysis.data.best.shanten) { badge = `退`; badgeTone = "dark"; }
      } else if (hintLv === 2) {
        if (t === bestTile) bestDot = true;
        else if (top3Set.has(t)) bestDot = true;
      }
    }
    return renderTileHTML(t, {
      size: "hand",
      selected: isSelected,
      disabled: !isMyTurn,
      isDrawn,
      drawnCol: isDrawn ? drawnCol : null,
      badge,
      badgeTone,
      bestDot,
      dataAttr: `data-hand-idx="${i}" data-tile="${t}"`
    });
  }).join("");

  // Caption under hand
  const cap = document.getElementById("hand-caption");
  if (game.phase === "over") {
    cap.textContent = "本局已結束，請於結算視窗檢視台數明細與覆盤分析。";
  } else if (game.phase === "claim") {
    cap.textContent = `${game.players[game.pendingClaim.discardedBy].name} 打出「${TILE_NAMES[game.pendingClaim.tile]}」，請選擇吃、碰、槓、胡或過。`;
  } else if (isMyTurn) {
    cap.innerHTML = settings.confirmDiscard
      ? `<span class="sm:hidden">點一下選取看原因・再點或按「打出」出牌</span><span class="hidden sm:inline">點一下選取牌並查看小幫手分析，再點一次（或按 Enter／出牌鈕）打出。</span>`
      : `<span class="sm:hidden">點擊手牌即可直接打出。</span><span class="hidden sm:inline">點擊手牌即可直接打出；滑鼠懸停可同時高亮牌河中的相同牌張。</span>`;
  } else {
    cap.textContent = `${game.players[game.turnSeat].name} 思考出牌中⋯`;
  }

  renderActionBar({ store, controller });
  if (onRenderCoach) onRenderCoach();
}
