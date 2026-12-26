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
    buildRoundPlainSummary, CLASSIC_DRILLS, TILE_NAMES,
    AI_LEVELS, clampAiLevel, getAiLevelMeta, evaluateAiTableDanger,
    chooseAiDiscard, chooseAiClaim, chooseAiSelfKong, captureReviewSnapshot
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

// 7. AI 5-Level Metadata, Fairness & Zero-Cheating Proof
assert.equal(E.AI_LEVELS.length, 5, "Expected exactly 5 AI levels");
assert.equal(E.clampAiLevel(0), 1);
assert.equal(E.clampAiLevel(9), 5);
assert.equal(E.clampAiLevel(NaN), 3);
assert.equal(E.clampAiLevel("4"), 4);
for (let lv = 1; lv <= 5; lv++) {
  const m = E.getAiLevelMeta(lv);
  assert.equal(m.level, lv);
  assert.ok(m.name && m.label && m.desc && m.dot);
}

// Verify buildWall randomness & exact tile counts across 100 shuffles
const firstTiles = new Set();
for (let i = 0; i < 100; i++) {
  const w144 = E.buildWall(true);
  const w136 = E.buildWall(false);
  assert.equal(w144.length, 144);
  assert.equal(w136.length, 136);
  firstTiles.add(w144[0]);
}
assert.ok(firstTiles.size >= 15, `buildWall randomness looks too narrow: ${firstTiles.size} distinct first tiles in 100 shuffles`);

function makeSeededRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Zero-cheating proof: hidden opponent hands & wall contents must NOT affect ANY AI level
const cheatHand = [0,1,2, 4,5, 9,10,11, 13,14, 18,19,20, 27,27,27,27]; // also has ankan option
const fullState = {
  dealerSeat: 1,
  dealerStreak: 1,
  roundWind: 0,
  wall: E.buildWall(false).slice(0, 48),
  lastDiscard: { seat: 1, tile: 31, riverIndex: 2 },
  players: [
    { seat: 0, name: "P0", style: "player", hand: [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15], melds: [{ type: "pon", tiles: [31,31,31] }], discards: [26, 25], flowers: [] },
    { seat: 1, name: "P1", style: "aggressive", hand: [2,2,2, 3,3,3, 4,4,4, 5,5,5, 6,6,6, 32], melds: [{ type: "pon", tiles: [1,1,1] }, { type: "chi", tiles: [3,4,5] }], discards: [10, 11, 19, 20, 22, 23], flowers: [] },
    { seat: 2, name: "P2", style: "menzen", hand: cheatHand.slice(), melds: [], discards: [8, 17], flowers: [] },
    { seat: 3, name: "P3", style: "flexible", hand: [12,12,12, 13,13,13, 14,14,14, 15,15,15, 29,29,29, 30], melds: [], discards: [0, 9, 18], flowers: [] }
  ]
};
const redactedState = {
  dealerSeat: fullState.dealerSeat,
  dealerStreak: fullState.dealerStreak,
  roundWind: fullState.roundWind,
  wall: new Array(fullState.wall.length).fill(-1),
  lastDiscard: { ...fullState.lastDiscard },
  players: fullState.players.map((pl, idx) => ({
    ...pl,
    hand: idx === 2 ? pl.hand.slice() : [],
    melds: pl.melds.map(m => ({ ...m, tiles: m.tiles.slice() })),
    discards: pl.discards.slice(),
    flowers: pl.flowers.slice()
  }))
};

const claimHand = [0,1,2, 4,5, 9,10,11, 13,14, 18,19,20, 31,31, 22];
const claimFull = { ...fullState, players: fullState.players.map((p, i) => i === 2 ? { ...p, hand: claimHand.slice() } : p) };
const claimRedacted = { ...redactedState, players: redactedState.players.map((p, i) => i === 2 ? { ...p, hand: claimHand.slice() } : p) };
const claimOpts = { canHu: false, canPon: true, canKan: false, chiCombos: [] };

