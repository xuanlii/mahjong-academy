import fs from "node:fs";
import assert from "node:assert/strict";
import vm from "node:vm";

const HTML_PATH = new URL("../index.html", import.meta.url);
const html = fs.readFileSync(HTML_PATH, "utf8");
const startMarker = "// === MAHJONG_ENGINE_START ===";
const endMarker = "// === MAHJONG_ENGINE_END ===";
const sIdx = html.indexOf(startMarker);
const eIdx = html.indexOf(endMarker);
assert.ok(sIdx !== -1 && eIdx !== -1, "Engine markers not found in HTML");
const engineCode = html.slice(sIdx + startMarker.length, eIdx);

const context = { Math, Map, Set, Int8Array, console };
vm.createContext(context);
vm.runInContext(
  engineCode + `\n;this.__E = {
    DEAD_WALL_COUNT, buildWall, isFlower, sortTiles, tilesToCounts34,
    isWinningHand, calcShanten, analyzeHand16, analyzeDiscards17,
    extractDetailedStructure, scoreTaiwanHand, getChiCombos,
    getSelfKongOptions, evaluateCallDecision, shantenLabel,
    plainDistanceText, classifyMistakeHabit, buildPlainReviewExplanation,
    buildRoundPlainSummary, CLASSIC_DRILLS, TILE_NAMES
  };`,
  context
);
const E = context.__E;

// 1. Test isWinningHand (positive + negative + overlapping + open melds 0..5)
const winCases = [
  // Standard 17-tile menzen (5 melds + 1 pair)
  { tiles: [0,1,2, 3,4,5, 9,10,11, 12,13,14, 18,19,20, 27,27], open: 0, expect: true, name: "Standard 5 seq + pair" },
  // Overlapping 111234567 + others
  { tiles: [0,0,0,1,2,3,4,5,6, 9,10,11, 18,19,20, 31,31], open: 0, expect: true, name: "Overlapping 111234567" },
  // Pure sequence + triplet ambiguity 111123
  { tiles: [0,0,0,0,1,2, 9,10,11, 12,13,14, 18,19,20, 33,33], open: 0, expect: true, name: "Ambiguous 111123 (triplet+123)" },
  // All triplets (碰碰胡)
  { tiles: [0,0,0, 4,4,4, 10,10,10, 20,20,20, 31,31,31, 32,32], open: 0, expect: true, name: "All triplets menzen" },
  // 1 open meld (14 tiles closed)
  { tiles: [0,1,2, 9,10,11, 18,19,20, 31,31,31, 32,32], open: 1, expect: true, name: "1 open meld win" },
  // 5 open melds (2 tiles closed)
  { tiles: [25,25], open: 5, expect: true, name: "5 open melds pair win" },
  // Near miss: wrong pair / orphan
  { tiles: [0,1,2, 3,4,5, 9,10,11, 12,13,14, 18,19,20, 27,28], open: 0, expect: false, name: "Near miss two honors" },
  // Near miss: 4 honors of a kind
  { tiles: [0,1,2, 3,4,5, 9,10,11, 12,13,14, 27,27,27,27, 28], open: 0, expect: false, name: "Invalid 4 honors + 1" },
  // Near miss: wrong total count
  { tiles: [0,1,2, 3,4,5, 9,10,11, 12,13,14, 18,19,20, 27], open: 0, expect: false, name: "16 tiles not winning" },
  // Overlapping twin pairs/triplets 清一色
  { tiles: [0,0,0,1,1,1,2,2,2, 3,4,5, 6,7,8, 8,8], open: 0, expect: true, name: "Chinitsu complex" },
  // 111223344 + pair? (Wait: 111 234 234? total 9+2=11)
  { tiles: [0,0,0,1,1,2,2,3,3, 9,10,11, 18,19,20, 27,27], open: 0, expect: true, name: "111223344 shape" },
  // False 2-pair 0 open
  { tiles: [0,0, 1,1, 2,3,4, 9,10,11, 12,13,14, 18,19,20, 21], open: 0, expect: false, name: "Two pairs incomplete" }
];
for (const c of winCases) {
  const got = E.isWinningHand(E.tilesToCounts34(c.tiles), 5 - c.open);
  assert.equal(got, c.expect, `isWinningHand failed: ${c.name}`);
}
console.log(`PASS: isWinningHand (${winCases.length} cases)`);

