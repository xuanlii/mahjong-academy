import { DEAD_WALL_COUNT, WINDS, NUM_ZH, SUIT_LABEL_ZH, TILE_NAMES, TILE_SHORT } from "./constants.js";

import { tileSuit, tileRank, isHonor, isTerminalOrHonor, seatWindOf, tilesToCounts34, formatTileGroup, formatTileList, formatUkeireSummary } from "./tiles.js";

import { calcShanten, encodeSuit, decodeSuit } from "./shanten.js";

export function shantenLabel(s) {
  if (s <= -1) return "胡牌！";
  if (s === 0) return "聽牌中";
  return `${s} 向聽`;
}

// Visible counts from a player's perspective (own hand + all melds + all discards)
export function getVisibleCounts(state, perspectiveSeat) {
  const vis = new Int8Array(34);
  const p = state.players[perspectiveSeat];
  if (p) {
    for (const t of p.hand) if (t < 34) vis[t]++;
  }
  for (let s = 0; s < 4; s++) {
    const pl = state.players[s];
    for (const d of pl.discards) if (d < 34) vis[d]++;
    for (const m of pl.melds) {
      if (m.type === "ankan" && s !== perspectiveSeat) {
        // Even opponent closed kong tiles are unseen unless revealed — in TW mahjong 暗槓 shows face-down/known
        for (const t of m.tiles) if (t < 34) vis[t]++;
      } else {
        for (const t of m.tiles) if (t < 34) vis[t]++;
      }
    }
  }
  return vis;
}

export function getOpponentDiscards(state, seat) {
  const sets = [];
  for (let s = 0; s < 4; s++) {
    if (s === seat) continue;
    sets.push(new Set(state.players[s].discards));
  }
  return sets;
}

// Extract concrete hand groups (melds, pairs, taatsu with wait types, isolated singles)
export function extractDetailedStructure(counts34, openMelds = []) {
  const melds = [];
  for (const m of openMelds) {
    const isAnkan = m.type === "ankan";
    melds.push({
      kind: m.type === "chi" ? "sequence" : (m.type === "pon" ? "triplet" : "kong"),
      tiles: m.tiles.slice(),
      open: !isAnkan,
      label: formatTileGroup(m.tiles)
    });
  }
  const pairs = [];
  const taatsu = [];
  const singles = [];

  // Honors
  for (let h = 27; h < 34; h++) {
    const v = counts34[h];
    if (v >= 3) {
      melds.push({ kind: "triplet", tiles: [h, h, h], open: false, label: formatTileGroup([h, h, h]) });
      if (v === 4) singles.push(h);
    } else if (v === 2) {
      pairs.push({ tiles: [h, h], label: formatTileGroup([h, h]), isHonor: true });
    } else if (v === 1) {
      singles.push(h);
    }
  }

  // Per-suit extraction choosing decomposition maximizing (2 * melds + taatsu)
  const suitBestCache = new Map();
  function extractSuitBest(counts34In, off) {
    const key = encodeSuit(counts34In, off);
    if (suitBestCache.has(key)) return suitBestCache.get(key);
    const work = decodeSuit(key);
    const curM = [];
    const curP = [];
    const curT = [];
    let bestScore = -1;
    let bestPlan = { melds: [], pairs: [], taatsu: [], singles: [] };
    const preserved = new Int8Array(9);
    const tmp = new Int8Array(9);

    function scoreAndSave(remArr) {
      // Favor complete melds > ryanmen > pair > kanchan > penchan > central singles
      let mCnt = curM.length;
      let tCnt = curP.length + curT.length;
      let quality = mCnt * 100 + tCnt * 38 + (curP.length > 0 ? 4 : 0);
      for (const tt of curT) {
        quality += tt.kind === "ryanmen" ? 9 : (tt.kind === "kanchan" ? 3 : 1);
      }
      const remSingles = [];
      for (let i = 0; i < 9; i++) {
        for (let k = 0; k < remArr[i]; k++) {
          remSingles.push(off + i);
          const r = i + 1;
          quality += (r >= 3 && r <= 7) ? 0.4 : (r === 2 || r === 8 ? 0.2 : 0);
        }
      }
      if (quality > bestScore) {
        bestScore = quality;
        bestPlan = {
          melds: curM.slice(),
          pairs: curP.slice(),
          taatsu: curT.slice(),
          singles: remSingles
        };
      }
    }

    function dfsTaatsu(arr, idx) {
      while (idx < 9 && arr[idx] === 0) idx++;
      if (idx === 9) { scoreAndSave(arr); return; }
      let matched = false;
      if (arr[idx] >= 2) {
        matched = true;
        arr[idx] -= 2;
        const t = off + idx;
        curP.push({ tiles: [t, t], label: formatTileGroup([t, t]), isHonor: false });
        dfsTaatsu(arr, idx);
        curP.pop();
        arr[idx] += 2;
      }
      if (idx <= 7 && arr[idx + 1] >= 1) {
        matched = true;
        arr[idx]--; arr[idx + 1]--;
        const t1 = off + idx, t2 = off + idx + 1;
        const isPenchan = idx === 0 || idx === 7;
        const kind = isPenchan ? "penchan" : "ryanmen";
        const waits = idx === 0 ? [t2 + 1] : (idx === 7 ? [t1 - 1] : [t1 - 1, t2 + 1]);
        curT.push({ kind, tiles: [t1, t2], waits, label: formatTileGroup([t1, t2]) });
        dfsTaatsu(arr, idx);
        curT.pop();
        arr[idx]++; arr[idx + 1]++;
      }
      if (idx <= 6 && arr[idx + 2] >= 1) {
        matched = true;
        arr[idx]--; arr[idx + 2]--;
        const t1 = off + idx, t2 = off + idx + 2;
        curT.push({ kind: "kanchan", tiles: [t1, t2], waits: [t1 + 1], label: formatTileGroup([t1, t2]) });
        dfsTaatsu(arr, idx);
        curT.pop();
        arr[idx]++; arr[idx + 2]++;
      }
      // Only branch skip if it could yield a better pairing/taatsu downstream
      if (!matched || arr[idx] === 1) {
        const saved = arr[idx];
        arr[idx] = 0;
        // Save skipped tiles temporarily into skipped bucket
        skippedArr[idx] += saved;
        dfsTaatsu(arr, idx + 1);
        skippedArr[idx] -= saved;
        arr[idx] = saved;
      }
    }

    const skippedArr = new Int8Array(9);
    const origScoreAndSave = scoreAndSave;
    scoreAndSave = function(remArr) {
      const merged = new Int8Array(9);
      for (let i = 0; i < 9; i++) merged[i] = remArr[i] + skippedArr[i];
      origScoreAndSave(merged);
    };

    function dfsMelds(idx) {
      while (idx < 9 && work[idx] === 0) idx++;
      if (idx === 9) {
        for (let i = 0; i < 9; i++) tmp[i] = preserved[i];
        dfsTaatsu(tmp, 0);
        return;
      }
      const c = work[idx];
      if (c >= 3) {
        work[idx] = c - 3;
        const t = off + idx;
        curM.push({ kind: "triplet", tiles: [t, t, t], open: false, label: formatTileGroup([t, t, t]) });
        dfsMelds(idx);
        curM.pop();
        work[idx] = c;
      }
      if (idx <= 6 && c >= 1 && work[idx + 1] >= 1 && work[idx + 2] >= 1) {
        work[idx]--; work[idx + 1]--; work[idx + 2]--;
        const t = off + idx;
        curM.push({ kind: "sequence", tiles: [t, t + 1, t + 2], open: false, label: formatTileGroup([t, t + 1, t + 2]) });
        dfsMelds(idx);
        curM.pop();
        work[idx]++; work[idx + 1]++; work[idx + 2]++;
      }
      work[idx] = 0;
      preserved[idx] += c;
      dfsMelds(idx + 1);
      preserved[idx] -= c;
      work[idx] = c;
    }

    dfsMelds(0);
    suitBestCache.set(key, bestPlan);
    return bestPlan;
  }

  for (let s = 0; s < 3; s++) {
    const plan = extractSuitBest(counts34, s * 9);
    for (const m of plan.melds) melds.push(m);
    for (const p of plan.pairs) pairs.push(p);
    for (const t of plan.taatsu) taatsu.push(t);
    for (const sg of plan.singles) singles.push(sg);
  }

  return { melds, pairs, taatsu, singles };
}

