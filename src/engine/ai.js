import { DEAD_WALL_COUNT, clampAiLevel } from "./constants.js";

import { tileSuit, tileRank, isHonor, seatWindOf, tilesToCounts34 } from "./tiles.js";

import { isWinningHand, calcShanten, getSelfKongOptions } from "./shanten.js";

import { scoreTaiwanHand } from "./scoring.js";

import { getVisibleCounts, analyzeHand16, analyzeDiscards17, evaluateCallDecision } from "./analyzer.js";

// Strictly public-information-only danger evaluator (NEVER peeks at opponent hands or wall contents)
export function evaluateAiTableDanger(state, seat, visible) {
  if (!state || !state.players) {
    return { wallLeft: 50, maxThreat: 0, totalThreat: 0, opps: [], tileDangerScore: () => 0 };
  }
  const wallLeft = Math.max(0, (state.wall ? state.wall.length : 60) - DEAD_WALL_COUNT);
  const opps = [];
  let maxThreat = 0;
  let totalThreat = 0;

  for (let s = 0; s < 4; s++) {
    if (s === seat) continue;
    const pl = state.players[s];
    if (!pl) continue;
    const melds = pl.melds || [];
    const meldsCount = melds.length;
    const discards = pl.discards || [];
    const discardsSet = new Set(discards);

    let threat = 0.2;
    if (meldsCount === 0) {
      threat = wallLeft < 18 ? 3.0 : (wallLeft < 30 ? 1.8 : (wallLeft < 44 ? 0.8 : 0.2));
    } else if (meldsCount === 1) {
      threat = 1.2 + (wallLeft < 24 ? 2.0 : (wallLeft < 40 ? 1.0 : 0.3));
    } else if (meldsCount === 2) {
      threat = 3.2 + (wallLeft < 28 ? 2.0 : (wallLeft < 44 ? 1.0 : 0.4));
    } else if (meldsCount === 3) {
      threat = 5.8 + (wallLeft < 36 ? 1.8 : 0.8);
    } else {
      threat = 8.5;
    }

    if (s === state.dealerSeat) {
      threat *= 1.15 + Math.min(0.35, (state.dealerStreak || 0) * 0.12);
    }

    let flushSuit = -1;
    let isToitoiLikely = false;
    if (meldsCount >= 2) {
      const suitCounts = [0, 0, 0];
      let allPonKan = true;
      for (const m of melds) {
        if (m.type !== "pon" && m.type !== "kan" && m.type !== "ankan") allPonKan = false;
        if (m.tiles && m.tiles.length > 0 && m.tiles[0] < 27) {
          suitCounts[tileSuit(m.tiles[0])]++;
        }
      }
      const activeSuits = [];
      for (let st = 0; st < 3; st++) if (suitCounts[st] > 0) activeSuits.push(st);
      if (activeSuits.length === 1) {
        const S = activeSuits[0];
        let otherDiscards = 0;
        let sameDiscards = 0;
        for (const d of discards) {
          if (d < 27) {
            if (tileSuit(d) === S) sameDiscards++;
            else otherDiscards++;
          }
        }
        if (otherDiscards >= 4 && sameDiscards <= 1) {
          flushSuit = S;
          threat += 1.6;
        }
      }
      if (allPonKan) {
        isToitoiLikely = true;
        threat += 1.0;
      }
    }

    opps.push({ seat: s, meldsCount, discardsSet, threat, flushSuit, isToitoiLikely });
    if (threat > maxThreat) maxThreat = threat;
    totalThreat += threat;
  }

  function tileDangerScore(d) {
    if (isHonor(d) && visible[d] >= 4) return 0;
    const remOther = Math.max(0, 4 - visible[d]);
    let sum = 0;
    for (const opp of opps) {
      if (opp.discardsSet.has(d)) {
        sum += 0.05 * opp.threat;
        continue;
      }
      let risk = 0;
      if (isHonor(d)) {
        const isOppYaku =
          d >= 31 ||
          d === 27 + seatWindOf(opp.seat, state.dealerSeat) ||
          d === 27 + state.roundWind;
        if (remOther <= 0) risk = 0;
        else if (remOther === 1) risk = 0.35;
        else if (remOther === 2) risk = (opp.isToitoiLikely || opp.flushSuit !== -1) ? 1.7 : 1.2;
        else risk = (isOppYaku || opp.isToitoiLikely || opp.flushSuit !== -1) ? 2.8 : 2.1;
      } else {
        const s = tileSuit(d);
        const r = tileRank(d);
        const off = s * 9;
        risk = (r === 1 || r === 9) ? 1.2 : ((r === 2 || r === 8) ? 2.0 : ((r === 3 || r === 7) ? 2.7 : 3.3));

        // Suji reduction against opponent's public discards
        const ds = opp.discardsSet;
        if ((r === 1 && ds.has(off + 3)) || (r === 9 && ds.has(off + 5))) {
          risk *= 0.45;
        } else if ((r === 2 || r === 8) && ds.has(off + 4)) {
          risk *= 0.55;
        } else if ((r === 3 && ds.has(off + 5)) || (r === 7 && ds.has(off + 3))) {
          risk *= 0.62;
        } else if ((r === 4 || r === 5 || r === 6) && ds.has(off + r - 4) && ds.has(off + r + 2)) {
          risk *= 0.52;
        }

        // Kabe (wall blockade) via public visible counts + AI's own hand
        if ((r === 1 && visible[off + 1] >= 4) || (r === 9 && visible[off + 7] >= 4)) {
          risk *= 0.35;
        } else if ((r === 2 && visible[off + 2] >= 4) || (r === 8 && visible[off + 6] >= 4)) {
          risk *= 0.50;
        } else if ((r === 1 && visible[off + 2] >= 4) || (r === 9 && visible[off + 6] >= 4)) {
          risk *= 0.60;
        }

        // Flush reading
        if (opp.flushSuit === s) risk *= 1.9;
        else if (opp.flushSuit !== -1 && opp.flushSuit !== s) risk *= 0.30;

        // Remaining unseen copies
        if (remOther === 0) risk *= 0.65;
        else if (remOther === 1) risk *= 0.85;
      }
      sum += risk * opp.threat;
    }
    return sum;
  }

  return { wallLeft, maxThreat, totalThreat, opps, tileDangerScore };
}