for (let lv = 1; lv <= 5; lv++) {
  const dFull = E.chooseAiDiscard(fullState.players[2].hand, fullState.players[2].melds, fullState, 2, lv, makeSeededRng(1234 + lv));
  const dRed = E.chooseAiDiscard(redactedState.players[2].hand, redactedState.players[2].melds, redactedState, 2, lv, makeSeededRng(1234 + lv));
  assert.equal(dFull, dRed, `Zero-cheating failed for chooseAiDiscard at Lv.${lv}`);

  const cFull = E.chooseAiClaim(2, 31, claimOpts, claimFull, lv, makeSeededRng(5678 + lv));
  const cRed = E.chooseAiClaim(2, 31, claimOpts, claimRedacted, lv, makeSeededRng(5678 + lv));
  assert.deepEqual(cFull, cRed, `Zero-cheating failed for chooseAiClaim at Lv.${lv}`);

  const kFull = E.chooseAiSelfKong(2, fullState, lv, makeSeededRng(9012 + lv));
  const kRed = E.chooseAiSelfKong(2, redactedState, lv, makeSeededRng(9012 + lv));
  assert.deepEqual(kFull, kRed, `Zero-cheating failed for chooseAiSelfKong at Lv.${lv}`);
}
console.log("PASS: AI 5-level metadata, buildWall randomness & zero-cheating proof (Lv.1-Lv.5 identical with redacted hidden info)");

// 8. Skill Differentiation, Performance & Fair Simulations
// 8a. Defense scenario: opponent has 3 open 萬子 melds + discarded non-萬 tiles -> flush 萬 reading
// AI seat 2 is >=2-shanten holding live middle 萬 (4m=3) and safe genbutsu honor 北 (30)
const defState = {
  dealerSeat: 1,
  dealerStreak: 0,
  roundWind: 0,
  wall: new Array(32).fill(0), // 16 live wall tiles left
  players: [
    { seat: 0, name: "P0", style: "player", hand: [], melds: [], discards: [30, 17, 26], flowers: [] },
    {
      seat: 1, name: "P1", style: "aggressive", hand: [],
      melds: [
        { type: "chi", tiles: [0,1,2] },
        { type: "pon", tiles: [5,5,5] },
        { type: "chi", tiles: [6,7,8] }
      ],
      discards: [30, 9, 10, 19, 20, 22, 23],
      flowers: []
    },
    { seat: 2, name: "P2", style: "flexible", hand: [3, 11,13, 15,16, 18,20, 21,23, 24,26, 27,28, 29, 30, 31,32], melds: [], discards: [], flowers: [] },
    { seat: 3, name: "P3", style: "menzen", hand: [], melds: [], discards: [30, 12], flowers: [] }
  ]
};
const lv5DefPick = E.chooseAiDiscard(defState.players[2].hand, [], defState, 2, 5, makeSeededRng(7));
assert.equal(lv5DefPick, 30, `Lv.5 should fold with genbutsu 北(30) against 3-meld 萬 flush threat (got ${E.TILE_NAMES[lv5DefPick]})`);

// 8b. Tenpai EV scenario (classic Taiwanese pro decision):
// Both dropping 24(7s) and dropping 22(5s) leave 4 live waits at tenpai:
// - Drop 24(7s): shanpon wait on 5s(2) + 雙風 東(2) = 4 tiles, unlocks 碰碰胡(+4台) + 四暗刻 + 東(+2台)!
// - Drop 22(5s): kanchan wait on 6s(4) = 4 tiles, loses 碰碰胡 & 雙風!
const evHand = [0,0,0, 4,4,4, 9,9,9, 18,18,18, 22,22, 27,27, 24];
const evState = {
  dealerSeat: 0, dealerStreak: 0, roundWind: 0, wall: new Array(60).fill(0),
  players: [
    { seat: 0, name: "P0", style: "player", hand: evHand.slice(), melds: [], discards: [], flowers: [] },
    { seat: 1, name: "P1", style: "aggressive", hand: [], melds: [], discards: [], flowers: [] },
    { seat: 2, name: "P2", style: "menzen", hand: [], melds: [], discards: [], flowers: [] },
    { seat: 3, name: "P3", style: "flexible", hand: [], melds: [], discards: [], flowers: [] }
  ]
};
assert.equal(E.chooseAiDiscard(evHand, [], evState, 0, 4, makeSeededRng(1)), 24, "Lv.4 should keep 碰碰胡 + 雙風 東 tenpai EV");
assert.equal(E.chooseAiDiscard(evHand, [], evState, 0, 5, makeSeededRng(1)), 24, "Lv.5 should keep 碰碰胡 + 雙風 東 tenpai EV");