// Structural summary of current closed hand for teaching display
export function summarizeHandStructure(counts34) {
  const det = extractDetailedStructure(counts34, []);
  let triplets = 0, sequences = 0;
  for (const m of det.melds) {
    if (m.kind === "triplet") triplets++;
    else sequences++;
  }
  return {
    melds: det.melds.length,
    triplets,
    sequences,
    pairs: det.pairs.length,
    taatsu: det.taatsu.length,
    singles: det.singles.length
  };
}

export function analyzeHand16(hand, openMeldsCount, visibleCounts) {
  const counts = tilesToCounts34(hand);
  const shanten = calcShanten(counts, openMeldsCount);
  const waits = [];
  let totalWaitCount = 0;
  if (shanten === 0) {
    for (let t = 0; t < 34; t++) {
      counts[t]++;
      if (calcShanten(counts, openMeldsCount) === -1) {
        const rem = Math.max(0, 4 - (visibleCounts ? visibleCounts[t] : counts[t] - 1));
        waits.push({ tile: t, remaining: rem });
        totalWaitCount += rem;
      }
      counts[t]--;
    }
  }
  return {
    shanten,
    waits,
    totalWaitCount,
    structure: summarizeHandStructure(counts),
    detailedStructure: extractDetailedStructure(counts, [])
  };
}

// Evaluate defensive safety tag for discarding tile `d`
export function evaluateTileSafety(d, countsAfter, visible, state, seat) {
  if (!state) return { level: 0, label: "一般", tone: "neutral", detail: "無對手牌河資訊（假設無外露張），以純牌效最大化為優先。" };
  const oppDiscards = getOpponentDiscards(state, seat);
  const oppRecentAll = new Set();
  let dangerPressure = 0;
  const activeThreatNames = [];
  for (let s = 0; s < 4; s++) {
    if (s === seat) continue;
    const pl = state.players[s];
    if (pl.melds.length >= 2) {
      dangerPressure += 2;
      activeThreatNames.push(`${pl.name}(${pl.melds.length}副露)`);
    } else if (pl.melds.length === 1) dangerPressure += 1;
    for (const x of pl.discards) oppRecentAll.add(x);
  }
  const wallLeft = state.wall.length - DEAD_WALL_COUNT;
  if (wallLeft < 24) dangerPressure += 2;
  else if (wallLeft < 36) dangerPressure += 1;
  const threatSuffix = activeThreatNames.length > 0 ? `目前須特別留意 ${activeThreatNames.join("、")}。` : (wallLeft < 24 ? `剩餘牌牆僅 ${wallLeft} 張，已進入後盤防守期。` : "");

  let oppHasCount = 0;
  for (const set of oppDiscards) if (set.has(d)) oppHasCount++;
  if (oppHasCount >= 2) {
    return { level: 3, label: "現物安全", tone: "safe", detail: `已有 ${oppHasCount} 家牌河打出過「${TILE_NAMES[d]}」，防守價值極高。${threatSuffix}` };
  }
  if (oppHasCount === 1 && isHonor(d) && visible[d] >= 2) {
    return { level: 3, label: "現物偏安", tone: "safe", detail: `已有對手打出且場上已見 ${visible[d]} 張，放槍風險極低。${threatSuffix}` };
  }
  if (isHonor(d) && visible[d] >= 3) {
    return { level: 3, label: "字牌絕張", tone: "safe", detail: `場上已見 3 張「${TILE_NAMES[d]}」，對手無法碰牌也幾乎不可能單吊胡牌。${threatSuffix}` };
  }
  if (oppHasCount === 1) {
    return { level: 2, label: "部分現物", tone: "safe", detail: `已有 1 家打過「${TILE_NAMES[d]}」，對該家為絕對安全現物。${threatSuffix}` };
  }
  if (isHonor(d) && visible[d] >= 2) {
    return { level: 2, label: "字牌偏安", tone: "safe", detail: `字牌「${TILE_NAMES[d]}」場上已見 ${visible[d]} 張，剩餘少、放槍風險低。${threatSuffix}` };
  }
  // 筋牌 (suji)
  if (d < 27) {
    const s = tileSuit(d) * 9;
    const r = tileRank(d);
    const isSuji =
      (r === 1 && oppRecentAll.has(s + 3)) ||
      (r === 2 && oppRecentAll.has(s + 4)) ||
      (r === 3 && oppRecentAll.has(s + 5)) ||
      (r === 7 && oppRecentAll.has(s + 3)) ||
      (r === 8 && oppRecentAll.has(s + 4)) ||
      (r === 9 && oppRecentAll.has(s + 5)) ||
      ((r === 4 || r === 5 || r === 6) && oppRecentAll.has(s + r - 4) && oppRecentAll.has(s + r + 2));
    if (isSuji) {
      return { level: 2, label: "筋牌偏安", tone: "mild", detail: `牌河已出現「${TILE_NAMES[d]}」的筋牌，相對兩面聽較安全，但仍需防備嵌張／雙碰／單吊。${threatSuffix}` };
    }
    if (r >= 3 && r <= 7 && dangerPressure >= 2 && visible[d] <= 1) {
      return { level: -1, label: "中張留意", tone: "warn", detail: `場上僅見 ${visible[d]} 張生張中張「${TILE_NAMES[d]}」，容易被對手吃碰或成為兩面胡張。${threatSuffix}` };
    }
    if (r === 1 || r === 9) {
      return { level: 1, label: "么九偏安", tone: "mild", detail: `邊張么九（${TILE_NAMES[d]}）能構成的順子搭子最少，通常比中張安全。${threatSuffix}` };
    }
  }
  if (isHonor(d) && visible[d] === 1 && dangerPressure >= 2) {
    return { level: -1, label: "生字留意", tone: "warn", detail: `「${TILE_NAMES[d]}」場上尚有 3 張未見，留意對手暗刻或單吊聽牌。${threatSuffix}` };
  }
  return { level: 0, label: "一般", tone: "neutral", detail: `目前局勢平穩（餘 ${wallLeft} 張），可先專注推進牌效。${threatSuffix}` };
}