export function evaluateTenpaiEV(handWithoutD, ukeire, openMelds, flowers, seatWind, roundWind, isDealer, dealerStreak) {
  let ev = 0;
  for (const u of ukeire) {
    if (u.remaining <= 0) continue;
    const sc = scoreTaiwanHand({
      hand17: handWithoutD.concat([u.tile]),
      openMelds,
      flowers,
      winTile: u.tile,
      isTsumo: false,
      seatWind,
      roundWind,
      isDealer,
      dealerStreak
    });
    ev += u.remaining * (1 + sc.totalTai * 0.34);
  }
  return ev;
}

export function evaluateYakuPotential(countsAfter, openMelds, seatWind, roundWind) {
  let score = 0;
  const suitTotals = [0, 0, 0];
  let honorTotal = 0;
  let totalTiles = 0;
  let ponKanMelds = 0;
  let chiMelds = 0;

  for (let s = 0; s < 3; s++) {
    const off = s * 9;
    for (let i = 0; i < 9; i++) {
      suitTotals[s] += countsAfter[off + i];
      totalTiles += countsAfter[off + i];
    }
  }
  for (let h = 27; h < 34; h++) {
    const c = countsAfter[h];
    honorTotal += c;
    totalTiles += c;
    const isYaku = h >= 31 || h === 27 + seatWind || h === 27 + roundWind;
    if (isYaku) {
      if (c >= 3) score += 16;
      else if (c === 2) score += 6.5;
    }
  }
  for (const m of openMelds) {
    if (m.type === "chi") chiMelds++;
    else ponKanMelds++;
    const rep = m.tiles[0];
    if (rep >= 27 && rep < 34) {
      honorTotal += 3;
    } else if (rep < 27) {
      suitTotals[tileSuit(rep)] += 3;
    }
    totalTiles += 3;
  }

  // Natural flush synergy (混一色 / 清一色)
  let bestSuit = 0;
  for (let s = 1; s < 3; s++) {
    if (suitTotals[s] > suitTotals[bestSuit]) bestSuit = s;
  }
  const flushTiles = suitTotals[bestSuit] + honorTotal;
  if (flushTiles >= 13 && totalTiles > 0) {
    const offSuitTiles = totalTiles - flushTiles;
    score += (flushTiles - 12) * 8.5 - offSuitTiles * 5.5;
    if (honorTotal === 0) score += 6;
  }

  // Natural toitoi synergy (碰碰胡)
  if (ponKanMelds >= 2 && chiMelds === 0) {
    let pairsOrTrips = 0;
    for (let t = 0; t < 34; t++) {
      if (countsAfter[t] >= 2) pairsOrTrips++;
    }
    score += ponKanMelds * 4.5 + pairsOrTrips * 3.0;
  }

  return score;
}

