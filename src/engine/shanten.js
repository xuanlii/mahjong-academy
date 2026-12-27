import { tileSuit, tileRank, tilesToCounts34 } from "./tiles.js";

// Exact recursive suit meld checker (handles overlapping shapes like 11123, 111123)
export function canFormSuitMelds(arr, start = 0) {
  let i = start;
  while (i < 9 && arr[i] === 0) i++;
  if (i === 9) return true;
  // Try triplet (does NOT use else so sequence is also explored!)
  if (arr[i] >= 3) {
    arr[i] -= 3;
    if (canFormSuitMelds(arr, i)) {
      arr[i] += 3;
      return true;
    }
    arr[i] += 3;
  }
  // Try sequence
  if (i <= 6 && arr[i] >= 1 && arr[i + 1] >= 1 && arr[i + 2] >= 1) {
    arr[i]--; arr[i + 1]--; arr[i + 2]--;
    if (canFormSuitMelds(arr, i)) {
      arr[i]++; arr[i + 1]++; arr[i + 2]++;
      return true;
    }
    arr[i]++; arr[i + 1]++; arr[i + 2]++;
  }
  return false;
}

// Exact win checker for 16-tile Mahjong: needMelds * 3 + 2 tiles
export function isWinningHand(counts34, needMelds) {
  let total = 0;
  for (let i = 0; i < 34; i++) total += counts34[i];
  if (total !== needMelds * 3 + 2) return false;
  if (needMelds === 0) {
    for (let i = 0; i < 34; i++) {
      if (counts34[i] === 2) return true;
    }
    return false;
  }
  // Pre-check honors mod 3
  let honorPairs = 0;
  for (let i = 27; i < 34; i++) {
    const v = counts34[i];
    if (v === 1 || v === 4) return false;
    if (v === 2) honorPairs++;
  }
  if (honorPairs > 1) return false;

  const suitArr = new Int8Array(9);
  for (let p = 0; p < 34; p++) {
    if (counts34[p] < 2) continue;
    if (honorPairs === 1 && p < 27) continue;
    counts34[p] -= 2;
    let ok = true;
    // Check honors
    for (let h = 27; h < 34; h++) {
      if (counts34[h] !== 0 && counts34[h] !== 3) {
        ok = false;
        break;
      }
    }
    // Check 3 numbered suits
    if (ok) {
      for (let s = 0; s < 3; s++) {
        let sum = 0;
        const off = s * 9;
        for (let k = 0; k < 9; k++) {
          const v = counts34[off + k];
          suitArr[k] = v;
          sum += v;
        }
        if (sum % 3 !== 0 || (sum > 0 && !canFormSuitMelds(suitArr, 0))) {
          ok = false;
          break;
        }
      }
    }
    counts34[p] += 2;
    if (ok) return true;
  }
  return false;
}

// Memoized per-suit DP for exact Taiwanese 16-tile shanten (0..5 open melds)
const POW5 = [1, 5, 25, 125, 625, 3125, 15625, 78125, 390625];
const suitNoPairCache = new Map();
const suitWithPairCache = new Map();

export function encodeSuit(counts34, off) {
  let key = 0;
  for (let i = 0; i < 9; i++) key += counts34[off + i] * POW5[i];
  return key;
}

export function decodeSuit(key) {
  const a = new Int8Array(9);
  let rem = key;
  for (let i = 0; i < 9; i++) {
    a[i] = rem % 5;
    rem = (rem - a[i]) / 5;
  }
  return a;
}