// Deep local context inspection of tile `d` inside `countsBefore`
export function inspectTileLocalContext(d, countsBefore, seatWind, roundWind, visible, handDetailBefore) {
  const cnt = countsBefore[d];
  const totalPairs = handDetailBefore.pairs.length;
  const totalMeldsAndTaatsu = handDetailBefore.melds.length + handDetailBefore.taatsu.length + Math.max(0, totalPairs - 1);

  if (isHonor(d)) {
    const isSeatW = d === 27 + seatWind;
    const isRoundW = d === 27 + roundWind;
    const isDragon = d >= 31;
    const isYaku = isSeatW || isRoundW || isDragon;
    const yakuDesc = isDragon ? "三元牌（碰／刻 +1 台）"
      : (isSeatW && isRoundW) ? `雙風牌 ${WINDS[roundWind]}（碰／刻 +2 台）`
      : isRoundW ? `圈風牌 ${WINDS[roundWind]}（碰／刻 +1 台）`
      : isSeatW ? `門風牌 ${WINDS[seatWind]}（碰／刻 +1 台）`
      : "客風牌（無台數）";
    const seen = visible[d];
    const rem = Math.max(0, 4 - seen);

    if (cnt === 1) {
      if (seen >= 2) {
        return {
          roleTag: seen >= 3 ? "絕張死字" : "已見孤字",
          shortTag: seen >= 3 ? "清絕張字牌" : "清已見字牌",
          positionText: `孤張${yakuDesc}「${TILE_NAMES[d]}」，場上已見 ${seen} 張（含自己手中 1 張，外僅剩 ${rem} 張）。`,
          shapeEffect: `字牌無法組成順子，剩餘張數又少，湊對或湊刻的機率極低，留在手裡只會佔用搭子空間。`,
          principle: "絕張或已見兩張的孤立字牌，無論有沒有台數都建議優先清理。"
        };
      }
      if (isYaku) {
        return {
          roleTag: "孤張役牌",
          shortTag: "整理孤役牌",
          positionText: `孤張${yakuDesc}「${TILE_NAMES[d]}」，外尚餘 ${rem} 張可摸。`,
          shapeEffect: `字牌無法靠鄰張形成順子，只能靠摸成對子後碰牌，雖然有機會多 1 台，但進張效率遠低於數字中張牌。`,
          principle: "在拼速度或搭子已齊全時，孤張役牌仍常讓位於好形搭子。"
        };
      }
      return {
        roleTag: "孤張客風",
        shortTag: "切孤張客風",
        positionText: `孤張${yakuDesc}「${TILE_NAMES[d]}」，外餘 ${rem} 張，無法參與任何順子組合。`,
        shapeEffect: `切出後完全不會損傷現有順子與搭子結構，能騰出手牌空間保留更有延展性的數字牌（尤其是 3–7 中張）。`,
        principle: "起手整牌第一順位：先清無台數的孤張客風，再整理么九與弱搭。"
      };
    }
    if (cnt === 2) {
      return {
        roleTag: isYaku ? "役牌對子" : "客風對子",
        shortTag: totalPairs >= 3 ? "拆多餘字對" : "慎拆眼位對",
        positionText: `對子${yakuDesc}「${TILE_NAMES[d]}」${totalPairs === 1 ? "（目前手牌唯一一對眼）" : `（手牌共有 ${totalPairs} 組對子）`}，外餘 ${rem} 張可碰。`,
        shapeEffect: isYaku
          ? `拆掉役牌對子會放棄「碰牌直接 +1 台並少一組面子需求」的優勢，除非要搶聽寬面或防守，通常不建議先拆。`
          : (totalPairs >= 3 ? `手牌對子過多（${totalPairs} 對），拆掉無台數的客風對子可減少彼此搶眼位的衝突。` : `拆掉後眼位會變得吃緊，並放棄碰牌推進速度的機會。`),
        principle: "役牌對子進攻與台數價值高；一般僅在手牌對子超過 3 組或需防守時拆客風對。"
      };
    }
    return {
      roleTag: "字牌暗刻",
      shortTag: "慎拆暗刻",
      positionText: `已成型的暗刻「${formatTileGroup([d, d, d])}」${isYaku ? `（${yakuDesc}）` : ""}。`,
      shapeEffect: `拆開暗刻等於親手毀掉一組完整面子，會大幅拖慢胡牌速度。`,
      principle: "除非面臨極端危險必須全棄防守，否則不要輕易拆掉已成型的暗刻。"
    };
  }

  // Numbered suits (0..26)
  const s = tileSuit(d);
  const base = s * 9;
  const r = tileRank(d);
  const idx = r - 1;
  const suitZh = SUIT_LABEL_ZH[s];
  const c = i => (i >= 0 && i < 9) ? countsBefore[base + i] : 0;
  const left2 = c(idx - 2), left1 = c(idx - 1), right1 = c(idx + 1), right2 = c(idx + 2);
  const left3 = c(idx - 3), right3 = c(idx + 3);
  const neighbors = left1 + left2 + right1 + right2;

  // 1. Complete isolated single
  if (cnt === 1 && neighbors === 0) {
    if (r === 1 || r === 9) {
      return {
        roleTag: "孤張么九",
        shortTag: "切孤張么九",
        positionText: `孤張邊牌「${TILE_NAMES[d]}」，同花色兩格內沒有任何鄰牌支援。`,
        shapeEffect: r === 1
          ? `么九牌只有單側靠張機會：摸二${suitZh}僅成「一二${suitZh}」邊張（4 張），摸三${suitZh}成「一三${suitZh}」嵌張（4 張），發展性遠弱於中張。`
          : `么九牌只有單側靠張機會：摸八${suitZh}僅成「八九${suitZh}」邊張（4 張），摸七${suitZh}成「七九${suitZh}」嵌張（4 張），發展性遠弱於中張。`,
        principle: "清完無台字牌後，通常優先捨棄沒有鄰張的孤立 1、9 么九牌。"
      };
    }
    if (r === 2 || r === 8) {
      return {
        roleTag: "孤張二八",
        shortTag: "切孤張二八",
        positionText: `孤張「${TILE_NAMES[d]}」，周邊兩格內沒有鄰牌配合。`,
        shapeEffect: `雖然靠向內側（${r === 2 ? "三、四" : "六、七"}${suitZh}）有機會形成兩面或嵌張，但外側靠到${r === 2 ? "一" : "九"}${suitZh}只會變成弱邊張，效率仍低於 3–7 中張。`,
        principle: "孤張處理優先序：孤字 ＞ 么九（1、9）＞ 二八（2、8）＞ 中張（3–7）。"
      };
    }
    return {
      roleTag: "孤張中張",
      shortTag: "切孤張中張",
      positionText: `孤張中張「${TILE_NAMES[d]}」，目前周邊暫無鄰張。`,
      shapeEffect: `中張牌（3–7）往左右兩側各 1～2 格都能靠張成好搭，保留價值高；若其他牌已形成五組穩固面子與好搭，才需整理它。`,
      principle: "3–7 中張的靠張彈性和轉變兩面機率最高，除非手牌搭子已足夠否則別急著切。"
    };
  }

  // 2. 4-tile stretch (e.g. 3456) endpoint trimming
  if (cnt === 1 && ((right1 >= 1 && right2 >= 1 && right3 >= 1) || (left1 >= 1 && left2 >= 1 && left3 >= 1))) {
    const stretch = right1 && right2 && right3
      ? [d, d + 1, d + 2, d + 3]
      : [d - 3, d - 2, d - 1, d];
    return {
      roleTag: "四連延展形",
      shortTag: "修剪四連形",
      positionText: `屬於「${formatTileGroup(stretch)}」四連形複合牌型的端點「${TILE_NAMES[d]}」。`,
      shapeEffect: `四連形原本是很好的延展結構，切掉一端後仍會完整保留一組順子（不會退向聽）；通常是在「不缺搭子、要鎖定其他兩面聽牌或兼顧安全性」時選擇修剪多餘端點。`,
      principle: "四連形（如 3456）既能配成順子也能作單吊／延展眼位，切端點前要確認整體進張是否最寬。"
    };
  }

  // 3. Pair + adjacent (複合帶對形 e.g. 445 or 455)
  if (cnt === 2 && (left1 >= 1 || right1 >= 1)) {
    const partner = right1 >= 1 ? d + 1 : d - 1;
    const group = [d, d, partner].sort((a, b) => a - b);
    const pairBase = [d, partner].sort((a, b) => a - b);
    const isGoodTwoSide = Math.min(pairBase[0], pairBase[1]) % 9 >= 1 && Math.max(pairBase[0], pairBase[1]) % 9 <= 7;
    return {
      roleTag: "帶對複合形",
      shortTag: "拆帶對保兩面",
      positionText: `屬於「${formatTileGroup(group)}」${isGoodTwoSide ? "兩面帶對" : "邊張帶對"}複合形中的重複牌「${TILE_NAMES[d]}」。`,
      shapeEffect: isGoodTwoSide
        ? `切掉重複的「${TILE_NAMES[d]}」後，依然完整保留「${formatTileGroup(pairBase)}」兩面好搭（8 張進張），在已有其他雀頭眼位時能避免多餘對子卡住聽牌面。`
        : `切掉重複的「${TILE_NAMES[d]}」會保留「${formatTileGroup(pairBase)}」邊張搭，並減少對子數量；須確認是否還留有其他穩固眼位。`,
      principle: "已有穩固眼位時，從「帶對兩面（如 445）」切出重複張往往是最俐落的牌效選擇。"
    };
  }

  // 4. Single attached to a weak penchan (12 or 89)
  if (cnt === 1 && ((r === 1 && right1 >= 1 && right2 === 0) || (r === 9 && left1 >= 1 && left2 === 0))) {
    const pair = r === 1 ? [d, d + 1] : [d - 1, d];
    const needTile = r === 1 ? d + 2 : d - 2;
    return {
      roleTag: "弱邊張搭",
      shortTag: "拆弱邊張搭",
      positionText: `構成「${formatTileGroup(pair)}」邊張搭子的么九端牌「${TILE_NAMES[d]}」。`,
      shapeEffect: `邊張搭只進「${TILE_NAMES[needTile]}」單一牌種（最多 4 張），進張面只有兩面好搭的一半。若先切么九牌「${TILE_NAMES[d]}」，還可暫留較靈活的「${TILE_NAMES[r === 1 ? d + 1 : d - 1]}」去靠兩面。`,
      principle: "五組搭子已足夠時（五搭原則），優先拆 12、89 邊張搭，並先打 1 或 9 保留 2、8 靠張。"
    };
  }
  if (cnt === 1 && ((r === 2 && left1 >= 1 && right1 === 0 && right2 === 0) || (r === 8 && right1 >= 1 && left1 === 0 && left2 === 0))) {
    const pair = r === 2 ? [d - 1, d] : [d, d + 1];
    return {
      roleTag: "弱邊張內牌",
      shortTag: "拆邊張搭子",
      positionText: `構成「${formatTileGroup(pair)}」邊張搭子的內側牌「${TILE_NAMES[d]}」。`,
      shapeEffect: `拆掉邊張搭子可集中資源在其他兩面搭子上；不過通常先打外側的 1／9 比先打 2／8 更能兼顧後續靠張彈性。`,
      principle: "拆邊張搭子時，若防守無虞，先切 1 或 9 保留 2 或 8 通常更佳。"
    };
  }

  // 5. Kanchan (gap shape, e.g., 35 or 57)
  if (cnt === 1 && left1 === 0 && right1 === 0 && (left2 >= 1 || right2 >= 1)) {
    const partner = left2 >= 1 ? d - 2 : d + 2;
    const mid = (d + partner) >> 1;
    const pair = [d, partner].sort((a, b) => a - b);
    return {
      roleTag: "嵌張搭子",
      shortTag: "拆嵌張搭子",
      positionText: `構成「${formatTileGroup(pair)}」嵌張搭子，僅等待中間「${TILE_NAMES[mid]}」（最多 4 張）。`,
      shapeEffect: totalMeldsAndTaatsu >= 5
        ? `手牌目前已不缺搭子（面子＋搭子已達標），拆掉窄進張的嵌張搭，能讓其他兩面好搭與對子順利發展。`
        : `若目前搭子還不足五組，拆掉嵌張會損失一個進張入口；確認是否真的換到了更寬的兩面形。`,
      principle: "嵌張搭進張僅 4 張，在五搭過載（六搭）時是主要取捨對象之一。"
    };
  }

  // 6. Ryanmen two-sided good shape (23..78)
  if (cnt === 1 && ((left1 >= 1 && left2 === 0 && right1 === 0 && idx >= 2 && idx <= 8) || (right1 >= 1 && right2 === 0 && left1 === 0 && idx >= 0 && idx <= 6))) {
    const partner = left1 >= 1 ? d - 1 : d + 1;
    const pair = [d, partner].sort((a, b) => a - b);
    const isActualRyanmen = (pair[0] % 9 >= 1) && (pair[1] % 9 <= 7);
    if (isActualRyanmen) {
      const w1 = pair[0] - 1, w2 = pair[1] + 1;
      return {
        roleTag: "兩面好搭",
        shortTag: "慎拆兩面搭",
        positionText: `屬於「${formatTileGroup(pair)}」兩面好搭，同時可進「${TILE_SHORT[w1]}、${TILE_SHORT[w2]}」（最多 8 張）。`,
        shapeEffect: `兩面搭是麻將效率最高的基本搭子，一般只有在「六搭過載且有更強選擇」或「切出後直接進入聽牌」時才會動它。`,
        principle: "非必要絕不輕易拆散兩面好搭，優先保留進張數 8 張的好形結構。"
      };
    }
  }

  // 7. Standalone pair
  if (cnt === 2 && left1 === 0 && right1 === 0) {
    return {
      roleTag: totalPairs >= 3 ? "多餘對子" : (totalPairs === 1 ? "唯一眼位" : "雙碰對子"),
      shortTag: totalPairs >= 3 ? "拆多餘對子" : (totalPairs === 1 ? "慎拆唯一眼" : "拆對子調整"),
      positionText: `「${TILE_NAMES[d]}」對子（目前手牌共 ${totalPairs} 組對子）。`,
      shapeEffect: totalPairs === 1
        ? `這是手牌唯一的雀頭（眼位），切掉後必須重新摸對子才能胡牌，往往會讓進張變窄或退向聽！`
        : totalPairs >= 3
        ? `手牌已有 ${totalPairs} 組對子，保留過多對子會互相搶佔雀頭並限制兩面延展，適時拆掉一對反而能讓牌型更順暢。`
        : `雙對子型態兼具「眼位保障」與「碰牌加速」彈性，拆掉後將剩一組眼位。`,
      principle: "一組眼位不可少、兩組眼位最靈活，三組以上對子則需留意是否與順子搭子互相衝突。"
    };
  }

  // 8. Complete triplet
  if (cnt >= 3) {
    return {
      roleTag: "完整暗刻",
      shortTag: "慎拆暗刻",
      positionText: `「${formatTileGroup([d, d, d])}」已構成完整暗刻面子${cnt === 4 ? "（目前持有 4 張，還可暗槓）" : ""}。`,
      shapeEffect: `直接拆開暗刻會破壞現有面子，通常會讓向聽數退步或損失大量進張。`,
      principle: "成型面子是最寶貴的進度，除非要改聽超寬牌面或防守撤退，否則優先保留。"
    };
  }

  // 9. Part of complete sequence / overlapping cluster
  if (left1 >= 1 && right1 >= 1) {
    return {
      roleTag: "順子中牌",
      shortTag: "修剪順子群",
      positionText: `「${TILE_NAMES[d]}」位於「${formatTileGroup([d - 1, d, d + 1])}」順子中央。`,
      shapeEffect: `切出順子中張會將一組完整面子拆散成孤張／搭子，通常只有在重組複合牌型或強迫防守時才會考慮。`,
      principle: "切牌前先辨識已成型的順子，避免誤把完整面子拆破而拖慢向聽數。"
    };
  }
  return {
    roleTag: "複合牌群",
    shortTag: "調整複合形",
    positionText: `「${TILE_NAMES[d]}」參與了同花色相鄰的複合牌群結構。`,
    shapeEffect: `相鄰牌重疊度高，切出不同張數會改變剩餘搭子的好形比例與有效進張種類，請直接比較下方進張清單。`,
    principle: "複合形切牌要看「切完之後剩下哪些搭子與有效進張」，以總張數與好形度為優先。"
  };
}