// Average live tenpai wait width achieved upon advancing from 1-shanten
export function evaluateOneShantenLookahead(countsAfter, ukeire, openCount, visible) {
  const topUkeire = ukeire
    .filter(u => u.remaining > 0)
    .slice()
    .sort((a, b) => b.remaining - a.remaining)
    .slice(0, 8);
  if (topUkeire.length === 0) return 0;

  const needMelds = 5 - openCount;
  let weightedSum = 0;
  let totalRem = 0;

  for (const uObj of topUkeire) {
    const u = uObj.tile;
    const remU = uObj.remaining;
    countsAfter[u]++;
    let bestWaitForU = 0;

    // Collect unique tiles to discard back to 16 (or equivalent)
    for (let d2 = 0; d2 < 34; d2++) {
      if (countsAfter[d2] === 0) continue;
      countsAfter[d2]--;
      if (calcShanten(countsAfter, openCount) === 0) {
        // Test only relevant candidate wait tiles
        let waitCount = 0;
        for (let h = 27; h < 34; h++) {
          if (countsAfter[h] === 0) continue;
          const remT = Math.max(0, 4 - visible[h] - (h === u ? 1 : 0));
          if (remT <= 0) continue;
          countsAfter[h]++;
          if (isWinningHand(countsAfter, needMelds)) waitCount += remT;
          countsAfter[h]--;
        }
        for (let s = 0; s < 3; s++) {
          const off = s * 9;
          let mask = 0;
          for (let i = 0; i < 9; i++) {
            if (countsAfter[off + i] > 0) {
              for (let k = Math.max(0, i - 2); k <= Math.min(8, i + 2); k++) {
                mask |= (1 << k);
              }
            }
          }
          for (let i = 0; i < 9; i++) {
            if (!(mask & (1 << i))) continue;
            const t = off + i;
            const remT = Math.max(0, 4 - visible[t] - (t === u ? 1 : 0));
            if (remT <= 0) continue;
            countsAfter[t]++;
            if (isWinningHand(countsAfter, needMelds)) waitCount += remT;
            countsAfter[t]--;
          }
        }
        if (waitCount > bestWaitForU) bestWaitForU = waitCount;
      }
      countsAfter[d2]++;
    }

    countsAfter[u]--;
    weightedSum += remU * bestWaitForU;
    totalRem += remU;
  }

  return totalRem > 0 ? weightedSum / totalRem : 0;
}

