import { NUM_ZH, SUIT_LABEL_ZH, TILE_NAMES, TILE_SHORT } from "./constants.js";

export function tileSuit(t) {
  if (t < 9) return 0;      // 萬
  if (t < 18) return 1;     // 筒
  if (t < 27) return 2;     // 條
  if (t < 31) return 3;     // 風
  if (t < 34) return 4;     // 三元
  return 5;                 // 花
}
export function tileRank(t) {
  return t < 27 ? (t % 9) + 1 : -1;
}
export function isFlower(t) { return t >= 34 && t <= 41; }
export function isHonor(t) { return t >= 27 && t <= 33; }
export function isTerminalOrHonor(t) {
  if (t >= 27 && t <= 33) return true;
  const r = tileRank(t);
  return r === 1 || r === 9;
}
export function seatWindOf(seat, dealerSeat) {
  return (seat - dealerSeat + 4) % 4;
}
export function flowerWind(t) {
  if (t >= 34 && t <= 37) return t - 34; // 春0 夏1 秋2 冬3
  if (t >= 38 && t <= 41) return t - 38; // 梅0 蘭1 竹2 菊3
  return -1;
}
export function sortTiles(arr) {
  return arr.slice().sort((a, b) => a - b);
}
export function tilesToCounts34(tiles) {
  const c = new Int8Array(34);
  for (let i = 0; i < tiles.length; i++) {
    const t = tiles[i];
    if (t >= 0 && t < 34) c[t]++;
  }
  return c;
}
export function buildWall(withFlowers = true) {
  const wall = [];
  for (let t = 0; t < 34; t++) {
    for (let k = 0; k < 4; k++) wall.push(t);
  }
  if (withFlowers) {
    for (let t = 34; t <= 41; t++) wall.push(t);
  }
  for (let i = wall.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = wall[i];
    wall[i] = wall[j];
    wall[j] = tmp;
  }
  return wall;
}

export function formatTileGroup(tiles) {
  if (!tiles || tiles.length === 0) return "";
  if (tiles.length === 1) return TILE_NAMES[tiles[0]];
  const allSame = tiles.every(t => t === tiles[0]);
  if (allSame) {
    if (tiles.length === 2) return `${TILE_NAMES[tiles[0]]}對`;
    if (tiles.length === 3) return `${TILE_NAMES[tiles[0]]}刻`;
    return `${TILE_NAMES[tiles[0]]}槓`;
  }
  const s = tileSuit(tiles[0]);
  if (s <= 2 && tiles.every(t => tileSuit(t) === s)) {
    return tiles.map(t => NUM_ZH[tileRank(t)]).join("") + SUIT_LABEL_ZH[s];
  }
  return tiles.map(t => TILE_SHORT[t]).join("");
}

export function formatTileList(tiles, max = 5) {
  if (!tiles || tiles.length === 0) return "";
  const sliced = tiles.slice(0, max).map(t => TILE_SHORT[t]).join("、");
  return tiles.length > max ? `${sliced} 等 ${tiles.length} 種` : sliced;
}

export function formatUkeireSummary(list, max = 4) {
  if (!list || list.length === 0) return "無";
  const text = list.slice(0, max).map(u => `${TILE_SHORT[u.tile]}(${u.remaining})`).join("、");
  return list.length > max ? `${text} 等 ${list.length} 種` : text;
}