// Generate comprehensive structured teaching explanation for each discard candidate
export function buildDetailedDiscardExplanation(item, best, secondBest, countsBefore, countsAfter, openMelds, seatWind, roundWind, visible, shantenBefore, handDetailBefore) {
  const local = inspectTileLocalContext(item.tile, countsBefore, seatWind, roundWind, visible, handDetailBefore);
  const afterDetail = extractDetailedStructure(countsAfter, openMelds);

  const bestUkeireMap = new Map(best.ukeire.map(u => [u.tile, u.remaining]));
  const itemUkeireMap = new Map(item.ukeire.map(u => [u.tile, u.remaining]));
  const lostUkeire = [];
  const gainedUkeire = [];
  if (item.tile !== best.tile) {
    for (const u of best.ukeire) {
      if (!itemUkeireMap.has(u.tile)) lostUkeire.push(u);
    }
    for (const u of item.ukeire) {
      if (!bestUkeireMap.has(u.tile)) gainedUkeire.push(u);
    }
  }

  const ukeireDiff = best.totalUkeire - item.totalUkeire;
  const shantenDiff = item.shanten - best.shanten;
  const isBest = item.tile === best.tile;

  // Summarize concrete shapes kept after discarding
  const keptRyanmen = afterDetail.taatsu.filter(t => t.kind === "ryanmen").map(t => t.label);
  const keptWeak = afterDetail.taatsu.filter(t => t.kind !== "ryanmen").map(t => `${t.label}(${t.kind === "kanchan" ? "嵌" : "邊"})`);
  const keptPairs = afterDetail.pairs.map(p => p.label);
  const keptParts = [];
  if (keptRyanmen.length) keptParts.push(`兩面好搭「${keptRyanmen.join("、")}」`);
  if (keptWeak.length) keptParts.push(`其他搭子「${keptWeak.join("、")}」`);
  if (keptPairs.length) keptParts.push(`眼位對子「${keptPairs.join("、")}」`);

  let ukeireText = "";
  if (item.shanten === 0 && shantenBefore > 0) {
    ukeireText = `打出後立刻進入聽牌！可胡 ${formatUkeireSummary(item.ukeire, 5)}，共 ${item.totalUkeire} 張。`;
  } else if (item.shanten === 0 && shantenBefore === 0) {
    ukeireText = `維持聽牌狀態，可胡 ${formatUkeireSummary(item.ukeire, 5)}，共 ${item.totalUkeire} 張。`;
  } else if (item.totalUkeire > 0) {
    ukeireText = `切後為 ${item.shanten} 向聽，共 ${item.totalKinds} 種、${item.totalUkeire} 張牌能讓手牌再推進一步（如 ${formatUkeireSummary(item.ukeire, 4)}）。`;
  } else {
    ukeireText = `切後為 ${item.shanten} 向聽，暫無剩餘未見牌能立即推進向聽數。`;
  }
  if (keptParts.length > 0 && item.shanten >= 0) {
    const keptStr = keptParts.length === 1
      ? keptParts[0]
      : `${keptParts.slice(0, -1).join("、")}以及${keptParts[keptParts.length - 1]}`;
    ukeireText += `同時完整保留${keptStr}。`;
  }

  // Comparison bullet: if #1 compare against #2; otherwise compare against #1
  let compareText = "";
  if (isBest) {
    if (secondBest) {
      if (secondBest.shanten > item.shanten) {
        compareText = `相較次佳的「${TILE_NAMES[secondBest.tile]}」（${shantenLabel(secondBest.shanten)}），本手能領先 ${secondBest.shanten - item.shanten} 向聽，速度優勢最明顯。`;
      } else if (item.totalUkeire > secondBest.totalUkeire) {
        compareText = `相較次佳的「${TILE_NAMES[secondBest.tile]}」（${secondBest.totalUkeire} 張），本手多出 ${item.totalUkeire - secondBest.totalUkeire} 張有效進張，容錯空間更寬。`;
      } else {
        compareText = `與「${TILE_NAMES[secondBest.tile]}」同為 ${shantenLabel(item.shanten)}、${item.totalUkeire} 張進張，但本手保留了更優質的搭子形狀或更佳的防守安全度。`;
      }
    } else {
      compareText = "本手為目前手牌唯一的最佳選擇。";
    }
  } else if (shantenDiff > 0) {
    compareText = `相較最佳解「${TILE_NAMES[best.tile]}」（${shantenLabel(best.shanten)}），切這張會退 ${shantenDiff} 向聽！${lostUkeire.length > 0 ? `少了 ${formatUkeireSummary(lostUkeire, 4)} 等關鍵進張。` : ""}`;
  } else if (ukeireDiff > 0) {
    compareText = `與「${TILE_NAMES[best.tile]}」同為 ${shantenLabel(item.shanten)}，但少 ${ukeireDiff} 張進張（${best.totalUkeire} → ${item.totalUkeire} 張）。${lostUkeire.length > 0 ? `會流失：${formatUkeireSummary(lostUkeire, 4)}。` : ""}`;
  } else if (ukeireDiff === 0) {
    compareText = `與「${TILE_NAMES[best.tile]}」同向聽且同樣有 ${item.totalUkeire} 張進張，屬於接近最佳解；導師微幅偏好「${TILE_NAMES[best.tile]}」是因為後續牌型彈性或防守安全性略高。`;
  } else {
    compareText = `進張數略多，但綜合考量好形比例與防守風險後，「${TILE_NAMES[best.tile]}」更穩健。`;
  }

  // Headline + shortTag
  let headline = "";
  let shortTag = local.shortTag;
  if (isBest) {
    if (item.shanten === 0 && shantenBefore > 0) {
      shortTag = "進聽最寬解";
      headline = `推薦打「${TILE_NAMES[item.tile]}」：直接聽牌且胡牌面最寬（${item.totalUkeire} 張）`;
    } else if (item.shanten === 0 && shantenBefore === 0) {
      shortTag = "維持寬聽";
      headline = `推薦打「${TILE_NAMES[item.tile]}」：維持最寬聽牌（${item.totalUkeire} 張可胡）`;
    } else if (item.safety.level >= 2 && secondBest && secondBest.totalUkeire === item.totalUkeire) {
      shortTag = "兼顧牌效防守";
      headline = `推薦打「${TILE_NAMES[item.tile]}」：${local.roleTag}，並兼具${item.safety.label}`;
    } else {
      headline = `推薦打「${TILE_NAMES[item.tile]}」：${local.roleTag}，最大化 ${item.totalUkeire} 張有效進張`;
    }
  } else if (shantenDiff > 0) {
    shortTag = `退 ${shantenDiff} 向聽`;
    headline = `不建議打「${TILE_NAMES[item.tile]}」：會讓向聽數倒退至 ${shantenLabel(item.shanten)}`;
  } else if (ukeireDiff > 0) {
    shortTag = `少 ${ukeireDiff} 張進張`;
    headline = `次佳選擇「${TILE_NAMES[item.tile]}」：比最佳解少 ${ukeireDiff} 張進張`;
  } else {
    shortTag = "接近最佳解";
    headline = `「${TILE_NAMES[item.tile]}」同樣優良：${local.roleTag}（${item.totalUkeire} 張）`;
  }

  const bullets = [
    { label: "牌張定位", text: `${local.positionText} ${local.shapeEffect}` },
    { label: "牌效與留牌", text: ukeireText },
    { label: "與其他手對比", text: compareText },
    { label: "局勢與防守", text: `安全度評價「${item.safety.label}」：${item.safety.detail}` }
  ];

  // Concise 1–2 sentence summary for backward compatibility & compact cards
  const summaryReason = isBest
    ? `${local.positionText} ${ukeireText}`
    : `${compareText} ${local.positionText}`;

  return {
    shortTag,
    reason: summaryReason,
    detail: {
      headline,
      roleTag: local.roleTag,
      compareText,
      bullets,
      lostUkeire,
      gainedUkeire,
      principle: local.principle
    }
  };
}

