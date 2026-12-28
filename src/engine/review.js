import { DEAD_WALL_COUNT, TILE_NAMES, SEAT_PROFILES } from "./constants.js";

import { seatWindOf } from "./tiles.js";

// Plain-language distance description for beginners (no bare "向聽" jargon)
export function plainDistanceText(shanten) {
  if (shanten <= -1) return "已經胡牌";
  if (shanten === 0) return "已經聽牌（只差最後 1 張就胡）";
  if (shanten === 1) return "離聽牌只差 1 步（再湊好 1 組就聽牌）";
  return `離聽牌還差 ${shanten} 步`;
}

// Short plain status for side-by-side comparison cards
export function plainDistanceShort(shanten) {
  if (shanten <= -1) return "已經胡牌";
  if (shanten === 0) return "直接聽牌";
  if (shanten === 1) return "只差 1 步聽牌";
  return `還差 ${shanten} 步聽牌`;
}

// Format incoming tiles list in plain friendly wording (e.g., "三萬(4張)、六萬(4張)")
export function formatPlainTileList(list, max = 4) {
  if (!list || list.length === 0) return "";
  const text = list.slice(0, max).map(u => `${TILE_NAMES[u.tile]}(${u.remaining}張)`).join("、");
  return list.length > max ? `${text} 等 ${list.length} 種` : text;
}

// Classify a mistake turn into a clear, actionable everyday habit
export function classifyMistakeHabit(entry) {
  const cRole = entry?.chosen?.detail?.roleTag || "";
  const bRole = entry?.best?.detail?.roleTag || "";
  const shantenDiff = entry?.shantenDiff || 0;
  const bestShanten = entry?.best?.shanten ?? 9;

  if (cRole === "順子中牌" || cRole === "完整暗刻" || cRole === "字牌暗刻") {
    return {
      key: "broken_meld",
      label: "不小心拆掉已經湊好的組",
      advice: "打牌前先用眼睛圈出「已經連成 3 張的順子」或「3 張一樣的牌」，這些都是最珍貴的進度，除非真的要躲槍，否則千萬別拆開。"
    };
  }
  if (cRole === "唯一眼位") {
    return {
      key: "broken_eye",
      label: "拆掉手上唯一一對「眼」",
      advice: "胡牌一定要有「一對兩張一樣的牌」當眼。如果手牌只剩這唯一一對，先留著它，才不會變成缺眼睛、反而更難胡。"
    };
  }
  if (cRole === "兩面好搭") {
    return {
      key: "broken_ryanmen",
      label: "太早拆掉兩頭都能等的順子",
      advice: "像「四五萬」這種前後都能等的組合（等三萬、六萬）最好胡！遇到要丟牌時，優先找單張字牌或邊邊的 1、9 來打。"
    };
  }
  if (bRole === "絕張死字" || bRole === "已見孤字" || bRole === "孤張客風" || bRole === "孤張役牌") {
    return {
      key: "kept_honor",
      label: "容易留著孤單的字牌",
      advice: "出牌前先掃一眼有沒有孤單的「東南西北中發白」，它們不能連成順子，尤其別人桌上已經出現過時，最該優先打掉！"
    };
  }
  if (bRole === "孤張么九" || bRole === "弱邊張搭" || bRole === "弱邊張內牌" || bRole === "孤張二八") {
    return {
      key: "kept_edge",
      label: "容易留著邊邊的數字牌",
      advice: "數字 1、9（還有旁邊沒朋友的 2、8）最難連成順子。手牌太擠的時候，優先從角落的 1、9 開始丟，把空間留給中間的 3～7。"
    };
  }
  if (bestShanten === 0 && (shantenDiff > 0 || (entry?.ukeireDiff || 0) >= 2)) {
    return {
      key: "narrow_wait",
      label: "錯過更寬、更好胡的聽牌",
      advice: "快聽牌時先比一比「哪一種打法能等的牌比較多」——可以等 8 張牌一定比只等 3、4 張更容易胡！"
    };
  }
  return {
    key: "general_ukeire",
    label: "沒挑到讓選擇最多的一張",
    advice: "拿不定主意時，照這個順序挑就對了：單張字牌 → 邊邊的 1 和 9 → 只差中間一張的卡縫組合 → 最後才動兩頭都能等的組合。"
  };
}