// 2. Test calcShanten exact values
const shantenCases = [
  { tiles: [0,1,2, 3,4,5, 9,10,11, 12,13,14, 18,19,20, 27,27], open: 0, expect: -1, name: "Complete hand (-1)" },
  { tiles: [0,1,2, 3,4,5, 9,10,11, 12,13,14, 18,19,20, 27], open: 0, expect: 0, name: "Tanki tenpai (0)" },
  { tiles: [0,1,2, 3,4,5, 9,10,11, 12,13,14, 18,19, 27,27], open: 0, expect: 0, name: "Ryanmen tenpai (0)" },
  { tiles: [0,1,2, 3,4,5, 9,10,11, 12,13,14, 18,19, 27,31], open: 0, expect: 1, name: "1-shanten" },
  { tiles: [0,1,2, 3,4,5, 9,10,11, 12,14, 18,19, 27,31,32], open: 0, expect: 2, name: "2-shanten three melds two taatsu no pair" },
  { tiles: [0,1,2, 3,4,5, 9,10,11, 12,14, 18,19, 27,27,31], open: 0, expect: 1, name: "1-shanten three melds two taatsu with pair" },
  { tiles: [0,1,2, 3,4,5, 9,10, 12,14, 18,19, 27,28,31,32], open: 0, expect: 3, name: "3-shanten two melds three taatsu no pair" },
  { tiles: [0,1,2, 3,4,5, 9,10, 12,14, 18,19, 27,27,31,32], open: 0, expect: 2, name: "2-shanten two melds three taatsu with pair" },
  { tiles: [0,1,2, 9,10,11, 18,19,20, 27,27], open: 2, expect: -1, name: "2 open melds win (-1)" },
  { tiles: [0,1,2, 9,10,11, 18,19, 27,27], open: 2, expect: 0, name: "2 open melds tenpai (0)" },
  { tiles: [25], open: 5, expect: 0, name: "5 open melds tanki (0)" },
  { tiles: [25,25], open: 5, expect: -1, name: "5 open melds win (-1)" },
  { tiles: [0,2,4,6,8, 9,11,13,15,17, 18,20,22,24,26, 27], open: 0, expect: 5, name: "Isolated tiles worst shanten (5)" },
  // 16 tiles with 3 triplets + 1 pair + 1 taatsu + 1 seq? Test overlapping honors
  { tiles: [27,27,27, 28,28,28, 29,29,29, 30,30,30, 31,31, 32,33], open: 0, expect: 1, name: "4 honor triplets + pair (1-shanten)" },
  { tiles: [27,27,27, 28,28,28, 29,29,29, 30,30,30, 31,31,31, 32], open: 0, expect: 0, name: "5 honor triplets tenpai (0)" }
];
for (const c of shantenCases) {
  const got = E.calcShanten(E.tilesToCounts34(c.tiles), c.open);
  assert.equal(got, c.expect, `calcShanten failed: ${c.name} (got ${got}, expected ${c.expect})`);
}
console.log(`PASS: calcShanten (${shantenCases.length} cases)`);

// 3. Test analyzeDiscards17 (4-of-a-kind 0-remaining edge case + performance)
const t0 = performance.now();
for (let i = 0; i < 40; i++) {
  const wall = E.buildWall(false);
  const h = E.sortTiles(wall.slice(0, 17));
  const res = E.analyzeDiscards17(h, [], null, 0);
  assert.ok(res.best && res.candidates.length >= 1, "analyzeDiscards17 produced empty result");
}
const avgMs = (performance.now() - t0) / 40;
assert.ok(avgMs < 20, `analyzeDiscards17 too slow: ${avgMs.toFixed(2)}ms`);