// Tie-break shape heuristic (higher = better to KEEP remaining tiles)
export function shapeQualityScore(countsAfter, seatWind, roundWind, visible) {
  let score = 0;
  for (let s = 0; s < 3; s++) {
    const base = s * 9;
    for (let i = 0; i < 9; i++) {
      const c = countsAfter[base + i];
      if (c === 0) continue;
      const r = i + 1;
      const centerBonus = r >= 3 && r <= 7 ? 1.8 : (r === 2 || r === 8 ? 0.9 : 0.15);
      score += c * centerBonus;
      if (i <= 7 && countsAfter[base + i + 1] > 0) {
        score += (i >= 1 && i <= 6) ? 6.5 : 1.8;
      }
      if (i <= 6 && countsAfter[base + i + 2] > 0) {
        score += 2.6;
      }
      if (i <= 5 && countsAfter[base + i + 1] > 0 && countsAfter[base + i + 2] > 0 && countsAfter[base + i + 3] > 0) {
        score += 3.0;
      }
    }
  }
  for (let h = 27; h < 34; h++) {
    const c = countsAfter[h];
    if (c === 0) continue;
    const isYaku = (h === 27 + seatWind) || (h === 27 + roundWind) || h >= 31;
    if (c >= 3) score += isYaku ? 12 : 8;
    else if (c === 2) {
      const rem = Math.max(0, 4 - visible[h]);
      score += (isYaku ? 7.5 : 4.2) + rem * 0.8;
    } else {
      const rem = Math.max(0, 4 - visible[h]);
      score += isYaku ? (rem >= 2 ? 0.6 : -2.5) : (rem >= 2 ? -1.5 : -4.0);
    }
  }
  return score;
}