export function evalSuitNoPair(key) {
  const cached = suitNoPairCache.get(key);
  if (cached) return cached;

  const work = decodeSuit(key);
  const best = new Int8Array(6);
  best.fill(-1);
  const preserved = new Int8Array(9);
  const tmpAll = new Int8Array(9);

  function dfsTaatsuArray(arr, idx, m, t) {
    while (idx < 9 && arr[idx] === 0) idx++;
    if (idx === 9) {
      if (m <= 5 && t > best[m]) best[m] = t;
      return;
    }
    let rem = 0;
    for (let i = idx; i < 9; i++) rem += arr[i];
    if (m <= 5 && t + (rem >> 1) <= best[m]) return;
    if (arr[idx] >= 2) {
      arr[idx] -= 2;
      dfsTaatsuArray(arr, idx, m, t + 1);
      arr[idx] += 2;
    }
    if (idx <= 7 && arr[idx + 1] >= 1) {
      arr[idx]--; arr[idx + 1]--;
      dfsTaatsuArray(arr, idx, m, t + 1);
      arr[idx]++; arr[idx + 1]++;
    }
    if (idx <= 6 && arr[idx + 2] >= 1) {
      arr[idx]--; arr[idx + 2]--;
      dfsTaatsuArray(arr, idx, m, t + 1);
      arr[idx]++; arr[idx + 2]++;
    }
    arr[idx]--;
    dfsTaatsuArray(arr, idx, m, t);
    arr[idx]++;
  }

  function dfsMeldFast(idx, m) {
    while (idx < 9 && work[idx] === 0) idx++;
    if (idx === 9) {
      for (let i = 0; i < 9; i++) tmpAll[i] = preserved[i];
      dfsTaatsuArray(tmpAll, 0, m, 0);
      return;
    }
    const c = work[idx];
    if (m < 5 && c >= 3) {
      work[idx] = c - 3;
      dfsMeldFast(idx, m + 1);
      work[idx] = c;
    }
    if (m < 5 && idx <= 6 && c >= 1 && work[idx + 1] >= 1 && work[idx + 2] >= 1) {
      work[idx]--; work[idx + 1]--; work[idx + 2]--;
      dfsMeldFast(idx, m + 1);
      work[idx]++; work[idx + 1]++; work[idx + 2]++;
    }
    work[idx] = 0;
    preserved[idx] += c;
    dfsMeldFast(idx + 1, m);
    preserved[idx] -= c;
    work[idx] = c;
  }

  dfsMeldFast(0, 0);
  suitNoPairCache.set(key, best);
  return best;
}

export function evalSuitWithPair(key) {
  const cached = suitWithPairCache.get(key);
  if (cached) return cached;

  const a = decodeSuit(key);
  const best = new Int8Array(6);
  best.fill(-1);
  for (let i = 0; i < 9; i++) {
    if (a[i] >= 2) {
      const subKey = key - 2 * POW5[i];
      const sub = evalSuitNoPair(subKey);
      for (let m = 0; m <= 5; m++) {
        if (sub[m] > best[m]) best[m] = sub[m];
      }
    }
  }
  suitWithPairCache.set(key, best);
  return best;
}

export function evalHonors(counts34) {
  let hM = 0;
  let hP = 0;
  for (let i = 27; i < 34; i++) {
    const v = counts34[i];
    if (v >= 3) hM++;
    else if (v === 2) hP++;
  }
  const noPair = new Int8Array(6);
  const withPair = new Int8Array(6);
  noPair.fill(-1);
  withPair.fill(-1);
  if (hM <= 5) noPair[hM] = hP;
  if (hP >= 1 && hM <= 5) withPair[hM] = Math.max(withPair[hM], hP - 1);
  if (hM >= 1 && hM - 1 <= 5) withPair[hM - 1] = Math.max(withPair[hM - 1], hP);
  return { noPair, withPair };
}