// Specific 0-remaining test: if 4 copies of 3m (tile 2) are visible, it must NOT count as remaining wait!
const fakeState = {
  dealerSeat: 0, roundWind: 0, wall: new Array(60).fill(0),
  players: [
    { hand: [0,1, 3,4,5, 9,10,11, 12,13,14, 18,19,20, 27,27, 30], melds: [], discards: [] },
    { hand: [], melds: [], discards: [2,2] },
    { hand: [], melds: [], discards: [2,2] },
    { hand: [], melds: [], discards: [] }
  ]
};
const edgeRes = E.analyzeDiscards17(fakeState.players[0].hand, [], fakeState, 0);
const dropNorth = edgeRes.candidates.find(c => c.tile === 30);
assert.equal(dropNorth.shanten, 0, "Should be tenpai after dropping north");
assert.equal(dropNorth.totalUkeire, 0, "All four 3m are visible, remaining ukeire must be 0");
console.log(`PASS: analyzeDiscards17 (avg ${avgMs.toFixed(2)}ms, 0-remaining edge OK)`);

// 4. Test scoreTaiwanHand (all major yaku)
function taiOf(res) { return res.totalTai; }
function hasItem(res, nameSub) { return res.items.some(i => i.name.includes(nameSub)); }

// 4a. 門清一摸三 (no double count of 門清 or 自摸)
let s = E.scoreTaiwanHand({
  hand17: [0,1,2, 3,4,5, 9,10,11, 12,13,14, 18,19,20, 22,22],
  openMelds: [], flowers: [], winTile: 0, isTsumo: true, seatWind: 1, roundWind: 0, isDealer: false, dealerStreak: 0
});
assert.ok(hasItem(s, "門清一摸三"), "Should have 門清一摸三");
assert.ok(!s.items.some(i => i.name === "門清" || i.name === "自摸"), "Must not double count 門清/自摸");
assert.equal(taiOf(s), 3);

// 4b. 平胡 (all seq, no honors, no flowers, non-tsumo, ryanmen wait)
s = E.scoreTaiwanHand({
  hand17: [0,1,2, 3,4,5, 9,10,11, 12,13,14, 18,19,20, 22,22],
  openMelds: [], flowers: [], winTile: 5, isTsumo: false, seatWind: 1, roundWind: 0, isDealer: false, dealerStreak: 0
});
assert.ok(hasItem(s, "平胡"), "Should have 平胡");
assert.ok(hasItem(s, "門清"), "Should have 門清");
assert.equal(taiOf(s), 3);

// 4c. 碰碰胡 + 混一色 + 大三元 + 門清一摸三? (Wait: 碰碰胡+大三元+五暗刻+門清一摸三+字一色!)
s = E.scoreTaiwanHand({
  hand17: [31,31,31, 32,32,32, 33,33,33, 27,27,27, 28,28,28, 29,29],
  openMelds: [], flowers: [], winTile: 29, isTsumo: true, seatWind: 0, roundWind: 0, isDealer: true, dealerStreak: 1
});
assert.ok(hasItem(s, "大三元"));
assert.ok(hasItem(s, "字一色"));
assert.ok(hasItem(s, "碰碰胡"));
assert.ok(hasItem(s, "五暗刻"));
assert.ok(hasItem(s, "連1拉1"));
console.log("  Big hand items:", s.items.map(i => `${i.name}(${i.tai})`).join(", "), "Total:", s.totalTai);

// 4d. 小三元 + 混一色 + 門清
s = E.scoreTaiwanHand({
  hand17: [0,1,2, 3,4,5, 31,31,31, 32,32,32, 33,33, 6,7,8],
  openMelds: [], flowers: [], winTile: 6, isTsumo: false, seatWind: 1, roundWind: 0, isDealer: false, dealerStreak: 0
});
assert.ok(hasItem(s, "小三元"));
assert.ok(hasItem(s, "混一色"));