// 8c. Accuracy gradient on CLASSIC_DRILLS & Lv.5 benchmark (< 20ms avg)
let lv1NonBest = 0, lv3NonBest = 0;
let lv5TotalMs = 0;
const rng1 = makeSeededRng(2026);
const rng3 = makeSeededRng(2026);
for (let rep = 0; rep < 3; rep++) {
  for (const d of E.CLASSIC_DRILLS) {
    const ana = E.analyzeDiscards17(d.tiles, [], null, 0, { skipExplanations: true });
    const p1 = E.chooseAiDiscard(d.tiles, [], null, 0, 1, rng1);
    const p3 = E.chooseAiDiscard(d.tiles, [], null, 0, 3, rng3);
    const t5 = performance.now();
    E.chooseAiDiscard(d.tiles, [], null, 0, 5, rng3);
    lv5TotalMs += performance.now() - t5;
    if (p1 !== ana.best.tile) lv1NonBest++;
    if (p3 !== ana.best.tile) lv3NonBest++;
  }
}
const lv5AvgMs = lv5TotalMs / (3 * E.CLASSIC_DRILLS.length);
assert.ok(lv1NonBest > lv3NonBest + 8, `Expected Lv.1 to make far more suboptimal discards than Lv.3 (lv1=${lv1NonBest}, lv3=${lv3NonBest})`);
assert.ok(lv5AvgMs < 20, `Lv.5 chooseAiDiscard too slow: ${lv5AvgMs.toFixed(2)}ms`);

