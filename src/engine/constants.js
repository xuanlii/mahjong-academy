export const DEAD_WALL_COUNT = 16;
export const BASE_POINTS = 300;
export const TAI_POINTS = 100;

export const WINDS = ["東", "南", "西", "北"];
export const NUM_ZH = ["", "一", "二", "三", "四", "五", "六", "七", "八", "九"];
export const TILE_NAMES = [
  "一萬","二萬","三萬","四萬","五萬","六萬","七萬","八萬","九萬",
  "一筒","二筒","三筒","四筒","五筒","六筒","七筒","八筒","九筒",
  "一條","二條","三條","四條","五條","六條","七條","八條","九條",
  "東","南","西","北","中","發","白",
  "春","夏","秋","冬","梅","蘭","竹","菊"
];
export const TILE_SHORT = [
  "1萬","2萬","3萬","4萬","5萬","6萬","7萬","8萬","9萬",
  "1筒","2筒","3筒","4筒","5筒","6筒","7筒","8筒","9筒",
  "1條","2條","3條","4條","5條","6條","7條","8條","9條",
  "東","南","西","北","中","發","白",
  "春","夏","秋","冬","梅","蘭","竹","菊"
];

export const SEAT_PROFILES = [
  { name: "你", style: "player", badge: "玩家" },
  { name: "阿明", style: "aggressive", badge: "進攻速聽" },
  { name: "靜雅", style: "menzen", badge: "沉穩門清" },
  { name: "老周", style: "flexible", badge: "靈活做牌" }
];

export const SUIT_LABEL_ZH = ["萬", "筒", "條"];

// =========================================================================
// 5-Level Fair AI Opponent System (Zero Cheating / Public Info Only)
// =========================================================================
export const AI_LEVELS = [
  {
    level: 1,
    name: "初學",
    label: "Lv.1 初學",
    short: "Lv.1",
    dot: "#7A9E7E",
    badge: "新手陪練",
    desc: "偶爾拆錯搭子、愛隨手吃碰、幾乎不防守，適合剛認識麻將時輕鬆練習。"
  },
  {
    level: 2,
    name: "入門",
    label: "Lv.2 入門",
    short: "Lv.2",
    dot: "#4F8A70",
    badge: "休閒對弈",
    desc: "懂得保留基本面子與對子，但不精算剩餘進張與防守，節奏輕鬆。"
  },
  {
    level: 3,
    name: "進階",
    label: "Lv.3 進階",
    short: "Lv.3",
    dot: "#B8934A",
    badge: "標準牌友",
    desc: "穩定依牌效與進張數出牌，三位對手各具進攻、門清與靈活風格（預設）。"
  },
  {
    level: 4,
    name: "精銳",
    label: "Lv.4 精銳",
    short: "Lv.4",
    dot: "#C46D3B",
    badge: "牌館好手",
    desc: "精算聽牌寬度與台數期望，吃碰前會評估進度，對手副露多時會避打危險生張。"
  },
  {
    level: 5,
    name: "雀聖",
    label: "Lv.5 雀聖",
    short: "Lv.5",
    dot: "#B73728",
    badge: "高階宗師",
    desc: "前瞻一向聽好形發展、善用現物／筋牌／壁與染手讀牌，局勢不利時會果斷防守閃槍。"
  }
];

export function clampAiLevel(lv) {
  const n = Number(lv);
  if (!Number.isFinite(n)) return 3;
  return Math.max(1, Math.min(5, Math.round(n)));
}

export function getAiLevelMeta(lv) {
  return AI_LEVELS[clampAiLevel(lv) - 1];
}