export function calcShanten(counts34, openMeldsCount = 0) {
  const needMelds = 5 - openMeldsCount;
  if (needMelds <= 0) {
    for (let i = 0; i < 34; i++) {
      if (counts34[i] >= 2) return -1;
    }
    return 0;
  }

  const keys = [
    encodeSuit(counts34, 0),
    encodeSuit(counts34, 9),
    encodeSuit(counts34, 18)
  ];
  const noP = [
    evalSuitNoPair(keys[0]),
    evalSuitNoPair(keys[1]),
    evalSuitNoPair(keys[2]),
    null
  ];
  const wiP = [
    evalSuitWithPair(keys[0]),
    evalSuitWithPair(keys[1]),
    evalSuitWithPair(keys[2]),
    null
  ];
  const hon = evalHonors(counts34);
  noP[3] = hon.noPair;
  wiP[3] = hon.withPair;

  // Combine 4 groups for 5 cases: pairIdx = -1 (no pair) or 0..3 (pair in that group)
  let bestShanten = 2 * needMelds; // worst case
  for (let pairIdx = -1; pairIdx < 4; pairIdx++) {
    const hasPair = pairIdx >= 0 ? 1 : 0;
    const g0 = pairIdx === 0 ? wiP[0] : noP[0];
    const g1 = pairIdx === 1 ? wiP[1] : noP[1];
    const g2 = pairIdx === 2 ? wiP[2] : noP[2];
    const g3 = pairIdx === 3 ? wiP[3] : noP[3];

    // Build reachable (m -> max t) incrementally with early cap at needMelds
    const max0 = needMelds;
    for (let m0 = 0; m0 <= max0; m0++) {
      const t0 = g0[m0];
      if (t0 < 0) continue;
      for (let m1 = 0; m1 <= max0 - m0; m1++) {
        const t1 = g1[m1];
        if (t1 < 0) continue;
        const m01 = m0 + m1;
        const t01 = t0 + t1;
        for (let m2 = 0; m2 <= max0 - m01; m2++) {
          const t2 = g2[m2];
          if (t2 < 0) continue;
          const m012 = m01 + m2;
          const t012 = t01 + t2;
          for (let m3 = 0; m3 <= max0 - m012; m3++) {
            const t3 = g3[m3];
            if (t3 < 0) continue;
            const m = m012 + m3;
            const t = t012 + t3;
            const useT = Math.min(t, needMelds - m);
            const s = 2 * needMelds - 2 * m - useT - hasPair;
            if (s < bestShanten) bestShanten = s;
          }
        }
      }
    }
  }
  return bestShanten;
}


// Legal chi combinations from a discard (only allowed when discarded by 上家!)
export function getChiCombos(hand, tile) {
  if (tile >= 27) return [];
  const s = tileSuit(tile) * 9;
  const r = tileRank(tile);
  const counts = tilesToCounts34(hand);
  const combos = [];
  // [t-2, t-1, t]
  if (r >= 3 && counts[tile - 2] >= 1 && counts[tile - 1] >= 1) {
    combos.push({ use: [tile - 2, tile - 1], all: [tile - 2, tile - 1, tile] });
  }
  // [t-1, t, t+1]
  if (r >= 2 && r <= 8 && counts[tile - 1] >= 1 && counts[tile + 1] >= 1) {
    combos.push({ use: [tile - 1, tile + 1], all: [tile - 1, tile, tile + 1] });
  }
  // [t, t+1, t+2]
  if (r <= 7 && counts[tile + 1] >= 1 && counts[tile + 2] >= 1) {
    combos.push({ use: [tile + 1, tile + 2], all: [tile, tile + 1, tile + 2] });
  }
  return combos;
}

// Legal self-kongs (暗槓 & 加槓)
export function getSelfKongOptions(player) {
  const counts = tilesToCounts34(player.hand);
  const ankan = [];
  for (let t = 0; t < 34; t++) {
    if (counts[t] === 4) ankan.push(t);
  }
  const kakan = [];
  for (let i = 0; i < player.melds.length; i++) {
    const m = player.melds[i];
    if (m.type === "pon" && counts[m.tiles[0]] >= 1) {
      kakan.push({ meldIndex: i, tile: m.tiles[0] });
    }
  }
  return { ankan, kakan };
}