// 8d. Helper to simulate full fair games with arbitrary seat AI levels
function simulateHands(numHands, seatLevels, seedBase) {
  let winsBySeat = [0, 0, 0, 0];
  let scoreBySeat = [0, 0, 0, 0];
  let draws = 0;
  const rng = makeSeededRng(seedBase);
  for (let h = 0; h < numHands; h++) {
    const withFlowers = h % 2 === 0;
    const expectedTotal = withFlowers ? 144 : 136;
    const wall = E.buildWall(withFlowers);
    const dealerSeat = h % 4;
    const players = [0,1,2,3].map(s => ({
      seat: s, name: `P${s}`, style: s === 1 ? "aggressive" : (s === 2 ? "menzen" : (s === 3 ? "flexible" : "player")),
      hand: [], melds: [], discards: [], flowers: [], drawnTile: null, lastDrawRinshan: false
    }));
    for (let s = 0; s < 4; s++) {
      for (let k = 0; k < 16; k++) players[s].hand.push(wall.shift());
    }
    const fd = wall.shift();
    players[dealerSeat].hand.push(fd);
    players[dealerSeat].drawnTile = fd;
    for (let s = 0; s < 4; s++) {
      const p = players[s];
      while (true) {
        const fi = p.hand.findIndex(E.isFlower);
        if (fi === -1) break;
        p.flowers.push(p.hand.splice(fi, 1)[0]);
        if (wall.length <= E.DEAD_WALL_COUNT) break;
        p.hand.push(wall.pop());
      }
    }

    function checkConservation() {
      let tot = wall.length;
      for (let s = 0; s < 4; s++) {
        const p = players[s];
        tot += p.hand.length + p.discards.length + p.flowers.length;
        for (const m of p.melds) tot += m.tiles.length;
        const eff = p.hand.length + p.melds.length * 3;
        assert.ok(eff === 16 || eff === 17, `Sim hand ${h} seat ${s} invalid eff size ${eff}`);
      }
      assert.equal(tot, expectedTotal, `Sim hand ${h} conservation mismatch ${tot} != ${expectedTotal}`);
    }

    let turn = dealerSeat;
    let ended = false;
    let steps = 0;
    const st = { dealerSeat, dealerStreak: 0, roundWind: 0, wall, players, lastDiscard: null };
    while (!ended && steps++ < 160) {
      checkConservation();
      const p = players[turn];
      if (E.isWinningHand(E.tilesToCounts34(p.hand), 5 - p.melds.length)) {
        const sc = E.scoreTaiwanHand({
          hand17: p.hand.slice(), openMelds: p.melds, flowers: p.flowers,
          winTile: p.drawnTile ?? p.hand[p.hand.length - 1], isTsumo: true,
          seatWind: (turn - dealerSeat + 4) % 4, roundWind: 0, isDealer: turn === dealerSeat, dealerStreak: 0
        });
        winsBySeat[turn]++;
        for (let s = 0; s < 4; s++) {
          if (s === turn) scoreBySeat[s] += sc.totalPoints * 3;
          else scoreBySeat[s] -= sc.totalPoints;
        }
        ended = true;
        break;
      }

      const kong = E.chooseAiSelfKong(turn, st, seatLevels[turn], rng);
      if (kong.type === "ankan" && wall.length > E.DEAD_WALL_COUNT) {
        for (let k = 0; k < 4; k++) p.hand.splice(p.hand.indexOf(kong.tile), 1);
        p.melds.push({ type: "ankan", tiles: [kong.tile, kong.tile, kong.tile, kong.tile], fromSeat: turn });
        let rep = wall.pop();
        while (E.isFlower(rep) && wall.length > E.DEAD_WALL_COUNT) { p.flowers.push(rep); rep = wall.pop(); }
        if (E.isFlower(rep)) { p.flowers.push(rep); draws++; ended = true; break; }
        p.hand.push(rep);
        p.drawnTile = rep;
        continue;
      }
      if (kong.type === "kakan" && wall.length > E.DEAD_WALL_COUNT) {
        p.hand.splice(p.hand.indexOf(kong.tile), 1);
        p.melds[kong.meldIndex].type = "kan";
        p.melds[kong.meldIndex].tiles.push(kong.tile);
        let rep = wall.pop();
        while (E.isFlower(rep) && wall.length > E.DEAD_WALL_COUNT) { p.flowers.push(rep); rep = wall.pop(); }
        if (E.isFlower(rep)) { p.flowers.push(rep); draws++; ended = true; break; }
        p.hand.push(rep);
        p.drawnTile = rep;
        continue;
      }

      const disc = E.chooseAiDiscard(p.hand, p.melds, st, turn, seatLevels[turn], rng);
      p.hand.splice(p.hand.indexOf(disc), 1);
      p.drawnTile = null;
      p.discards.push(disc);
      st.lastDiscard = { seat: turn, tile: disc, riverIndex: p.discards.length - 1 };

      // Check Hu first
      let claimed = false;
      for (let off = 1; off <= 3; off++) {
        const s = (turn + off) % 4;
        const op = players[s];
        const cnt = E.tilesToCounts34(op.hand);
        cnt[disc]++;
        if (E.isWinningHand(cnt, 5 - op.melds.length)) {
          const sc = E.scoreTaiwanHand({
            hand17: op.hand.concat([disc]), openMelds: op.melds, flowers: op.flowers,
            winTile: disc, isTsumo: false,
            seatWind: (s - dealerSeat + 4) % 4, roundWind: 0, isDealer: s === dealerSeat, dealerStreak: 0
          });
          winsBySeat[s]++;
          scoreBySeat[s] += sc.totalPoints;
          scoreBySeat[turn] -= sc.totalPoints;
          ended = true;
          claimed = true;
          break;
        }
      }
      if (ended) break;

      // Check Pon/Kan
      for (let off = 1; off <= 3; off++) {
        const s = (turn + off) % 4;
        const op = players[s];
        const cnt = E.tilesToCounts34(op.hand);
        const canPon = cnt[disc] >= 2;
        const canKan = cnt[disc] >= 3 && wall.length > E.DEAD_WALL_COUNT;
        if (!canPon && !canKan) continue;
        const dec = E.chooseAiClaim(s, disc, { canHu: false, canPon, canKan, chiCombos: [] }, st, seatLevels[s], rng);
        if (dec.action === "kan") {
          p.discards.pop();
          for (let k = 0; k < 3; k++) op.hand.splice(op.hand.indexOf(disc), 1);
          op.melds.push({ type: "kan", tiles: [disc, disc, disc, disc], fromSeat: turn });
          let rep = wall.pop();
          while (E.isFlower(rep) && wall.length > E.DEAD_WALL_COUNT) { op.flowers.push(rep); rep = wall.pop(); }
          if (E.isFlower(rep)) { op.flowers.push(rep); draws++; ended = true; claimed = true; break; }
          op.hand.push(rep);
          op.drawnTile = rep;
          turn = s;
          claimed = true;
          break;
        }
        if (dec.action === "pon") {
          p.discards.pop();
          for (let k = 0; k < 2; k++) op.hand.splice(op.hand.indexOf(disc), 1);
          op.melds.push({ type: "pon", tiles: [disc, disc, disc], fromSeat: turn });
          turn = s;
          claimed = true;
          break;
        }
      }
      if (ended) break;
      if (claimed) continue;

      // Check Chi
      const nextSeat = (turn + 1) % 4;
      const np = players[nextSeat];
      const chiCombos = E.getChiCombos(np.hand, disc);
      if (chiCombos.length > 0) {
        const dec = E.chooseAiClaim(nextSeat, disc, { canHu: false, canPon: false, canKan: false, chiCombos }, st, seatLevels[nextSeat], rng);
        if (dec.action === "chi" && dec.combo) {
          p.discards.pop();
          for (const u of dec.combo.use) np.hand.splice(np.hand.indexOf(u), 1);
          np.melds.push({ type: "chi", tiles: E.sortTiles(dec.combo.all), fromSeat: turn });
          turn = nextSeat;
          continue;
        }
      }

      if (wall.length <= E.DEAD_WALL_COUNT) { draws++; ended = true; break; }
      let drawn = wall.shift();
      while (E.isFlower(drawn)) {
        np.flowers.push(drawn);
        if (wall.length <= E.DEAD_WALL_COUNT) { draws++; ended = true; break; }
        drawn = wall.pop();
      }
      if (ended) break;
      np.hand.push(drawn);
      np.drawnTile = drawn;
      turn = nextSeat;
    }
    assert.ok(ended, `Sim hand ${h} did not terminate`);
  }
  return { winsBySeat, scoreBySeat, draws };
}