// Analyze all unique discard candidates in a 17-tile (or equivalent closed) hand
export function analyzeDiscards17(hand, openMelds, state, seat = 0, opts = {}) {
  const counts = tilesToCounts34(hand);
  const openCount = openMelds.length;
  const visible = state ? getVisibleCounts(state, seat) : counts.slice();
  const shantenBefore = calcShanten(counts, openCount);
  const seatWind = state ? seatWindOf(seat, state.dealerSeat) : 0;
  const roundWind = state ? state.roundWind : 0;
  const wallLeft = state ? state.wall.length - DEAD_WALL_COUNT : 50;
  const oppThreat = state ? state.players.some((pl, idx) => idx !== seat && pl.melds.length >= 2) : false;

  const uniqueTiles = [];
  for (let t = 0; t < 34; t++) if (counts[t] > 0) uniqueTiles.push(t);

  const results = [];
  for (const d of uniqueTiles) {
    counts[d]--;
    const shantenAfter = calcShanten(counts, openCount);
    const ukeire = [];
    let totalUkeire = 0;
    let totalKinds = 0;
    for (let t = 0; t < 34; t++) {
      const rem = Math.max(0, 4 - visible[t]);
      if (rem <= 0) continue;
      counts[t]++;
      const ns = calcShanten(counts, openCount);
      counts[t]--;
      if (ns < shantenAfter) {
        ukeire.push({ tile: t, remaining: rem });
        totalUkeire += rem;
        totalKinds++;
      }
    }
    const shapeScore = shapeQualityScore(counts, seatWind, roundWind, visible);
    const safety = evaluateTileSafety(d, counts, visible, state, seat);
    const defenseWeight = (oppThreat || wallLeft < 24) ? 2.2 : 0.45;
    const compositeScore =
      (-shantenAfter * 10000) +
      (totalUkeire * 100) +
      shapeScore +
      safety.level * defenseWeight;

    results.push({
      tile: d,
      shanten: shantenAfter,
      ukeire,
      totalUkeire,
      totalKinds,
      shapeScore,
      safety,
      compositeScore
    });
    counts[d]++;
  }

  results.sort((a, b) => b.compositeScore - a.compositeScore);
  const best = results[0];
  if (opts && opts.skipExplanations) {
    return {
      shantenBefore,
      best,
      candidates: results
    };
  }
  const secondBest = results[1] || null;
  const handDetailBefore = extractDetailedStructure(counts, openMelds);

  for (const item of results) {
    counts[item.tile]--;
    const exp = buildDetailedDiscardExplanation(
      item, best, secondBest, countsBeforeRef(counts, item.tile), counts,
      openMelds, seatWind, roundWind, visible, shantenBefore, handDetailBefore
    );
    counts[item.tile]++;
    item.shortTag = exp.shortTag;
    item.reason = exp.reason;
    item.detail = exp.detail;

    if (item.shanten > best.shanten) {
      item.tier = "mistake";
      item.tierLabel = "退向聽";
    } else if (item.tile === best.tile || (best.totalUkeire - item.totalUkeire === 0 && best.compositeScore - item.compositeScore <= 1.5)) {
      item.tier = "best";
      item.tierLabel = "最佳手";
    } else if (best.totalUkeire - item.totalUkeire <= 3) {
      item.tier = "good";
      item.tierLabel = "良好";
    } else {
      item.tier = "suboptimal";
      item.tierLabel = "可優化";
    }
  }

  return {
    shantenBefore,
    best,
    candidates: results,
    structure: summarizeHandStructure(counts),
    detailedStructure: handDetailBefore
  };
}

