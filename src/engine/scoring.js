import { BASE_POINTS, TAI_POINTS, WINDS, TILE_NAMES } from "./constants.js";

import { tileSuit, tileRank, flowerWind, tilesToCounts34 } from "./tiles.js";

import { isWinningHand } from "./shanten.js";

// Enumerate all valid (pair, melds) decompositions for Taiwanese scoring
export function decomposeHandMelds(counts34, needMelds) {
  const results = [];
  const curMelds = [];

  function dfsSuit(arr, suitOff, idx, out, onDone) {
    while (idx < 9 && arr[idx] === 0) idx++;
    if (idx === 9) { onDone(); return; }
    if (arr[idx] >= 3) {
      arr[idx] -= 3;
      out.push({ type: "triplet", tile: suitOff + idx, tiles: [suitOff + idx, suitOff + idx, suitOff + idx] });
      dfsSuit(arr, suitOff, idx, out, onDone);
      out.pop();
      arr[idx] += 3;
    }
    if (idx <= 6 && arr[idx] >= 1 && arr[idx + 1] >= 1 && arr[idx + 2] >= 1) {
      arr[idx]--; arr[idx + 1]--; arr[idx + 2]--;
      const t = suitOff + idx;
      out.push({ type: "sequence", tile: t, tiles: [t, t + 1, t + 2] });
      dfsSuit(arr, suitOff, idx, out, onDone);
      out.pop();
      arr[idx]++; arr[idx + 1]++; arr[idx + 2]++;
    }
  }

  for (let p = 0; p < 34; p++) {
    if (counts34[p] < 2) continue;
    counts34[p] -= 2;
    const honorMelds = [];
    let hOk = true;
    for (let h = 27; h < 34; h++) {
      if (counts34[h] === 3) honorMelds.push({ type: "triplet", tile: h, tiles: [h, h, h] });
      else if (counts34[h] !== 0) { hOk = false; break; }
    }
    if (hOk) {
      const s0 = new Int8Array(9), s1 = new Int8Array(9), s2 = new Int8Array(9);
      for (let k = 0; k < 9; k++) { s0[k] = counts34[k]; s1[k] = counts34[9 + k]; s2[k] = counts34[18 + k]; }
      const m0 = [], m1 = [], m2 = [];
      dfsSuit(s0, 0, 0, m0, () => {
        dfsSuit(s1, 9, 0, m1, () => {
          dfsSuit(s2, 18, 0, m2, () => {
            const all = m0.concat(m1, m2, honorMelds);
            if (all.length === needMelds) {
              results.push({ pair: p, closedMelds: all });
            }
          });
        });
      });
    }
    counts34[p] += 2;
  }
  return results;
}