export function chooseAiDiscard(hand, openMelds, state, seat = 0, aiLevel = 3, rng = Math.random) {
  const analysis = analyzeDiscards17(hand, openMelds, state, seat, { skipExplanations: true });
  const candidates = analysis.candidates;
  if (candidates.length <= 1) return candidates[0].tile;

  const lv = clampAiLevel(aiLevel);
  const best = analysis.best;
  const bestShanten = best.shanten;
  const sameShanten = candidates.filter(c => c.shanten === bestShanten);
  const stepBack = candidates.filter(c => c.shanten === bestShanten + 1);

  if (lv === 1) {
    const r = rng();
    if (r < 0.24 && stepBack.length > 0) {
      const pick = Math.floor(rng() * Math.min(4, stepBack.length));
      return stepBack[pick].tile;
    }
    if (r < 0.72 && sameShanten.length >= 2) {
      const maxIdx = Math.min(sameShanten.length - 1, 5);
      const pick = 1 + Math.floor(rng() * maxIdx);
      return sameShanten[pick].tile;
    }
    return sameShanten[0].tile;
  }

  if (lv === 2) {
    if (rng() < 0.10 && bestShanten >= 1 && stepBack.length > 0) {
      return stepBack[0].tile;
    }
    const pool = sameShanten.slice(0, Math.min(4, sameShanten.length));
    let bestTile = pool[0].tile;
    let bestVal = -Infinity;
    for (const c of pool) {
      const v = c.totalUkeire * 60 + c.shapeScore + (rng() - 0.5) * 320;
      if (v > bestVal) {
        bestVal = v;
        bestTile = c.tile;
      }
    }
    return bestTile;
  }

  if (lv === 3) {
    const style = state?.players?.[seat]?.style || "";
    if (style === "flexible" && sameShanten.length > 1) {
      if (best.totalUkeire - sameShanten[1].totalUkeire <= 2 && rng() < 0.30) {
        return sameShanten[1].tile;
      }
    }
    if (style === "menzen") {
      let pick = best;
      let pickScore = best.compositeScore + 3 * best.safety.level;
      for (const c of sameShanten) {
        if (best.totalUkeire - c.totalUkeire === 0) {
          const sc = c.compositeScore + 3 * c.safety.level;
          if (sc > pickScore) {
            pickScore = sc;
            pick = c;
          }
        }
      }
      return pick.tile;
    }
    return best.tile;
  }

  // Lv.4 & Lv.5: Fair public-info danger, tenpai EV, yaku synergy & lookahead
  const counts = tilesToCounts34(hand);
  const visible = state ? getVisibleCounts(state, seat) : counts.slice();
  const danger = evaluateAiTableDanger(state, seat, visible);
  const seatWind = state ? seatWindOf(seat, state.dealerSeat) : 0;
  const roundWind = state ? state.roundWind : 0;
  const isDealer = state ? seat === state.dealerSeat : false;
  const dealerStreak = state ? (state.dealerStreak || 0) : 0;
  const flowers = state?.players?.[seat]?.flowers || [];

  function removeOneCopy(arr, tile) {
    const copy = arr.slice();
    const idx = copy.indexOf(tile);
    if (idx >= 0) copy.splice(idx, 1);
    return copy;
  }

  if (lv === 4) {
    const pool = (bestShanten >= 3 && danger.maxThreat >= 6.5 && stepBack.length > 0)
      ? sameShanten.concat(stepBack)
      : sameShanten;
    const defWeight = bestShanten === 0
      ? 4
      : (bestShanten === 1
        ? (danger.maxThreat >= 4.0 ? 12 : 4)
        : (danger.maxThreat >= 4.5 ? 28 : (danger.maxThreat >= 3.0 ? 16 : 5)));

    let bestTile = pool[0].tile;
    let bestScore = -Infinity;
    for (const c of pool) {
      counts[c.tile]--;
      let sc = -c.shanten * 10000;
      if (c.shanten === 0) {
        sc += evaluateTenpaiEV(removeOneCopy(hand, c.tile), c.ukeire, openMelds, flowers, seatWind, roundWind, isDealer, dealerStreak) * 115;
      } else {
        sc += c.totalUkeire * 100;
      }
      sc += c.shapeScore * 1.35 + evaluateYakuPotential(counts, openMelds, seatWind, roundWind);
      sc -= danger.tileDangerScore(c.tile) * defWeight;
      counts[c.tile]++;
      if (sc > bestScore) {
        bestScore = sc;
        bestTile = c.tile;
      }
    }
    return bestTile;
  }

  // Lv.5 雀聖: Betaori fold check + 1-shanten lookahead + mawashi-uchi fallback
  const shouldFold =
    (bestShanten >= 3 && (danger.maxThreat >= 4.5 || (danger.wallLeft < 24 && danger.maxThreat >= 2.8))) ||
    (bestShanten >= 2 && (danger.maxThreat >= 6.2 || (danger.wallLeft < 18 && danger.maxThreat >= 4.2))) ||
    (bestShanten === 1 && best.totalUkeire <= 4 && danger.maxThreat >= 7.5 && danger.wallLeft < 14);

  if (shouldFold) {
    let bestTile = candidates[0].tile;
    let bestFoldScore = -Infinity;
    for (const c of candidates) {
      const foldScore = -danger.tileDangerScore(c.tile) * 1000 - c.shanten * 40 + c.totalUkeire * 2;
      if (foldScore > bestFoldScore) {
        bestFoldScore = foldScore;
        bestTile = c.tile;
      }
    }
    return bestTile;
  }

  const lookaheadMap = new Map();
  if (bestShanten === 1) {
    const lookPool = sameShanten
      .filter(c => sameShanten[0].totalUkeire - c.totalUkeire <= 6)
      .slice(0, 3);
    for (const c of lookPool) {
      counts[c.tile]--;
      lookaheadMap.set(c.tile, evaluateOneShantenLookahead(counts, c.ukeire, openMelds.length, visible));
      counts[c.tile]++;
    }
  }

  const defWeight5 = bestShanten === 0
    ? (danger.maxThreat >= 5.5 ? 10 : 4)
    : (bestShanten === 1
      ? (danger.maxThreat >= 5.5 ? 18 : (danger.maxThreat >= 3.5 ? 9 : 3))
      : (danger.maxThreat >= 4.5 ? 40 : (danger.maxThreat >= 2.8 ? 16 : 4)));

  let chosenObj = sameShanten[0];
  let bestScore5 = -Infinity;
  for (const c of sameShanten) {
    counts[c.tile]--;
    let sc = -c.shanten * 10000;
    if (c.shanten === 0) {
      sc += evaluateTenpaiEV(removeOneCopy(hand, c.tile), c.ukeire, openMelds, flowers, seatWind, roundWind, isDealer, dealerStreak) * 130;
    } else {
      sc += c.totalUkeire * 100;
    }
    if (lookaheadMap.has(c.tile)) {
      sc += lookaheadMap.get(c.tile) * 16;
    }
    sc += c.shapeScore * 1.5 + evaluateYakuPotential(counts, openMelds, seatWind, roundWind) * 1.4;
    sc -= danger.tileDangerScore(c.tile) * defWeight5;
    counts[c.tile]++;
    if (sc > bestScore5) {
      bestScore5 = sc;
      chosenObj = c;
    }
  }

  // Mawashi-uchi (兜牌) fallback when forced to push a dangerous tile while far from tenpai
  if (bestShanten >= 2 && danger.maxThreat >= 5.0 && stepBack.length > 0) {
    const chosenRisk = danger.tileDangerScore(chosenObj.tile);
    if (chosenRisk >= 14) {
      let safeFallback = null;
      let safeScore = -Infinity;
      for (const sb of stepBack) {
        const r = danger.tileDangerScore(sb.tile);
        if (r <= 1.5) {
          const sc = sb.totalUkeire * 10 - r * 50 + sb.shapeScore;
          if (sc > safeScore) {
            safeScore = sc;
            safeFallback = sb;
          }
        }
      }
      if (safeFallback) return safeFallback.tile;
    }
  }

  return chosenObj.tile;
}