// Build plain-language explanation story for a single review card (zero unexplained jargon)
export function buildPlainReviewExplanation(entry) {
  const chosenName = TILE_NAMES[entry.chosenTile];
  const bestName = TILE_NAMES[entry.bestTile];
  const cRole = entry.chosen?.detail?.roleTag || "";
  const bRole = entry.best?.detail?.roleTag || "";
  const shantenDiff = entry.shantenDiff || 0;
  const ukeireDiff = entry.ukeireDiff || 0;
  const chosenU = entry.chosen?.totalUkeire ?? 0;
  const bestU = entry.best?.totalUkeire ?? 0;
  const lostList = entry.lostUkeire || [];
  const habit = classifyMistakeHabit(entry);

  const badgeText = shantenDiff > 0
    ? `多慢了 ${shantenDiff} 步聽牌`
    : (ukeireDiff > 0 ? `少了 ${ukeireDiff} 張好牌機會` : "有更順手的打法");

  // 1. ❌ What went wrong with the player's actual discard
  let chosenReason = "";
  switch (cRole) {
    case "順子中牌":
      chosenReason = `這張「${chosenName}」本來已經和旁邊的牌連成一組完整的順子了，打掉等於親手拆掉一組做好的牌`;
      break;
    case "完整暗刻":
    case "字牌暗刻":
      chosenReason = `你手上已經有 3 張一樣的「${chosenName}」（做好的刻子），打掉一張會直接少掉一組完整的牌`;
      break;
    case "唯一眼位":
      chosenReason = `「${chosenName}」這對是你手上唯一的一組「眼」（兩張一樣的牌），拆掉之後還得重新摸對子才能胡`;
      break;
    case "兩面好搭":
      chosenReason = `這張「${chosenName}」本來屬於「兩頭都能連成順子」的好組合，是最容易摸到配對的牌，拆掉非常可惜`;
      break;
    case "嵌張搭子":
      chosenReason = `雖然「${chosenName}」是等中間那一張的卡縫組合，但比起其他更沒用的牌，這裡先留著它選擇比較多`;
      break;
    case "孤張中張":
      chosenReason = `「${chosenName}」是中間的數字牌（3～7），左右兩邊都很容易摸到牌連成順子，早早丟掉有點可惜`;
      break;
    case "四連延展形":
      chosenReason = `「${chosenName}」是四張連在一起的彈性牌組，這裡先動它反而會讓你的好牌選擇變少`;
      break;
    case "帶對複合形":
      chosenReason = `「${chosenName}」和旁邊的牌同時能當順子也能配成對子，這裡先打掉另一張更無用的牌會比較划算`;
      break;
    case "複合牌群":
      chosenReason = `「${chosenName}」跟旁邊同花色的牌連成一片，有很多種湊成順子的可能，太早丟掉會浪費好機會`;
      break;
    case "弱邊張搭":
    case "弱邊張內牌":
      chosenReason = `「${chosenName}」雖然在比較角落的位置，但這裡手上還有更沒用的牌該先清掉，早拆反而慢了一拍`;
      break;
    case "孤張么九":
    case "孤張二八":
      chosenReason = `「${chosenName}」雖然旁邊沒朋友，但數字牌總有機會連成順子；比起其他更難湊的牌，這裡先留它會比較順`;
      break;
    case "孤張客風":
    case "孤張役牌":
    case "已見孤字":
    case "絕張死字":
      chosenReason = `「${chosenName}」雖然也是單張字牌，但相較另一張更難湊或更早出現的牌，留著另一張會比較好一點`;
      break;
    case "役牌對子":
      chosenReason = `「${chosenName}」是對子，只要別人打出就能直接碰、而且還能多算台數，這裡拆開太早了`;
      break;
    case "客風對子":
    case "雙碰對子":
    case "多餘對子":
      chosenReason = `「${chosenName}」原本已經是一對了，打掉一張之後會少掉摸成三張（或留著當眼）的機會`;
      break;
    default:
      chosenReason = `這裡打掉「${chosenName}」稍微可惜了一點`;
      break;
  }

  let impactPart = "";
  if (shantenDiff > 0) {
    impactPart = `，結果從「${plainDistanceShort(entry.best.shanten)}」倒退成「${plainDistanceShort(entry.chosen.shanten)}」，平白多繞了 ${shantenDiff} 步遠路！`;
  } else if (ukeireDiff > 0) {
    impactPart = `，讓接下來摸到能往前推進的好牌少了 ${ukeireDiff} 張（只剩 ${chosenU} 張）。`;
  } else {
    impactPart = `，雖然推進步數一樣，但留下的牌形彈性稍微差了一點。`;
  }
  const whatWentWrong = chosenReason + impactPart;

  // 2. ✅ Why the recommended discard is easier and better
  let bestLead = "";
  switch (bRole) {
    case "絕張死字":
      bestLead = `「${bestName}」在桌面上幾乎已經全出現了，就算留著也很難再摸到第二張，是最乾脆該放手的牌`;
      break;
    case "已見孤字":
      bestLead = `「${bestName}」是單張字牌，桌上已經出現 1 張，再湊成一對的機會變低了，不如趁早清掉`;
      break;
    case "孤張客風":
      bestLead = `「${bestName}」是沒辦法連成順子的單張字牌，也沒有額外台數，先打掉完全不會破壞你的好牌`;
      break;
    case "孤張役牌":
      bestLead = `「${bestName}」雖然湊到三張有台數，但手上只有孤單一張、不能連順子，這裡先清掉它能讓整副牌順得多`;
      break;
    case "孤張么九":
      bestLead = `「${bestName}」是最邊邊的數字牌（旁邊又沒有朋友），只有一邊能連成順子，效率比其他牌低很多`;
      break;
    case "孤張二八":
      bestLead = `孤單的「${bestName}」旁邊沒有其他牌幫忙，比起留在中間的數字牌（3～7）更難連成好順子`;
      break;
    case "弱邊張搭":
    case "弱邊張內牌":
      bestLead = `「${bestName}」所在的角落組合只等單一數字（最多 4 張），而且你手上已經有足夠的組數，先清角落牌最划算`;
      break;
    case "嵌張搭子":
      bestLead = `「${bestName}」所在的卡縫組合只能等中間那一張，優先度比兩頭都能等的順子低，清掉它整副牌更順`;
      break;
    case "多餘對子":
      bestLead = `你手上對子太多、彼此會卡位，先拆掉這對「${bestName}」能把空間騰出來給更好胡的順子組合`;
      break;
    case "帶對複合形":
      bestLead = `打掉多餘的一張「${bestName}」後，原本兩頭都能等的順子還是完整留著，反而更不會卡住手牌`;
      break;
    case "四連延展形":
      bestLead = `打掉四連牌旁邊的「${bestName}」後，裡面那組 3 張順子依然完好無缺，還能騰出位置換更好的聽牌`;
      break;
    default:
      bestLead = `改打「${bestName}」能幫你把最有潛力的牌都完整留下來`;
      break;
  }

  let bestOutcome = "";
  if (entry.best.shanten === 0) {
    bestOutcome = `。打完後就能直接聽牌，共有 ${bestU} 張牌摸到或吃到就能胡！`;
  } else if (shantenDiff > 0) {
    bestOutcome = `。改打它就能穩穩守住「${plainDistanceShort(entry.best.shanten)}」，接下來還有 ${bestU} 張好牌能幫你再往前推！`;
  } else if (lostList.length > 0) {
    bestOutcome = `。改打它後共有 ${bestU} 張好牌能幫你更靠近聽牌（多保留了 ${formatPlainTileList(lostList, 3)}）。`;
  } else {
    bestOutcome = `。改打它後共有 ${bestU} 張好牌能幫你更靠近聽牌，牌形也比較順手。`;
  }
  const whyBestIsBetter = bestLead + bestOutcome;

  // 3. 💡 One easy-to-remember plain tip
  let simpleTip = habit.advice;
  switch (bRole) {
    case "絕張死字":
      simpleTip = "桌上已經出現 2 張以上的單張字牌，留著很難湊成對，看到就先丟。";
      break;
    case "已見孤字":
      simpleTip = "單張字牌只要桌上已經出現過，就更難湊成對，可以優先丟。";
      break;
    case "孤張客風":
      simpleTip = "剛開始整理牌時，先找孤單的字牌（尤其沒台數的風牌）丟出去就對了。";
      break;
    case "孤張么九":
      simpleTip = "沒有鄰居的 1 和 9 很難湊順子，清完單張字牌後就輪到它們！";
      break;
    case "弱邊張搭":
      simpleTip = "牌夠組的時候，先拆 12 或 89 這種角落組合，而且先打 1 或 9 會更靈活。";
      break;
    case "帶對複合形":
      simpleTip = "已經有別組對子當眼時，多出來的重複牌（像 445 裡的 4）勇敢打掉一張最乾淨。";
      break;
    case "多餘對子":
      simpleTip = "手上對子超過 3 對常常會互相卡住，留下好等的順子通常比較快胡牌。";
      break;
    default:
      break;
  }
  if (cRole === "順子中牌" || cRole === "完整暗刻" || cRole === "字牌暗刻") {
    simpleTip = "已經湊好 3 張的完整組合別輕易拆開，除非真的快輸了需要打安全牌！";
  } else if (cRole === "唯一眼位") {
    simpleTip = "記住「一對眼不能丟」：手上如果只剩唯一兩張一樣的牌，先好好護著它。";
  } else if (cRole === "兩面好搭") {
    simpleTip = "兩頭都能連的組合最好等（像四五萬等三六萬），沒必要別先拆它。";
  }

  return {
    badgeText,
    whatWentWrong,
    whyBestIsBetter,
    simpleTip,
    habit
  };
}