// 4e. 清一色 + 正花 + 花槓
s = E.scoreTaiwanHand({
  hand17: [0,1,2, 3,4,5, 6,7,8, 1,2,3, 4,5,6, 0,0],
  openMelds: [], flowers: [34,35,36,37, 38], winTile: 0, isTsumo: false, seatWind: 0, roundWind: 0, isDealer: false, dealerStreak: 0
});
assert.ok(hasItem(s, "清一色"));
assert.ok(hasItem(s, "花槓"));
assert.ok(hasItem(s, "正花（梅）"));

// 4f. 全求人 (5 open melds, win on discard)
s = E.scoreTaiwanHand({
  hand17: [5,5],
  openMelds: [
    { type: "chi", tiles: [0,1,2] },
    { type: "chi", tiles: [9,10,11] },
    { type: "pon", tiles: [18,18,18] },
    { type: "pon", tiles: [20,20,20] },
    { type: "pon", tiles: [22,22,22] }
  ],
  flowers: [34], winTile: 5, isTsumo: false, seatWind: 1, roundWind: 0, isDealer: false, dealerStreak: 0
});
assert.ok(hasItem(s, "全求人"));
assert.ok(hasItem(s, "單吊（獨聽）"));
console.log("PASS: scoreTaiwanHand (all major yaku checks)");

// 5. Verify detailed teaching explanations, extractDetailedStructure conservation, call details & all 10 CLASSIC_DRILLS
assert.equal(E.CLASSIC_DRILLS.length, 10, "Expected 10 curated CLASSIC_DRILLS puzzles");
for (const d of E.CLASSIC_DRILLS) {
  assert.equal(d.tiles.length, 17, `Classic drill ${d.id} must have 17 tiles`);
  assert.ok(typeof d.lesson === "string" && d.lesson.length >= 10, `Classic drill ${d.id} missing rich lesson`);
  const det = E.extractDetailedStructure(E.tilesToCounts34(d.tiles), []);
  const tileTotal =
    det.melds.reduce((s, m) => s + m.tiles.length, 0) +
    det.pairs.reduce((s, p) => s + p.tiles.length, 0) +
    det.taatsu.reduce((s, t) => s + t.tiles.length, 0) +
    det.singles.length;
  assert.equal(tileTotal, 17, `extractDetailedStructure tile conservation failed on ${d.id}: ${tileTotal}`);

  const r = E.analyzeDiscards17(d.tiles, [], null, 0);
  assert.ok(r.candidates.length >= 2, `Classic drill ${d.id} should have >=2 candidates`);
  assert.ok(r.detailedStructure && r.detailedStructure.melds, "Missing detailedStructure on analyzeDiscards17 result");
  for (const c of r.candidates) {
    assert.ok(c.shortTag && c.shortTag.length >= 2, `Missing shortTag on ${d.id} tile ${c.tile}`);
    assert.ok(c.reason && c.reason.length >= 8, `Missing reason on ${d.id} tile ${c.tile}`);
    assert.ok(c.detail && c.detail.headline && c.detail.principle, `Missing detail fields on ${d.id}`);
    assert.ok(Array.isArray(c.detail.bullets) && c.detail.bullets.length === 4, `Expected 4 explanation bullets on ${d.id}`);
    assert.ok(Array.isArray(c.detail.lostUkeire), `Expected lostUkeire array on ${d.id}`);
  }
  const worse = r.candidates.find(c => c.totalUkeire < r.best.totalUkeire);
  if (worse) {
    assert.ok(worse.detail.lostUkeire.length > 0 || worse.shanten > r.best.shanten, `Expected lostUkeire populated for suboptimal choice in ${d.id}`);
  }
}
// Check evaluateCallDecision structured details (pon on yaku + pass on early non-yaku)
const callState = {
  dealerSeat: 0, roundWind: 0, wall: new Array(60).fill(0),
  players: [
    { hand: [0,1,2, 4,5, 9,10,11, 13,14, 18,19,20, 31,31, 27], melds: [], discards: [] },
    { hand: [], melds: [], discards: [] },
    { hand: [], melds: [], discards: [] },
    { hand: [], melds: [], discards: [] }
  ]
};
const ponRec = E.evaluateCallDecision(0, 31, { canHu: false, canPon: true, canKan: false, chiCombos: [] }, callState);
assert.equal(ponRec.action, "pon", "Should recommend pon on dragon 紅中");
assert.ok(Array.isArray(ponRec.details) && ponRec.details.length === 3, "Expected 3 structured call details");
const passRec = E.evaluateCallDecision(0, 12, { canHu: false, canPon: false, canKan: false, chiCombos: [{ use: [13,14], all: [12,13,14] }] }, callState);
assert.ok(Array.isArray(passRec.details) && passRec.details.length === 3, "Expected 3 structured details on chi/pass decision");
console.log(`PASS: Detailed explanations, call details & CLASSIC_DRILLS (${E.CLASSIC_DRILLS.length} puzzles verified)`);