export function evaluatePostCallBestDiscard(handAfterCall, newOpenCount, visible) {
  const counts = tilesToCounts34(handAfterCall);
  let minShantenAfter = 99;
  let maxUkeireAfter = -1;
  for (let d = 0; d < 34; d++) {
    if (counts[d] === 0) continue;
    counts[d]--;
    const s = calcShanten(counts, newOpenCount);
    if (s <= minShantenAfter) {
      let ukeire = 0;
      for (let t = 0; t < 34; t++) {
        const rem = Math.max(0, 4 - visible[t]);
        if (rem <= 0) continue;
        counts[t]++;
        if (calcShanten(counts, newOpenCount) < s) ukeire += rem;
        counts[t]--;
      }
      if (s < minShantenAfter || ukeire > maxUkeireAfter) {
        minShantenAfter = s;
        maxUkeireAfter = ukeire;
      }
    }
    counts[d]++;
  }
  return { minShantenAfter, maxUkeireAfter };
}

export function chooseAiClaim(seat, tile, options, state, aiLevel = 3, rng = Math.random) {
  const lv = clampAiLevel(aiLevel);
  const p = state.players[seat];
  const rec = evaluateCallDecision(seat, tile, options, state);

  if (lv === 1) {
    if (rec.action !== "pass") {
      return rng() < 0.55 ? { action: rec.action, combo: rec.combo } : { action: "pass" };
    }
    if (rng() < 0.30) {
      if (options.canPon) return { action: "pon" };
      if (options.chiCombos && options.chiCombos.length > 0) return { action: "chi", combo: options.chiCombos[0] };
    }
    return { action: "pass" };
  }

  if (lv === 2) {
    if (rec.action !== "pass") {
      return rng() < 0.72 ? { action: rec.action, combo: rec.combo } : { action: "pass" };
    }
    if (rng() < 0.12) {
      if (options.canPon) return { action: "pon" };
      if (options.chiCombos && options.chiCombos.length > 0) return { action: "chi", combo: options.chiCombos[0] };
    }
    return { action: "pass" };
  }

  if (lv === 3) {
    const style = p.style;
    const isAgg = style === "aggressive";
    const isMenzen = style === "menzen";
    if (rec.action === "kan" && (isAgg || rng() < 0.55)) {
      return { action: "kan" };
    }
    if (rec.action === "pon") {
      const should = isAgg ? true : (isMenzen ? (tile >= 31 || tile === 27 + seatWindOf(seat, state.dealerSeat) || p.melds.length > 0) : rng() < 0.8);
      if (should) return { action: "pon" };
    }
    if (rec.action === "chi" && rec.combo) {
      const should = isAgg ? true : (!isMenzen && rng() < 0.55);
      if (should) return { action: "chi", combo: rec.combo };
    }
    return { action: "pass" };
  }

  // Lv.4 & Lv.5: Exact post-call shanten/ukeire simulation + yaku & defense evaluation
  const baseCounts = tilesToCounts34(p.hand);
  const baseShanten = calcShanten(baseCounts, p.melds.length);
  const visible = getVisibleCounts(state, seat);
  const danger = evaluateAiTableDanger(state, seat, visible);
  const seatWind = seatWindOf(seat, state.dealerSeat);
  const roundWind = state.roundWind;
  const isMenzen = p.melds.every(m => m.type === "ankan");
  const isYakuTile = tile >= 31 || tile === 27 + seatWind || tile === 27 + roundWind;
  const threshold = lv === 5 ? 8 : 6;
  const chiMeldsCount = p.melds.filter(m => m.type === "chi").length;
  const ponKanMeldsCount = p.melds.length - chiMeldsCount;
  const suitedMelds = p.melds.filter(m => m.tiles && m.tiles[0] < 27).map(m => tileSuit(m.tiles[0]));
  const ownFlushSuit = suitedMelds.length >= 2 && suitedMelds.every(s => s === suitedMelds[0]) ? suitedMelds[0] : -1;

  let bestChoice = { action: "pass" };
  let bestScore = threshold;

  if (options.canKan && !(lv === 5 && danger.maxThreat >= 5.5)) {
    const tmp = p.hand.filter(t => t !== tile);
    const ns = calcShanten(tilesToCounts34(tmp), p.melds.length + 1);
    if (ns <= baseShanten) {
      let sc = (baseShanten - ns) * 24 + (isYakuTile ? 20 : 8) - (isMenzen ? 6 : 0) - danger.maxThreat * 1.4;
      if (ns === 0 && baseShanten > 0) sc += 12;
      if (sc > bestScore) {
        bestScore = sc;
        bestChoice = { action: "kan" };
      }
    }
  }

  if (options.canPon) {
    const tmp = p.hand.slice();
    for (let k = 0; k < 2; k++) {
      const idx = tmp.indexOf(tile);
      if (idx >= 0) tmp.splice(idx, 1);
    }
    const post = evaluatePostCallBestDiscard(tmp, p.melds.length + 1, visible);
    const blockedDefense = lv === 5 && danger.maxThreat >= 5.5 && post.minShantenAfter >= 2;
    const deadTenpai = post.minShantenAfter === 0 && post.maxUkeireAfter === 0;
    if (!blockedDefense && !deadTenpai) {
      const improves = post.minShantenAfter < baseShanten;
      let sc = (baseShanten - post.minShantenAfter) * 22 + post.maxUkeireAfter * 0.35;
      if (isYakuTile) sc += 24;
      if (isMenzen && !isYakuTile && post.minShantenAfter >= 2) sc -= (lv === 5 ? 16 : 13);
      if (chiMeldsCount === 0 && ponKanMeldsCount >= 1) sc += 6;
      if (ownFlushSuit !== -1 && (isHonor(tile) || tileSuit(tile) === ownFlushSuit)) sc += 10;
      if (ownFlushSuit !== -1 && !isHonor(tile) && tileSuit(tile) !== ownFlushSuit) sc -= 12;
      if (post.minShantenAfter === 0 && post.maxUkeireAfter >= 4) sc += 10;
      if (!improves && !isYakuTile) sc -= 14;
      if (danger.maxThreat >= 5.0 && post.minShantenAfter >= 2) sc -= 10;
      if (sc > bestScore) {
        bestScore = sc;
        bestChoice = { action: "pon" };
      }
    }
  }

  if (options.chiCombos && options.chiCombos.length > 0) {
    for (const combo of options.chiCombos) {
      const tmp = p.hand.slice();
      for (const u of combo.use) {
        const idx = tmp.indexOf(u);
        if (idx >= 0) tmp.splice(idx, 1);
      }
      const post = evaluatePostCallBestDiscard(tmp, p.melds.length + 1, visible);
      const blockedDefense = lv === 5 && danger.maxThreat >= 5.5 && post.minShantenAfter >= 2;
      const deadTenpai = post.minShantenAfter === 0 && post.maxUkeireAfter === 0;
      if (blockedDefense || deadTenpai) continue;
      const improves = post.minShantenAfter < baseShanten;
      let sc = (baseShanten - post.minShantenAfter) * 20 + post.maxUkeireAfter * 0.35;
      if (isMenzen && post.minShantenAfter >= 2) sc -= (lv === 5 ? 18 : 15);
      if (chiMeldsCount === 0 && ponKanMeldsCount >= 2) sc -= 12;
      if (ownFlushSuit !== -1 && tileSuit(tile) === ownFlushSuit) sc += 10;
      if (ownFlushSuit !== -1 && tileSuit(tile) !== ownFlushSuit) sc -= 14;
      if (post.minShantenAfter === 0 && post.maxUkeireAfter >= 4) sc += 10;
      if (!improves) sc -= 18;
      if (danger.maxThreat >= 5.0 && post.minShantenAfter >= 2) sc -= 10;
      if (sc > bestScore) {
        bestScore = sc;
        bestChoice = { action: "chi", combo };
      }
    }
  }

  return bestChoice;
}