// Exact Taiwanese 16-Tile Scoring Engine
export function scoreTaiwanHand(ctx) {
  // ctx: { hand17 (closed incl winningTile), openMelds, flowers, winTile, isTsumo, seatWind, roundWind, isDealer, dealerStreak, isRinshan, isHaitei, isRobKong }
  const {
    hand17,
    openMelds = [],
    flowers = [],
    winTile,
    isTsumo = false,
    seatWind = 0,
    roundWind = 0,
    isDealer = false,
    dealerStreak = 0,
    isRinshan = false,
    isHaitei = false,
    isRobKong = false
  } = ctx;

  const counts = tilesToCounts34(hand17);
  const needMelds = 5 - openMelds.length;
  const decomps = decomposeHandMelds(counts, needMelds);
  if (decomps.length === 0) {
    return { totalTai: 0, items: [], basePoints: BASE_POINTS, totalPoints: BASE_POINTS, pair: -1, allMelds: [] };
  }

  // Check if strictly single-wait (獨聽) over full 16-tile hand minus winTile
  const hand16Counts = counts.slice();
  if (hand16Counts[winTile] > 0) hand16Counts[winTile]--;
  const waitingTiles = [];
  for (let t = 0; t < 34; t++) {
    hand16Counts[t]++;
    if (isWinningHand(hand16Counts, needMelds)) waitingTiles.push(t);
    hand16Counts[t]--;
  }
  const isUniqueWait = waitingTiles.length === 1;

  // Count exposed melds for Menzen check (暗槓 does NOT break 門清)
  const hasExposedMeld = openMelds.some(m => m.type !== "ankan");
  const isMenzen = !hasExposedMeld;
  const allOpen5 = openMelds.filter(m => m.type !== "ankan").length === 5;

  // Suit check across all tiles
  const suitSet = new Set();
  let hasHonor = false;
  const allTiles = hand17.slice();
  for (const m of openMelds) for (const t of m.tiles) allTiles.push(t);
  for (const t of allTiles) {
    if (t >= 27 && t <= 33) hasHonor = true;
    else if (t < 27) suitSet.add(tileSuit(t));
  }

  let bestResult = null;
  for (const dec of decomps) {
    const items = [];
    const add = (name, tai, note) => {
      if (tai > 0) items.push({ name, tai, note });
    };

    // Dealer & streak
    if (isDealer) add("莊家", 1, "坐莊基本加台");
    if (isDealer && dealerStreak > 0) add(`連${dealerStreak}拉${dealerStreak}`, dealerStreak * 2, "連莊加台");

    // Menzen / Tsumo (門清一摸三 — never double count!)
    if (isMenzen && isTsumo) {
      add("門清一摸三", 3, "無副露且自摸（含不求人加台）");
    } else {
      if (isMenzen) add("門清", 1, "全程未吃、碰、明槓");
      if (isTsumo) add("自摸", 1, "親手摸進胡牌張");
    }

    // Situational
    if (isRinshan) add("槓上開花", 1, "補槓牌直接自摸");
    if (isHaitei) add("海底撈月", 1, "摸最後一張牌胡牌");
    if (isRobKong) add("搶槓", 1, "對手加槓時截胡");

    // Combine melds
    const normalizedOpen = openMelds.map(m => ({
      type: m.type === "chi" ? "sequence" : "triplet",
      tile: m.type === "chi" ? Math.min(...m.tiles) : m.tiles[0],
      open: m.type !== "ankan",
      concealed: m.type === "ankan"
    }));
    const closedTagged = dec.closedMelds.map(m => {
      // Winning on discard into a triplet turns that triplet open (not anko)
      const isWinTriplet = !isTsumo && m.type === "triplet" && m.tile === winTile;
      return {
        type: m.type,
        tile: m.tile,
        open: isWinTriplet,
        concealed: m.type === "triplet" && !isWinTriplet
      };
    });
    const allMelds = closedTagged.concat(normalizedOpen);

    // Triplets & Dragons / Winds
    let dragonTrips = 0, dragonPair = false;
    let windTrips = 0, windPair = false;
    if (dec.pair >= 31 && dec.pair <= 33) dragonPair = true;
    if (dec.pair >= 27 && dec.pair <= 30) windPair = true;

    for (const m of allMelds) {
      if (m.type !== "triplet") continue;
      if (m.tile === 31) { dragonTrips++; add("紅中", 1, "紅中刻子或槓"); }
      if (m.tile === 32) { dragonTrips++; add("青發", 1, "青發刻子或槓"); }
      if (m.tile === 33) { dragonTrips++; add("白板", 1, "白板刻子或槓"); }
      if (m.tile >= 27 && m.tile <= 30) {
        windTrips++;
        if (m.tile === 27 + roundWind) add("圈風刻", 1, `本圈${WINDS[roundWind]}風刻`);
        if (m.tile === 27 + seatWind) add("門風刻", 1, `本家${WINDS[seatWind]}風刻`);
      }
    }

    if (dragonTrips === 3) add("大三元", 8, "齊集紅中、青發、白板三組刻子");
    else if (dragonTrips === 2 && dragonPair) add("小三元", 4, "兩組三元刻加一組三元眼");

    if (windTrips === 4) add("大四喜", 16, "東南西北四組全刻");
    else if (windTrips === 3 && windPair) add("小四喜", 8, "三組風刻加一組風眼");

    // Flowers
    const seasons = flowers.filter(f => f >= 34 && f <= 37);
    const plants = flowers.filter(f => f >= 38 && f <= 41);
    if (seasons.length === 4) {
      add("春夏秋冬（花槓）", 2, "集齊四季花牌");
    } else {
      for (const f of seasons) {
        if (flowerWind(f) === seatWind) add(`正花（${TILE_NAMES[f]}）`, 1, `對應本家${WINDS[seatWind]}位`);
      }
    }
    if (plants.length === 4) {
      add("梅蘭竹菊（花槓）", 2, "集齊四君子花牌");
    } else {
      for (const f of plants) {
        if (flowerWind(f) === seatWind) add(`正花（${TILE_NAMES[f]}）`, 1, `對應本家${WINDS[seatWind]}位`);
      }
    }

    // All triplets / Concealed triplets
    const allTrips = allMelds.every(m => m.type === "triplet");
    if (allTrips) add("碰碰胡", 4, "五組面子全為刻子或槓");

    const ankoCount = allMelds.filter(m => m.concealed).length;
    if (ankoCount === 5) add("五暗刻", 8, "五組面子全為暗刻／暗槓");
    else if (ankoCount === 4) add("四暗刻", 5, "四組暗刻／暗槓");
    else if (ankoCount === 3) add("三暗刻", 2, "三組暗刻／暗槓");

    // All open (全求人)
    if (allOpen5 && !isTsumo) add("全求人", 2, "五組全副露且單吊胡他家牌");

    // Flush hands
    if (hasHonor && suitSet.size === 0) add("字一色", 8, "全部由風牌與三元牌組成");
    else if (!hasHonor && suitSet.size === 1) add("清一色", 8, "全由同一花色數字牌組成");
    else if (hasHonor && suitSet.size === 1) add("混一色", 4, "單一花色數字牌搭配字牌");

    // 平胡 (Taiwanese rules: all sequences, no honors, no flowers, non-tsumo, two-sided wait!)
    const allSeq = allMelds.every(m => m.type === "sequence");
    const isTwoSidedWait = !isUniqueWait && dec.closedMelds.some(m => {
      if (m.type !== "sequence") return false;
      const r = tileRank(m.tile);
      return (winTile === m.tile && r <= 6) || (winTile === m.tile + 2 && r >= 2);
    });
    if (allSeq && !hasHonor && flowers.length === 0 && !isTsumo && isTwoSidedWait) {
      add("平胡", 2, "無字無花、全順子、兩面聽且非自摸");
    }

    // 獨聽 (邊張/嵌張/單吊) — skip when 平胡 already applies
    if (isUniqueWait && !items.some(i => i.name === "平胡")) {
      const isPairWait = dec.pair === winTile;
      add(isPairWait ? "單吊（獨聽）" : "邊／嵌張（獨聽）", 1, "僅聽單一牌種胡牌");
    }

    if (items.length === 0) {
      add("屁胡", 0, "基本胡牌（底台計）");
    }

    const totalTai = items.reduce((s, it) => s + it.tai, 0);
    if (!bestResult || totalTai > bestResult.totalTai) {
      const totalPoints = BASE_POINTS + totalTai * TAI_POINTS;
      bestResult = {
        totalTai,
        items,
        basePoints: BASE_POINTS,
        totalPoints,
        pair: dec.pair,
        allMelds
      };
    }
  }

  return bestResult;
}