// 5b. Plain-language post-hand review helpers
assert.equal(E.plainDistanceText(-1), "已經胡牌");
assert.ok(E.plainDistanceText(0).includes("已經聽牌"));
assert.ok(E.plainDistanceText(1).includes("只差 1 步"));
assert.ok(E.plainDistanceText(2).includes("還差 2 步"));

const sampleDrill = E.CLASSIC_DRILLS[0]; // [0,1,2, 4,5, 9,10,11, 13,14,15, 19,20, 23,23, 27, 30]
const sampleAna = E.analyzeDiscards17(sampleDrill.tiles, [], null, 0);
const badMeld = sampleAna.candidates.find(c => c.tile === 1); // breaks sequence 123m
const badRyanmen = sampleAna.candidates.find(c => c.tile === 4); // breaks ryanmen 45m
const badEye = sampleAna.candidates.find(c => c.tile === 23); // breaks unique pair 6s
const testLog = [];
for (const [idx, ch] of [badMeld, badRyanmen, badEye].entries()) {
  const entry = {
    turn: idx + 1,
    playerTurn: idx + 1,
    handBefore: sampleDrill.tiles,
    chosenTile: ch.tile,
    chosen: { shanten: ch.shanten, totalUkeire: ch.totalUkeire, ukeire: ch.ukeire.slice(0, 6), shortTag: ch.shortTag, reason: ch.reason, detail: ch.detail },
    bestTile: sampleAna.best.tile,
    best: { shanten: sampleAna.best.shanten, totalUkeire: sampleAna.best.totalUkeire, ukeire: sampleAna.best.ukeire.slice(0, 6), shortTag: sampleAna.best.shortTag, reason: sampleAna.best.reason, detail: sampleAna.best.detail },
    lostUkeire: ch.detail.lostUkeire.slice(0, 6),
    ukeireDiff: Math.max(0, sampleAna.best.totalUkeire - ch.totalUkeire),
    shantenDiff: Math.max(0, ch.shanten - sampleAna.best.shanten),
    rating: ch.shanten > sampleAna.best.shanten ? "mistake" : "suboptimal",
    impactScore: (ch.shanten - sampleAna.best.shanten) * 100 + Math.max(0, sampleAna.best.totalUkeire - ch.totalUkeire)
  };
  testLog.push(entry);
  const plain = E.buildPlainReviewExplanation(entry);
  assert.ok(plain.badgeText.length > 0 && plain.whatWentWrong.length > 10 && plain.whyBestIsBetter.length > 10 && plain.simpleTip.length > 8);
  // Ensure no bare unexplained jargon leaks into beginner-facing plain review sentences
  for (const field of [plain.badgeText, plain.whatWentWrong, plain.whyBestIsBetter, plain.simpleTip]) {
    assert.ok(!field.includes("向聽") && !field.includes("進張") && !field.includes("客風") && !field.includes("么九") && !field.includes("雀頭"), `Found raw jargon in plain review: ${field}`);
  }
}
const sumWithMistakes = E.buildRoundPlainSummary(testLog, { kind: "win", winnerSeat: 1, player0EndShanten: 1, player0EndWaits: [] });
assert.ok(sumWithMistakes.topHabitLabel.length > 0 && sumWithMistakes.topHabitTip.length > 8 && sumWithMistakes.endNote.includes("只差 1 步"));