export function chooseAiSelfKong(seat, state, aiLevel = 3, rng = Math.random) {
  if (!state || !state.wall || state.wall.length <= DEAD_WALL_COUNT) return { type: "none" };
  const p = state.players[seat];
  const kongs = getSelfKongOptions(p);
  if (kongs.ankan.length === 0 && kongs.kakan.length === 0) return { type: "none" };
  const lv = clampAiLevel(aiLevel);

  if (lv === 1) {
    if (kongs.ankan.length > 0 && rng() < 0.35) return { type: "ankan", tile: kongs.ankan[0] };
    if (kongs.kakan.length > 0 && rng() < 0.35) return { type: "kakan", meldIndex: kongs.kakan[0].meldIndex, tile: kongs.kakan[0].tile };
    return { type: "none" };
  }

  if (lv === 2) {
    if (kongs.ankan.length > 0 && rng() < 0.55) return { type: "ankan", tile: kongs.ankan[0] };
    if (kongs.kakan.length > 0 && rng() < 0.50) return { type: "kakan", meldIndex: kongs.kakan[0].meldIndex, tile: kongs.kakan[0].tile };
    return { type: "none" };
  }

  const analysis = analyzeDiscards17(p.hand, p.melds, state, seat, { skipExplanations: true });
  const bestBefore = analysis.best;
  const visible = getVisibleCounts(state, seat);
  const danger = evaluateAiTableDanger(state, seat, visible);

  if (kongs.ankan.length > 0) {
    const kt = kongs.ankan[0];
    const tmp = p.hand.filter(t => t !== kt);
    const ns = calcShanten(tilesToCounts34(tmp), p.melds.length + 1);
    let ok = ns <= bestBefore.shanten;
    if (ok && lv >= 4 && bestBefore.shanten === 0) {
      const post = analyzeHand16(tmp, p.melds.length + 1, visible);
      if (post.totalWaitCount < bestBefore.totalUkeire) ok = false;
    }
    if (ok && (lv >= 4 || rng() < 0.75)) {
      return { type: "ankan", tile: kt };
    }
  }

  if (kongs.kakan.length > 0) {
    const kk = kongs.kakan[0];
    const safeForKakan = lv === 3 || danger.maxThreat < (lv === 5 ? 3.5 : 4.5);
    if (safeForKakan) {
      const tmp = p.hand.slice();
      const idx = tmp.indexOf(kk.tile);
      if (idx >= 0) tmp.splice(idx, 1);
      const ns = calcShanten(tilesToCounts34(tmp), p.melds.length);
      if (ns <= bestBefore.shanten && (lv >= 4 || rng() < 0.65)) {
        return { type: "kakan", meldIndex: kk.meldIndex, tile: kk.tile };
      }
    }
  }

  return { type: "none" };
}