// Generate encouraging, plain-language round summary from player's discard log
export function buildRoundPlainSummary(roundLog, endState = null) {
  const total = roundLog ? roundLog.length : 0;
  let endNote = "";
  if (endState) {
    if (endState.kind === "win" && endState.winnerSeat === 0) {
      endNote = "恭喜你！這一盤是由你胡牌拿下。";
    } else if (typeof endState.player0EndShanten === "number") {
      if (endState.player0EndShanten === 0) {
        const waitNames = (endState.player0EndWaits || []).slice(0, 4).map(t => TILE_NAMES[t]).join("、");
        endNote = `這盤結束時你其實已經聽牌了${waitNames ? `（正在等 ${waitNames}）` : ""}，就差臨門一腳！`;
      } else {
        endNote = `這盤結束時，你的手牌${plainDistanceText(endState.player0EndShanten)}。`;
      }
    }
  }

  if (total === 0) {
    return {
      gradeLabel: "剛開局",
      accuracy: null,
      total: 0,
      bestCount: 0,
      mistakeCount: 0,
      headline: "這盤還沒輪到你出牌就結束囉！",
      topHabitLabel: "",
      topHabitTip: "下一盤只要照著「先打單張字牌 → 再打邊邊 1、9 → 保留兩頭都能等的順子」慢慢打，很快就能上手。",
      endNote,
      highlightMove: null
    };
  }

  const bestCount = roundLog.filter(x => x.rating === "best").length;
  const goodCount = roundLog.filter(x => x.rating === "good").length;
  const mistakes = roundLog.filter(x => x.rating === "mistake" || x.rating === "suboptimal");
  const accuracy = Math.round((bestCount / total) * 100);

  let gradeLabel = "熱身練習局";
  if (mistakes.length === 0 && accuracy >= 80) gradeLabel = "發揮超穩";
  else if (accuracy >= 70) gradeLabel = "打得很順";
  else if (accuracy >= 45) gradeLabel = "穩步進步中";

  const headline = mistakes.length === 0
    ? `這盤你出了 ${total} 手牌，每一手都很穩健，其中 ${bestCount} 手是電腦最推薦的打法（一致率 ${accuracy}%）。`
    : `這盤你出了 ${total} 手牌，有 ${bestCount} 手是最順的打法（一致率 ${accuracy}%）${goodCount > 0 ? `，另外有 ${goodCount} 手也很接近` : ""}，挑出 ${mistakes.length} 手可以更順的重點幫你看。`;

  let topHabitLabel = "";
  let topHabitTip = "";
  let highlightMove = null;

  if (mistakes.length > 0) {
    const counts = new Map();
    const firstHabit = new Map();
    for (const m of mistakes) {
      const h = classifyMistakeHabit(m);
      counts.set(h.key, (counts.get(h.key) || 0) + 1);
      if (!firstHabit.has(h.key)) firstHabit.set(h.key, h);
    }
    let topKey = null;
    let maxCnt = -1;
    for (const [k, v] of counts.entries()) {
      if (v > maxCnt) { maxCnt = v; topKey = k; }
    }
    const chosenHabit = firstHabit.get(topKey);
    topHabitLabel = chosenHabit.label;
    topHabitTip = chosenHabit.advice;
  } else {
    topHabitLabel = "節奏很清楚";
    topHabitTip = "你這盤幾乎沒有拆錯好牌，也能先把單張字牌與角落牌整理乾淨；繼續保持這個順手節奏！";
    // Highlight sharpest move: reaching tenpai first, otherwise highest ukeire best move
    const bestMoves = roundLog.filter(x => x.rating === "best");
    const tenpaiMove = bestMoves.find(x => x.best?.shanten === 0);
    highlightMove = tenpaiMove || bestMoves.slice().sort((a, b) => (b.best?.totalUkeire || 0) - (a.best?.totalUkeire || 0))[0] || roundLog[0];
  }

  return {
    gradeLabel,
    accuracy,
    total,
    bestCount,
    mistakeCount: mistakes.length,
    headline,
    topHabitLabel,
    topHabitTip,
    endNote,
    highlightMove
  };
}