const bestEntry = {
  turn: 1, playerTurn: 1, handBefore: sampleDrill.tiles,
  chosenTile: sampleAna.best.tile,
  chosen: { shanten: sampleAna.best.shanten, totalUkeire: sampleAna.best.totalUkeire, shortTag: sampleAna.best.shortTag, detail: sampleAna.best.detail },
  bestTile: sampleAna.best.tile,
  best: { shanten: sampleAna.best.shanten, totalUkeire: sampleAna.best.totalUkeire, shortTag: sampleAna.best.shortTag, detail: sampleAna.best.detail },
  lostUkeire: [], ukeireDiff: 0, shantenDiff: 0, rating: "best", impactScore: 0
};
const sumFlawless = E.buildRoundPlainSummary([bestEntry], { kind: "draw", player0EndShanten: 0, player0EndWaits: [3, 6] });
assert.equal(sumFlawless.gradeLabel, "發揮超穩");
assert.ok(sumFlawless.highlightMove && sumFlawless.endNote.includes("已經聽牌"));

const sumEmpty = E.buildRoundPlainSummary([], { kind: "win", winnerSeat: 2, player0EndShanten: 2, player0EndWaits: [] });
assert.equal(sumEmpty.total, 0);
assert.ok(sumEmpty.headline.includes("還沒輪到你"));
console.log("PASS: Plain-language review helpers (jargon-free checks & summaries OK)");

