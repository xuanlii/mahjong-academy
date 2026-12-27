import {
  DEAD_WALL_COUNT,
  TAI_POINTS,
  TILE_NAMES,
  SEAT_PROFILES,
  isFlower,
  seatWindOf,
  sortTiles,
  tilesToCounts34,
  buildWall,
  isWinningHand,
  calcShanten,
  getChiCombos,
  getSelfKongOptions,
  getVisibleCounts,
  analyzeHand16,
  analyzeDiscards17,
  evaluateCallDecision,
  scoreTaiwanHand,
  chooseAiDiscard,
  chooseAiClaim,
  chooseAiSelfKong,
  captureReviewSnapshot
} from "../engine/index.js";

export function createPlayerState(seat) {
  return {
    seat,
    name: SEAT_PROFILES[seat].name,
    badge: SEAT_PROFILES[seat].badge,
    style: SEAT_PROFILES[seat].style,
    hand: [],
    melds: [], // { type: 'chi'|'pon'|'kan'|'ankan', tiles: [], fromSeat }
    discards: [],
    flowers: [],
    drawnTile: null,
    lastDrawRinshan: false
  };
}

const noop = () => {};

// Taiwanese 16-tile Mahjong round state machine (zero DOM coupling via dependency injection)
export function createGameController({ store, audio, scheduler, callbacks = {} } = {}) {
  const onRenderAll = callbacks.onRenderAll || noop;
  const onCallout = callbacks.onCallout || noop;
  const onOpenResult = callbacks.onOpenResult || noop;
  const onHideResult = callbacks.onHideResult || noop;
  const onSaveStorage = callbacks.onSaveStorage || noop;

  const delay = kind => scheduler.aiDelay(kind, store.settings.speed);

  function startNewRound(resetMatch = false) {
    scheduler.nextSession();
    if (resetMatch) {
      store.resetMatch();
    }

    const wall = buildWall(store.settings.withFlowers);
    const players = [0, 1, 2, 3].map(createPlayerState);
    const { match } = store;

    // Deal 16 tiles each, dealer gets 17
    for (let s = 0; s < 4; s++) {
      for (let k = 0; k < 16; k++) players[s].hand.push(wall.shift());
    }
    const firstDraw = wall.shift();
    players[match.dealerSeat].hand.push(firstDraw);
    players[match.dealerSeat].drawnTile = firstDraw;

    // Opening flower replacement (補花) from tail of wall
    for (let s = 0; s < 4; s++) {
      const p = players[s];
      let guard = 0;
      while (guard++ < 16) {
        const fIdx = p.hand.findIndex(isFlower);
        if (fIdx === -1) break;
        const fl = p.hand.splice(fIdx, 1)[0];
        p.flowers.push(fl);
        if (p.drawnTile === fl) p.drawnTile = null;
        if (wall.length <= DEAD_WALL_COUNT) break;
        const rep = wall.pop();
        p.hand.push(rep);
        if (s === match.dealerSeat && p.hand.length === 17 && !isFlower(rep)) {
          p.drawnTile = rep;
        }
      }
      p.hand = sortTiles(p.hand);
      if (p.drawnTile !== null && !p.hand.includes(p.drawnTile)) p.drawnTile = null;
    }

    store.game = {
      wall,
      players,
      dealerSeat: match.dealerSeat,
      roundWind: match.roundWind,
      dealerStreak: match.dealerStreak,
      turnSeat: match.dealerSeat,
      phase: "discard", // "discard" | "claim" | "over"
      lastDiscard: null, // { seat, tile, riverIndex }
      pendingClaim: null, // { options, callHint, discardedBy, tile }
      pendingResult: null,
      roundLog: [], // player discard decisions for review
      turnCount: 0,
      hasEnded: false,
      lastActionSeat: match.dealerSeat
    };

    store.resetRoundUi();
    onHideResult();

    refreshAnalysis();
    onRenderAll();
    audio.playChime([392, 523.25], 0.06);

    if (store.game.turnSeat !== 0) {
      scheduler.schedule(() => aiTakeTurn(), delay("discard"));
    }
  }

  function drawFromWall(seat, isReplacement = false) {
    const game = store.game;
    if (game.wall.length <= DEAD_WALL_COUNT) {
      finishRoundDraw();
      return null;
    }
    const p = game.players[seat];
    let tile = isReplacement ? game.wall.pop() : game.wall.shift();
    while (isFlower(tile)) {
      p.flowers.push(tile);
      onCallout(seat === 0 ? `補花・${TILE_NAMES[tile]}` : `${p.name} 補花`, "gold");
      audio.playClack(1.25, 0.16);
      if (game.wall.length <= DEAD_WALL_COUNT) {
        finishRoundDraw();
        return null;
      }
      tile = game.wall.pop();
    }
    p.hand.push(tile);
    p.drawnTile = tile;
    p.lastDrawRinshan = isReplacement;
    return tile;
  }

  function refreshAnalysis() {
    const game = store.game;
    if (!game || game.phase === "over") {
      store.ui.cachedAnalysis = null;
      return;
    }
    const p0 = game.players[0];
    const vis = getVisibleCounts(game, 0);
    if (game.phase === "discard" && game.turnSeat === 0) {
      store.ui.cachedAnalysis = {
        mode: "17",
        data: analyzeDiscards17(p0.hand, p0.melds, game, 0)
      };
    } else if (game.phase === "claim" && game.pendingClaim) {
      store.ui.cachedAnalysis = {
        mode: "claim",
        data: analyzeHand16(p0.hand, p0.melds.length, vis),
        callHint: game.pendingClaim.callHint
      };
    } else {
      store.ui.cachedAnalysis = {
        mode: "16",
        data: analyzeHand16(p0.hand, p0.melds.length, vis)
      };
    }
  }

  function getPlayerSelfActions() {
    const game = store.game;
    if (!game || game.phase !== "discard" || game.turnSeat !== 0) {
      return { canTsumo: false, ankan: [], kakan: [] };
    }
    const p0 = game.players[0];
    const needMelds = 5 - p0.melds.length;
    const canTsumo = isWinningHand(tilesToCounts34(p0.hand), needMelds);
    const kongs = getSelfKongOptions(p0);
    return { canTsumo, ankan: kongs.ankan, kakan: kongs.kakan };
  }

  // Player discards tile at hand index (sorted display index or exact array index)
  function getDisplayHand0() {
    const game = store.game;
    const p0 = game.players[0];
    const sorted = sortTiles(p0.hand);
    if (game.phase === "discard" && game.turnSeat === 0 && p0.drawnTile !== null) {
      const idx = sorted.indexOf(p0.drawnTile);
      if (idx >= 0) {
        sorted.splice(idx, 1);
        sorted.push(p0.drawnTile);
        return { tiles: sorted, hasDrawnSep: true };
      }
    }
    return { tiles: sorted, hasDrawnSep: false };
  }

  function playerDiscard(tile) {
    const game = store.game;
    if (!game || game.phase !== "discard" || game.turnSeat !== 0) return;
    const p0 = game.players[0];
    const idx = p0.hand.indexOf(tile);
    if (idx === -1) return;

    // Record learning analytics before mutating hand
    const analysis = analyzeDiscards17(p0.hand, p0.melds, game, 0);
    const chosen = analysis.candidates.find(c => c.tile === tile) || analysis.best;
    const best = analysis.best;

    const ukeireDiff = Math.max(0, best.totalUkeire - chosen.totalUkeire);
    const shantenDiff = Math.max(0, chosen.shanten - best.shanten);
    const rating =
      chosen.tier === "best" ? "best" :
      chosen.tier === "good" ? "good" :
      chosen.tier === "mistake" ? "mistake" : "suboptimal";

    store.stats.totalDiscards++;
    if (rating === "best") store.stats.bestDiscards++;
    onSaveStorage();

    const entry = {
      turn: game.turnCount + 1,
      playerTurn: game.roundLog.length + 1,
      handBefore: sortTiles(p0.hand),
      tableSnapshot: captureReviewSnapshot(game),
      chosenTile: tile,
      chosen: {
        shanten: chosen.shanten,
        totalUkeire: chosen.totalUkeire,
        ukeire: chosen.ukeire.slice(0, 6),
        shortTag: chosen.shortTag,
        reason: chosen.reason,
        detail: chosen.detail
      },
      bestTile: best.tile,
      best: {
        shanten: best.shanten,
        totalUkeire: best.totalUkeire,
        ukeire: best.ukeire.slice(0, 6),
        shortTag: best.shortTag,
        reason: best.reason,
        detail: best.detail
      },
      lostUkeire: chosen.detail ? chosen.detail.lostUkeire.slice(0, 6) : [],
      ukeireDiff,
      shantenDiff,
      rating,
      impactScore: shantenDiff * 100 + ukeireDiff
    };
    game.roundLog.push(entry);
    store.ui.lastFeedback = entry;

    store.ui.selectedHandIndex = null;
    store.ui.hoveredTile = null;
    store.ui.showChiPicker = false;

    executeDiscard(0, tile);
  }

  function executeDiscard(seat, tile) {
    const game = store.game;
    const p = game.players[seat];
    const idx = p.hand.indexOf(tile);
    if (idx === -1) return;
    p.hand.splice(idx, 1);
    p.hand = sortTiles(p.hand);
    p.drawnTile = null;
    p.lastDrawRinshan = false;
    p.discards.push(tile);
    game.turnCount++;
    game.lastDiscard = { seat, tile, riverIndex: p.discards.length - 1 };
    game.lastActionSeat = seat;

    audio.playClack(seat === 0 ? 1.0 : 0.92 + Math.random() * 0.14, seat === 0 ? 0.25 : 0.18);
    resolveAfterDiscard(seat, tile);
  }

  // Strict priority resolution: 胡 > 碰/明槓 > 吃
  function resolveAfterDiscard(discarderSeat, tile) {
    const game = store.game;
    const optsBySeat = [null, null, null, null];
    for (let s = 0; s < 4; s++) {
      if (s === discarderSeat) continue;
      const p = game.players[s];
      const counts = tilesToCounts34(p.hand);
      counts[tile]++;
      const canHu = isWinningHand(counts, 5 - p.melds.length);
      counts[tile]--;
      const canPon = counts[tile] >= 2;
      const canKan = counts[tile] >= 3 && game.wall.length > DEAD_WALL_COUNT;
      const isNextSeat = (discarderSeat + 1) % 4 === s;
      const chiCombos = isNextSeat ? getChiCombos(p.hand, tile) : [];
      if (canHu || canPon || canKan || chiCombos.length > 0) {
        optsBySeat[s] = { canHu, canPon, canKan, chiCombos };
      }
    }

    // 1. Check AI Hu immediately if player can't Hu
    const huSeats = [1, 2, 3].map(off => (discarderSeat + off) % 4).filter(s => optsBySeat[s]?.canHu);
    if (huSeats.length > 0) {
      if (huSeats.includes(0)) {
        // Offer player Hu prompt!
        promptPlayerClaim(discarderSeat, tile, optsBySeat[0]);
        return;
      }
      const winner = huSeats[0];
      finishRoundWin(winner, discarderSeat, tile, false, false);
      return;
    }

    // 2. Check Player claim prompt (if player has Pon/Kan/Chi)
    if (optsBySeat[0]) {
      // Wait: if an AI wants to Pon/Kan and player ONLY has Chi, Pon/Kan beats Chi!
      const playerHasPonOrKan = optsBySeat[0].canPon || optsBySeat[0].canKan;
      if (!playerHasPonOrKan) {
        for (let s = 1; s <= 3; s++) {
          if (optsBySeat[s] && (optsBySeat[s].canPon || optsBySeat[s].canKan)) {
            if (aiDecideClaim(s, tile, optsBySeat[s])) return;
          }
        }
      }
      promptPlayerClaim(discarderSeat, tile, optsBySeat[0]);
      return;
    }

    // 3. Check AI Pon/Kan then Chi
    for (let s = 1; s <= 3; s++) {
      if (optsBySeat[s] && (optsBySeat[s].canPon || optsBySeat[s].canKan)) {
        if (aiDecideClaim(s, tile, optsBySeat[s])) return;
      }
    }
    const nextSeat = (discarderSeat + 1) % 4;
    if (nextSeat !== 0 && optsBySeat[nextSeat]?.chiCombos.length > 0) {
      if (aiDecideClaim(nextSeat, tile, optsBySeat[nextSeat])) return;
    }

    // No claims -> advance to next seat draw
    advanceTurn((discarderSeat + 1) % 4);
  }

  function promptPlayerClaim(discardedBy, tile, options) {
    const game = store.game;
    game.phase = "claim";
    const callHint = evaluateCallDecision(0, tile, options, game);
    game.pendingClaim = { discardedBy, tile, options, callHint };
    store.ui.showChiPicker = false;
    refreshAnalysis();
    onRenderAll();
    audio.playChime([587.33], 0.05);
  }

  function aiDecideClaim(seat, tile, options) {
    const game = store.game;
    const decision = chooseAiClaim(seat, tile, options, game, store.settings.aiLevel);
    if (decision.action === "kan") {
      applyKanClaim(seat, game.lastDiscard.seat, tile);
      return true;
    }
    if (decision.action === "pon") {
      applyPonClaim(seat, game.lastDiscard.seat, tile);
      return true;
    }
    if (decision.action === "chi" && decision.combo) {
      applyChiClaim(seat, game.lastDiscard.seat, tile, decision.combo);
      return true;
    }
    return false;
  }

  function removeLastDiscardFromRiver(fromSeat, tile) {
    const game = store.game;
    const r = game.players[fromSeat].discards;
    if (r.length > 0 && r[r.length - 1] === tile) r.pop();
    game.lastDiscard = null;
  }

  function applyPonClaim(seat, fromSeat, tile) {
    const game = store.game;
    const p = game.players[seat];
    removeLastDiscardFromRiver(fromSeat, tile);
    for (let k = 0; k < 2; k++) {
      const idx = p.hand.indexOf(tile);
      if (idx >= 0) p.hand.splice(idx, 1);
    }
    p.melds.push({ type: "pon", tiles: [tile, tile, tile], fromSeat });
    p.hand = sortTiles(p.hand);
    p.drawnTile = null;
    game.turnSeat = seat;
    game.phase = "discard";
    game.pendingClaim = null;
    onCallout(seat === 0 ? "碰！" : `${p.name} 碰！`, "gold");
    audio.playClack(1.18, 0.28);
    refreshAnalysis();
    onRenderAll();
    if (seat !== 0) scheduler.schedule(() => aiTakeTurn(), delay("discard"));
  }

  function applyChiClaim(seat, fromSeat, tile, combo) {
    const game = store.game;
    const p = game.players[seat];
    removeLastDiscardFromRiver(fromSeat, tile);
    for (const u of combo.use) {
      const idx = p.hand.indexOf(u);
      if (idx >= 0) p.hand.splice(idx, 1);
    }
    p.melds.push({ type: "chi", tiles: sortTiles(combo.all), fromSeat });
    p.hand = sortTiles(p.hand);
    p.drawnTile = null;
    game.turnSeat = seat;
    game.phase = "discard";
    game.pendingClaim = null;
    store.ui.showChiPicker = false;
    onCallout(seat === 0 ? "吃！" : `${p.name} 吃！`, "gold");
    audio.playClack(1.08, 0.26);
    refreshAnalysis();
    onRenderAll();
    if (seat !== 0) scheduler.schedule(() => aiTakeTurn(), delay("discard"));
  }

  function applyKanClaim(seat, fromSeat, tile) {
    const game = store.game;
    const p = game.players[seat];
    removeLastDiscardFromRiver(fromSeat, tile);
    for (let k = 0; k < 3; k++) {
      const idx = p.hand.indexOf(tile);
      if (idx >= 0) p.hand.splice(idx, 1);
    }
    p.melds.push({ type: "kan", tiles: [tile, tile, tile, tile], fromSeat });
    p.hand = sortTiles(p.hand);
    game.turnSeat = seat;
    game.phase = "discard";
    game.pendingClaim = null;
    onCallout(seat === 0 ? "槓！" : `${p.name} 槓！`, "gold");
    audio.playClack(1.3, 0.3);
    const rep = drawFromWall(seat, true);
    if (!rep) return;
    p.hand = sortTiles(p.hand);
    refreshAnalysis();
    onRenderAll();
    if (seat !== 0) scheduler.schedule(() => aiTakeTurn(), delay("discard"));
  }

  function applySelfAnkan(seat, tile) {
    const game = store.game;
    const p = game.players[seat];
    for (let k = 0; k < 4; k++) {
      const idx = p.hand.indexOf(tile);
      if (idx >= 0) p.hand.splice(idx, 1);
    }
    p.melds.push({ type: "ankan", tiles: [tile, tile, tile, tile], fromSeat: seat });
    p.drawnTile = null;
    onCallout(seat === 0 ? "暗槓！" : `${p.name} 暗槓！`, "gold");
    audio.playClack(1.32, 0.28);
    const rep = drawFromWall(seat, true);
    if (!rep) return;
    refreshAnalysis();
    onRenderAll();
    if (seat !== 0) scheduler.schedule(() => aiTakeTurn(), delay("discard"));
  }

  function applySelfKakan(seat, meldIndex, tile) {
    const game = store.game;
    const p = game.players[seat];
    // Check 搶槓 (opponent can win on kakan tile)
    for (let off = 1; off <= 3; off++) {
      const s = (seat + off) % 4;
      const opp = game.players[s];
      const cnt = tilesToCounts34(opp.hand);
      cnt[tile]++;
      if (isWinningHand(cnt, 5 - opp.melds.length)) {
        finishRoundWin(s, seat, tile, false, true);
        return;
      }
    }
    const idx = p.hand.indexOf(tile);
    if (idx >= 0) p.hand.splice(idx, 1);
    p.melds[meldIndex].type = "kan";
    p.melds[meldIndex].tiles.push(tile);
    p.drawnTile = null;
    onCallout(seat === 0 ? "加槓！" : `${p.name} 加槓！`, "gold");
    audio.playClack(1.26, 0.28);
    const rep = drawFromWall(seat, true);
    if (!rep) return;
    refreshAnalysis();
    onRenderAll();
    if (seat !== 0) scheduler.schedule(() => aiTakeTurn(), delay("discard"));
  }

  function playerClaimPass() {
    const game = store.game;
    if (!game || game.phase !== "claim" || !game.pendingClaim) return;
    const { discardedBy, tile } = game.pendingClaim;
    game.pendingClaim = null;
    game.phase = "discard";
    store.ui.showChiPicker = false;

    // Check remaining AI Pon/Kan (if player held Pon/Kan and passed)
    for (let s = 1; s <= 3; s++) {
      if (s === discardedBy) continue;
      const p = game.players[s];
      const c = tilesToCounts34(p.hand);
      const canPon = c[tile] >= 2;
      const canKan = c[tile] >= 3 && game.wall.length > DEAD_WALL_COUNT;
      if (canPon || canKan) {
        if (aiDecideClaim(s, tile, { canHu: false, canPon, canKan, chiCombos: [] })) return;
      }
    }
    const nextSeat = (discardedBy + 1) % 4;
    if (nextSeat !== 0) {
      const pNext = game.players[nextSeat];
      const chi = getChiCombos(pNext.hand, tile);
      if (chi.length > 0 && aiDecideClaim(nextSeat, tile, { canHu: false, canPon: false, canKan: false, chiCombos: chi })) return;
    }

    advanceTurn(nextSeat);
  }

  function advanceTurn(nextSeat) {
    const game = store.game;
    if (!game || game.phase === "over") return;
    if (game.wall.length <= DEAD_WALL_COUNT) {
      finishRoundDraw();
      return;
    }
    game.turnSeat = nextSeat;
    game.phase = "discard";
    const drawn = drawFromWall(nextSeat, false);
    if (drawn === null) return;

    refreshAnalysis();
    onRenderAll();

    if (nextSeat !== 0) {
      scheduler.schedule(() => aiTakeTurn(), delay("discard"));
    } else {
      audio.playClack(0.84, 0.16);
      // Play soft chime if tenpai or tsumo!
      const selfAct = getPlayerSelfActions();
      if (selfAct.canTsumo) audio.playChime([523.25, 659.25, 783.99], 0.08);
    }
  }

  function aiTakeTurn() {
    const game = store.game;
    if (!game || game.phase !== "discard" || game.turnSeat === 0) return;
    const seat = game.turnSeat;
    const p = game.players[seat];
    const needMelds = 5 - p.melds.length;
    if (isWinningHand(tilesToCounts34(p.hand), needMelds)) {
      finishRoundWin(seat, seat, p.drawnTile ?? p.hand[p.hand.length - 1], true, false);
      return;
    }
    // Fair self-kong decision scaled by AI level
    const kongChoice = chooseAiSelfKong(seat, game, store.settings.aiLevel);
    if (kongChoice.type === "ankan") {
      applySelfAnkan(seat, kongChoice.tile);
      return;
    }
    if (kongChoice.type === "kakan") {
      applySelfKakan(seat, kongChoice.meldIndex, kongChoice.tile);
      return;
    }

    const chosen = chooseAiDiscard(p.hand, p.melds, game, seat, store.settings.aiLevel);
    executeDiscard(seat, chosen);
  }

  function finishRoundWin(winnerSeat, fromSeat, winTile, isTsumo, isRobKong) {
    const game = store.game;
    game.phase = "over";
    game.hasEnded = true;
    const winner = game.players[winnerSeat];
    const hand17 = isTsumo ? winner.hand.slice() : winner.hand.concat([winTile]);
    const isDealer = winnerSeat === game.dealerSeat;
    const isHaitei = game.wall.length <= DEAD_WALL_COUNT && isTsumo;
    const isRinshan = !!winner.lastDrawRinshan && isTsumo;

    const scoreRes = scoreTaiwanHand({
      hand17,
      openMelds: winner.melds,
      flowers: winner.flowers,
      winTile,
      isTsumo,
      seatWind: seatWindOf(winnerSeat, game.dealerSeat),
      roundWind: game.roundWind,
      isDealer,
      dealerStreak: game.dealerStreak,
      isRinshan,
      isHaitei,
      isRobKong
    });

    const deltas = [0, 0, 0, 0];
    if (isTsumo) {
      for (let s = 0; s < 4; s++) {
        if (s === winnerSeat) continue;
        // If loser is dealer, add dealer stake
        let pay = scoreRes.totalPoints;
        if (!isDealer && s === game.dealerSeat) {
          pay += (1 + game.dealerStreak * 2) * TAI_POINTS;
        }
        deltas[s] -= pay;
        deltas[winnerSeat] += pay;
      }
    } else {
      let pay = scoreRes.totalPoints;
      if (!isDealer && fromSeat === game.dealerSeat) {
        pay += (1 + game.dealerStreak * 2) * TAI_POINTS;
      }
      deltas[fromSeat] -= pay;
      deltas[winnerSeat] += pay;
    }

    for (let s = 0; s < 4; s++) store.match.scores[s] += deltas[s];
    store.stats.handsPlayed++;
    onSaveStorage();

    // Update dealer rotation for next hand
    const nextIsStreak = isDealer;
    const nextDealer = isDealer ? game.dealerSeat : (game.dealerSeat + 1) % 4;
    const nextStreak = isDealer ? game.dealerStreak + 1 : 0;
    let nextRoundWind = game.roundWind;
    if (!isDealer && nextDealer === 0) nextRoundWind = (nextRoundWind + 1) % 4;

    // Snapshot player 0's hand distance at round end for friendly summary
    const p0End = game.players[0];
    const p0EndAnalysis = winnerSeat === 0
      ? { shanten: -1, waits: [] }
      : analyzeHand16(p0End.hand, p0End.melds.length, getVisibleCounts(game, 0));

    game.pendingResult = {
      kind: "win",
      winnerSeat,
      fromSeat,
      winTile,
      isTsumo,
      isRobKong,
      hand17: sortTiles(hand17),
      scoreRes,
      deltas,
      nextDealer,
      nextStreak,
      nextRoundWind,
      nextIsStreak,
      player0EndShanten: p0EndAnalysis.shanten,
      player0EndWaits: p0EndAnalysis.waits.map(w => w.tile)
    };

    onCallout(isTsumo ? `${winner.name === "你" ? "" : winner.name + " "}自摸！` : `${winner.name === "你" ? "" : winner.name + " "}胡牌！`, "win");
    audio.playChime([523.25, 659.25, 783.99, 1046.5], 0.09);

    store.ui.activeResTab = "summary";
    onRenderAll();
    scheduler.schedule(() => onOpenResult(), 900);
  }

  function finishRoundDraw() {
    const game = store.game;
    game.phase = "over";
    game.hasEnded = true;
    store.stats.handsPlayed++;
    onSaveStorage();

    const tenpaiSeats = [];
    for (let s = 0; s < 4; s++) {
      const p = game.players[s];
      if (calcShanten(tilesToCounts34(p.hand), p.melds.length) === 0) tenpaiSeats.push(s);
    }

    const p0End = game.players[0];
    const p0EndAnalysis = analyzeHand16(p0End.hand, p0End.melds.length, getVisibleCounts(game, 0));

    game.pendingResult = {
      kind: "draw",
      tenpaiSeats,
      deltas: [0, 0, 0, 0],
      nextDealer: game.dealerSeat,
      nextStreak: game.dealerStreak + 1,
      nextRoundWind: game.roundWind,
      nextIsStreak: true,
      player0EndShanten: p0EndAnalysis.shanten,
      player0EndWaits: p0EndAnalysis.waits.map(w => w.tile)
    };
    onCallout("流局（臭莊）", "gold");
    audio.playChime([392, 329.63], 0.14);
    store.ui.activeResTab = "summary";
    onRenderAll();
    scheduler.schedule(() => onOpenResult(), 850);
  }

  function goToNextRound() {
    const game = store.game;
    if (game && game.pendingResult) {
      store.match.dealerSeat = game.pendingResult.nextDealer;
      store.match.dealerStreak = game.pendingResult.nextStreak;
      store.match.roundWind = game.pendingResult.nextRoundWind;
      store.match.handNumber++;
    }
    startNewRound(false);
  }

  return {
    startNewRound,
    drawFromWall,
    refreshAnalysis,
    getPlayerSelfActions,
    getDisplayHand0,
    playerDiscard,
    executeDiscard,
    resolveAfterDiscard,
    promptPlayerClaim,
    aiDecideClaim,
    removeLastDiscardFromRiver,
    applyPonClaim,
    applyChiClaim,
    applyKanClaim,
    applySelfAnkan,
    applySelfKakan,
    playerClaimPass,
    advanceTurn,
    aiTakeTurn,
    finishRoundWin,
    finishRoundDraw,
    goToNextRound
  };
}