// 60-hand fair Lv.5 (seats 0,2) vs Lv.1 (seats 1,3) head-to-head
const h2h = simulateHands(60, [5, 1, 5, 1], 77777);
const lv5Wins = h2h.winsBySeat[0] + h2h.winsBySeat[2];
const lv1Wins = h2h.winsBySeat[1] + h2h.winsBySeat[3];
const lv5Net = h2h.scoreBySeat[0] + h2h.scoreBySeat[2];
const lv1Net = h2h.scoreBySeat[1] + h2h.scoreBySeat[3];
console.log(`  60-hand fair H2H: Lv.5 wins=${lv5Wins} net=${lv5Net} | Lv.1 wins=${lv1Wins} net=${lv1Net} | draws=${h2h.draws}`);
assert.ok(lv5Wins > lv1Wins || lv5Net > lv1Net, `Expected Lv.5 to outperform Lv.1 in fair 60-hand match`);
assert.ok(lv5Wins > lv1Wins && lv5Net > lv1Net, `Expected Lv.5 to lead both wins and net score over Lv.1 (wins ${lv5Wins} vs ${lv1Wins}, net ${lv5Net} vs ${lv1Net})`);

// 15-hand all-5-levels stress test (3 hands per level)
for (let lv = 1; lv <= 5; lv++) {
  const res = simulateHands(3, [lv, lv, lv, lv], 10000 + lv * 100);
  assert.equal(res.winsBySeat.reduce((a, b) => a + b, 0) + res.draws, 3);
}
console.log(`PASS: AI skill differentiation & stress tests (lv1NonBest=${lv1NonBest}/30, lv3NonBest=${lv3NonBest}/30, lv5Avg=${lv5AvgMs.toFixed(2)}ms, 15-hand all-level stress OK)`);