// Capture public tabletop snapshot + player's drawnTile right before discarding for post-hand review memory recall
export function captureReviewSnapshot(state) {
  if (!state || !state.players) return null;
  const wallLeft = Math.max(0, (state.wall ? state.wall.length : 0) - DEAD_WALL_COUNT);
  const p0 = state.players[0];
  return {
    roundWind: state.roundWind || 0,
    dealerSeat: state.dealerSeat || 0,
    dealerStreak: state.dealerStreak || 0,
    wallLeft,
    drawnTile: p0 && p0.drawnTile !== undefined ? p0.drawnTile : null,
    lastDiscard: state.lastDiscard
      ? { seat: state.lastDiscard.seat, tile: state.lastDiscard.tile }
      : null,
    seats: [0, 1, 2, 3].map(s => {
      const pl = state.players[s] || { name: SEAT_PROFILES[s]?.name || "", hand: [], melds: [], discards: [], flowers: [] };
      return {
        seat: s,
        name: pl.name,
        wind: seatWindOf(s, state.dealerSeat || 0),
        isDealer: s === (state.dealerSeat || 0),
        handCount: (pl.hand || []).length,
        melds: (pl.melds || []).map(m => ({ type: m.type, tiles: m.tiles.slice(), fromSeat: m.fromSeat })),
        discards: (pl.discards || []).slice(),
        flowers: (pl.flowers || []).slice()
      };
    })
  };
}