function countsBeforeRef(countsMinusD, d) {
  const c = countsMinusD.slice();
  c[d]++;
  return c;
}

// Evaluate call options (胡 / 明槓 / 碰 / 吃 vs 過) with structured trade-off explanations
export function evaluateCallDecision(seat, discardedTile, options, state) {
  const player = state.players[seat];
  const counts = tilesToCounts34(player.hand);
  const baseShanten = calcShanten(counts, player.melds.length);
  const seatWind = seatWindOf(seat, state.dealerSeat);
  const roundWind = state.roundWind;
  const isMenzen = player.melds.every(m => m.type === "ankan");
  const isYakuTile =
    discardedTile >= 31 ||
    discardedTile === 27 + seatWind ||
    discardedTile === 27 + roundWind;
  const yakuName = discardedTile >= 31 ? TILE_NAMES[discardedTile]
    : (discardedTile === 27 + roundWind && discardedTile === 27 + seatWind) ? `雙風「${TILE_NAMES[discardedTile]}」`
    : discardedTile === 27 + roundWind ? `圈風「${TILE_NAMES[discardedTile]}」`
    : discardedTile === 27 + seatWind ? `門風「${TILE_NAMES[discardedTile]}」`
    : "";

  if (options.canHu) {
    return {
      action: "hu",
      shantenBefore: baseShanten,
      shantenAfter: -1,
      label: "直接胡牌！",
      tone: "win",
      reason: `這張「${TILE_NAMES[discardedTile]}」剛好補齊五組面子加一對眼，立刻榮胡得分。`,
      details: [
        { label: "速度變化", text: "直接結束本局並獲得胡牌分數。" },
        { label: "台數影響", text: "若選擇過水將錯失本手胡牌權，建議直接胡牌。" },
        { label: "防守彈性", text: "已胡牌，無放槍風險。" }
      ]
    };
  }

  let bestOpt = {
    action: "pass",
    shantenBefore: baseShanten,
    shantenAfter: baseShanten,
    score: 0,
    label: "建議略過（過）",
    tone: "neutral",
    reason: "維持門清進張彈性通常更具價值。",
    details: [
      { label: "速度變化", text: `略過後維持 ${shantenLabel(baseShanten)}，等待自摸或更理想的鳴牌時機。` },
      { label: "台數影響", text: isMenzen ? "保住門清（+1 台）與門清一摸三（+3 台）的潛在價值。" : "維持既有副露進度，不額外壓縮牌型。" },
      { label: "防守彈性", text: `保留 ${player.hand.length} 張手牌空間，中後盤更容易留下安全現物牌。` }
    ]
  };
  const candidates = [];

  if (options.canKan) {
    const tmp = player.hand.filter(t => t !== discardedTile);
    const ns = calcShanten(tilesToCounts34(tmp), player.melds.length + 1);
    const sc = (baseShanten - ns) * 20 + (isYakuTile ? 14 : 6) - (isMenzen ? 5 : 0);
    candidates.push({
      action: "kan",
      shantenBefore: baseShanten,
      shantenAfter: ns,
      score: sc,
      label: `建議明槓「${TILE_SHORT[discardedTile]}」`,
      tone: "good",
      reason: isYakuTile
        ? `明槓${yakuName}能穩定鎖定台數並多補一張嶺上牌，進張與點數兼得。`
        : `明槓可鎖定一組面子並補抽一張牌；若你想保留門清則可略過。`,
      details: [
        { label: "速度變化", text: `${shantenLabel(baseShanten)} → ${shantenLabel(ns)}，並額外從牌尾補摸一張牌。` },
        { label: "台數影響", text: isYakuTile ? `立刻確保${yakuName}台數，但會破壞門清；補槓摸進自摸則多「槓上開花」+1 台。` : `會失去門清（1 台），但多一次「槓上開花」+1 台機會。` },
        { label: "防守彈性", text: "副露後手牌減少 3 張，安全牌選擇會變少，須留意對手聽牌氣息。" }
      ]
    });
  }

  if (options.canPon) {
    const tmp = player.hand.slice();
    for (let k = 0; k < 2; k++) {
      const idx = tmp.indexOf(discardedTile);
      if (idx >= 0) tmp.splice(idx, 1);
    }
    const ns = calcShanten(tilesToCounts34(tmp), player.melds.length + 1);
    const improves = ns < baseShanten;
    const sc = (improves ? 22 : -8) + (isYakuTile ? 20 : 0) + (baseShanten <= 1 ? 10 : 0) - (isMenzen && !isYakuTile ? 10 : 0);
    candidates.push({
      action: "pon",
      shantenBefore: baseShanten,
      shantenAfter: ns,
      score: sc,
      label: `建議碰「${TILE_SHORT[discardedTile]}」`,
      tone: "good",
      reason: isYakuTile
        ? `碰下${yakuName}立刻鎖定台數並減少一組面子需求，非常划算！`
        : improves
          ? `碰牌後向聽數下降至 ${shantenLabel(ns)}，能大幅加快胡牌速度。`
          : `碰此牌沒有降低向聽數且會失去門清，建議先保留對子彈性。`,
      details: [
        { label: "速度變化", text: improves ? `${shantenLabel(baseShanten)} → ${shantenLabel(ns)}（實質加快 1 巡以上）。` : `維持 ${shantenLabel(ns)}，沒有立即降低向聽數。` },
        { label: "台數影響", text: isYakuTile ? `立刻鎖定${yakuName}（+1 台），彌補失去門清的成本。` : (isMenzen ? "無額外台數且會放棄門清（1 台）／門清一摸三（3 台）。" : "已副露狀態，無額外門清損失。") },
        { label: "防守彈性", text: `碰後手牌縮減 3 張（剩 ${player.hand.length - 3} 張），後期閃槍空間略減。` }
      ]
    });
  }

  if (options.chiCombos && options.chiCombos.length > 0) {
    for (const combo of options.chiCombos) {
      const tmp = player.hand.slice();
      for (const t of combo.use) {
        const idx = tmp.indexOf(t);
        if (idx >= 0) tmp.splice(idx, 1);
      }
      const ns = calcShanten(tilesToCounts34(tmp), player.melds.length + 1);
      const improves = ns < baseShanten;
      const comboStr = combo.all.map(t => TILE_SHORT[t]).join("-");
      const sc = (improves ? 16 : -14) + (baseShanten <= 1 ? 8 : 0) - (isMenzen && baseShanten >= 2 ? 12 : 0);
      candidates.push({
        action: "chi",
        combo,
        shantenBefore: baseShanten,
        shantenAfter: ns,
        score: sc,
        label: `建議吃（${comboStr}）`,
        tone: "good",
        reason: improves
          ? `吃進「${comboStr}」可直接推進向聽數至 ${shantenLabel(ns)}，適合積極搶聽。`
          : `吃「${comboStr}」沒有推進向聽數，反而犧牲門清與防禦牌張。`,
        details: [
          { label: "速度變化", text: improves ? `${shantenLabel(baseShanten)} → ${shantenLabel(ns)}，直接完成一組順子。` : `維持 ${shantenLabel(ns)}，並未縮短胡牌距離。` },
          { label: "台數影響", text: isMenzen ? "吃牌會放棄門清（1 台）與平胡機會（若無字花仍可平胡，但無法門清一摸三）。" : "已副露狀態，可優先考慮速度搶胡。" },
          { label: "防守彈性", text: `吃牌後露出一組順子，手牌減少 3 張（且只剩 ${player.hand.length - 3} 張可調度防守）。` }
        ]
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  if (candidates.length > 0 && candidates[0].score > 4) {
    bestOpt = candidates[0];
  } else if (candidates.length > 0) {
    const top = candidates[0];
    bestOpt.reason = isMenzen && baseShanten >= 2
      ? `目前仍在門清整理階段（${shantenLabel(baseShanten)}），雖然可以鳴「${TILE_SHORT[discardedTile]}」，但會提早放棄門清與防守空間，建議先略過。`
      : `本次鳴「${TILE_SHORT[discardedTile]}」（${shantenLabel(top.shantenAfter)}）對向聽推進或台數助益有限，建議略過等待更寬的自摸進張。`;
    bestOpt.details = [
      { label: "速度變化", text: `若吃／碰／槓將成為 ${shantenLabel(top.shantenAfter)}，相較略過（${shantenLabel(baseShanten)}）提升有限。` },
      { label: "台數影響", text: isMenzen ? "保留門清（1 台）及門清一摸三（3 台）的更高收益機會。" : "避免無謂攤開手牌暴露牌型意圖。" },
      { label: "防守彈性", text: `保留完整 ${player.hand.length} 張手牌彈性，進可攻、退可守。` }
    ];
  }
  return bestOpt;
}