// 9. Review Tabletop Snapshot (captureReviewSnapshot): completeness, privacy & immutability
assert.equal(E.captureReviewSnapshot(null), null, "captureReviewSnapshot(null) must return null");
const snapSource = {
  roundWind: 1,
  dealerSeat: 2,
  dealerStreak: 2,
  wall: new Array(46).fill(5),
  lastDiscard: { seat: 3, tile: 14, riverIndex: 1 },
  players: [
    { name: "你", hand: [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16], drawnTile: 16, melds: [], discards: [27], flowers: [34] },
    { name: "阿明", hand: [1,1,1,2,2,2,3,3,3,4,4,4,5], melds: [{ type: "pon", tiles: [31,31,31], fromSeat: 2 }], discards: [18, 19], flowers: [] },
    { name: "靜雅", hand: [6,6,6,7,7,7,8,8,8,9,9,9,10,10,10,11], melds: [], discards: [28, 29], flowers: [35] },
    { name: "老周", hand: [12,12,12,13,13,13,14,14,14,15,15,15,16], melds: [{ type: "chi", tiles: [20,21,22], fromSeat: 2 }], discards: [30, 14], flowers: [] }
  ]
};
const snap = E.captureReviewSnapshot(snapSource);
assert.equal(snap.roundWind, 1);
assert.equal(snap.dealerSeat, 2);
assert.equal(snap.dealerStreak, 2);
assert.equal(snap.wallLeft, 30); // 46 - 16 dead wall
assert.equal(snap.drawnTile, 16);
assert.deepEqual(JSON.parse(JSON.stringify(snap.lastDiscard)), { seat: 3, tile: 14 });
assert.equal(snap.seats.length, 4);
assert.equal(snap.seats[2].isDealer, true);
assert.equal(snap.seats[2].wind, 0);
assert.equal(snap.seats[0].handCount, 17);
assert.equal(snap.seats[1].handCount, 13);
for (const s of snap.seats) {
  assert.equal("hand" in s, false, `Snapshot seat ${s.seat} must NOT leak concealed hand array`);
}

// Mutate source state heavily and confirm snapshot stays completely immutable
snapSource.players[0].drawnTile = 99;
snapSource.players[0].discards.push(33);
snapSource.players[0].flowers.push(36);
snapSource.players[1].melds[0].tiles.push(31);
snapSource.players[3].discards[0] = 0;
snapSource.wall.pop();
snapSource.lastDiscard.tile = 0;

assert.equal(snap.drawnTile, 16);
assert.equal(snap.wallLeft, 30);
assert.deepEqual(JSON.parse(JSON.stringify(snap.lastDiscard)), { seat: 3, tile: 14 });
assert.deepEqual(JSON.parse(JSON.stringify(snap.seats[0].discards)), [27]);
assert.deepEqual(JSON.parse(JSON.stringify(snap.seats[0].flowers)), [34]);
assert.deepEqual(JSON.parse(JSON.stringify(snap.seats[1].melds[0].tiles)), [31,31,31]);
assert.deepEqual(JSON.parse(JSON.stringify(snap.seats[3].discards)), [30, 14]);
console.log("PASS: captureReviewSnapshot (completeness, privacy & deep-copy immutability OK)");