// 6. Full 40-hand 4-AI simulation stress test (conservation + invariants + 0 crashes)
let winCount = 0, drawCount = 0;
for (let h = 0; h < 40; h++) {
  const withFlowers = h % 2 === 0;
  const expectedTotal = withFlowers ? 144 : 136;
  const wall = E.buildWall(withFlowers);
  const players = [0,1,2,3].map(() => ({ hand: [], melds: [], discards: [], flowers: [] }));
  for (let s = 0; s < 4; s++) {
    for (let k = 0; k < 16; k++) players[s].hand.push(wall.shift());
  }
  players[0].hand.push(wall.shift());
  for (let s = 0; s < 4; s++) {
    const p = players[s];
    while (true) {
      const fi = p.hand.findIndex(E.isFlower);
      if (fi === -1) break;
      p.flowers.push(p.hand.splice(fi, 1)[0]);
      p.hand.push(wall.pop());
    }
  }

  function assertConservation(phase) {
    let total = wall.length;
    let kongExtra = 0;
    for (let s = 0; s < 4; s++) {
      const p = players[s];
      total += p.hand.length + p.discards.length + p.flowers.length;
      for (const m of p.melds) {
        total += m.tiles.length;
        if (m.type === "kan" || m.type === "ankan") kongExtra++;
      }
      const eff = p.hand.length + p.melds.length * 3;
      assert.ok(eff === 16 || eff === 17, `Hand ${h} ${phase} seat ${s} invalid eff size: ${eff}`);
    }
    assert.equal(total, expectedTotal, `Hand ${h} ${phase} conservation mismatch: ${total} != ${expectedTotal}`);
  }

  let turn = 0;
  let ended = false;
  let steps = 0;
  while (!ended && steps++ < 150) {
    assertConservation("before turn");
    const p = players[turn];
    if (E.isWinningHand(E.tilesToCounts34(p.hand), 5 - p.melds.length)) {
      winCount++;
      ended = true;
      break;
    }
    // Check ankan/kakan
    const kongs = E.getSelfKongOptions(p);
    if (kongs.ankan.length > 0 && wall.length > E.DEAD_WALL_COUNT) {
      const kt = kongs.ankan[0];
      for (let k = 0; k < 4; k++) p.hand.splice(p.hand.indexOf(kt), 1);
      p.melds.push({ type: "ankan", tiles: [kt,kt,kt,kt] });
      let rep = wall.pop();
      while (E.isFlower(rep) && wall.length > E.DEAD_WALL_COUNT) { p.flowers.push(rep); rep = wall.pop(); }
      if (E.isFlower(rep)) { p.flowers.push(rep); drawCount++; ended = true; break; }
      p.hand.push(rep);
      continue;
    }

    const st = { dealerSeat: 0, roundWind: 0, wall, players };
    const ana = E.analyzeDiscards17(p.hand, p.melds, st, turn);
    const disc = ana.best.tile;
    p.hand.splice(p.hand.indexOf(disc), 1);
    p.discards.push(disc);

    // Check Hu > Pon > Chi
    let claimed = false;
    for (let off = 1; off <= 3; off++) {
      const s = (turn + off) % 4;
      const op = players[s];
      const cnt = E.tilesToCounts34(op.hand);
      cnt[disc]++;
      if (E.isWinningHand(cnt, 5 - op.melds.length)) {
        winCount++;
        ended = true;
        claimed = true;
        break;
      }
    }
    if (ended) break;

    for (let off = 1; off <= 3; off++) {
      const s = (turn + off) % 4;
      const op = players[s];
      const cnt = E.tilesToCounts34(op.hand);
      if (cnt[disc] >= 2) {
        const rec = E.evaluateCallDecision(s, disc, { canHu: false, canPon: true, canKan: cnt[disc] >= 3 && wall.length > E.DEAD_WALL_COUNT, chiCombos: [] }, st);
        if (rec.action === "pon") {
          p.discards.pop();
          op.hand.splice(op.hand.indexOf(disc), 1);
          op.hand.splice(op.hand.indexOf(disc), 1);
          op.melds.push({ type: "pon", tiles: [disc,disc,disc] });
          turn = s;
          claimed = true;
          break;
        }
      }
    }
    if (claimed) continue;

    // Next seat chi or draw
    const nextSeat = (turn + 1) % 4;
    const np = players[nextSeat];
    const chiCombos = E.getChiCombos(np.hand, disc);
    if (chiCombos.length > 0) {
      const rec = E.evaluateCallDecision(nextSeat, disc, { canHu: false, canPon: false, canKan: false, chiCombos }, st);
      if (rec.action === "chi" && rec.combo) {
        p.discards.pop();
        for (const u of rec.combo.use) np.hand.splice(np.hand.indexOf(u), 1);
        np.melds.push({ type: "chi", tiles: E.sortTiles(rec.combo.all) });
        turn = nextSeat;
        continue;
      }
    }

    if (wall.length <= E.DEAD_WALL_COUNT) {
      drawCount++;
      ended = true;
      break;
    }
    let drawn = wall.shift();
    while (E.isFlower(drawn)) {
      np.flowers.push(drawn);
      if (wall.length <= E.DEAD_WALL_COUNT) {
        drawCount++;
        ended = true;
        break;
      }
      drawn = wall.pop();
    }
    if (ended) break;
    np.hand.push(drawn);
    turn = nextSeat;
  }
  assert.ok(ended, `Hand ${h} did not terminate within 150 steps`);
}
console.log(`PASS: 40-hand full 4-AI simulation (wins=${winCount}, draws=${drawCount}, conservation=100%)`);
