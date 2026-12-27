import { WINDS, NUM_ZH, TILE_NAMES } from "../engine/constants.js";
import { tileSuit, tileRank } from "../engine/tiles.js";

let defaultShowIndex = false;
export function setDefaultShowIndex(flag) {
  defaultShowIndex = !!flag;
}

const DOT_LAYOUTS = {
  1: [[20, 26, 11.5, "#B73728", true]],
  2: [[20, 14, 6.2, "#1A6848"], [20, 38, 6.2, "#234B7A"]],
  3: [[11, 13, 5.2, "#1A6848"], [20, 26, 5.2, "#B73728"], [29, 39, 5.2, "#234B7A"]],
  4: [[12, 14, 5.3, "#234B7A"], [28, 14, 5.3, "#1A6848"], [12, 38, 5.3, "#1A6848"], [28, 38, 5.3, "#234B7A"]],
  5: [[11, 13, 5.0, "#234B7A"], [29, 13, 5.0, "#1A6848"], [20, 26, 5.0, "#B73728"], [11, 39, 5.0, "#1A6848"], [29, 39, 5.0, "#234B7A"]],
  6: [[12, 13, 4.9, "#1A6848"], [28, 13, 4.9, "#1A6848"], [12, 27, 4.9, "#B73728"], [28, 27, 4.9, "#B73728"], [12, 39, 4.9, "#B73728"], [28, 39, 4.9, "#B73728"]],
  7: [[10, 10, 4.3, "#1A6848"], [20, 14, 4.3, "#1A6848"], [30, 18, 4.3, "#1A6848"], [12, 29, 4.6, "#B73728"], [28, 29, 4.6, "#B73728"], [12, 41, 4.6, "#B73728"], [28, 41, 4.6, "#B73728"]],
  8: [[12, 10, 4.3, "#234B7A"], [28, 10, 4.3, "#234B7A"], [12, 20.5, 4.3, "#234B7A"], [28, 20.5, 4.3, "#234B7A"], [12, 31.5, 4.3, "#234B7A"], [28, 31.5, 4.3, "#234B7A"], [12, 42, 4.3, "#234B7A"], [28, 42, 4.3, "#234B7A"]],
  9: [[10, 12, 4.3, "#1A6848"], [20, 12, 4.3, "#1A6848"], [30, 12, 4.3, "#1A6848"], [10, 26, 4.3, "#B73728"], [20, 26, 4.3, "#B73728"], [30, 26, 4.3, "#B73728"], [10, 40, 4.3, "#234B7A"], [20, 40, 4.3, "#234B7A"], [30, 40, 4.3, "#234B7A"]]
};

function bambooStalk(x, y, h, color) {
  const mid = y + h / 2;
  return `<rect x="${x - 2.3}" y="${y}" width="4.6" height="${h}" rx="2.1" fill="${color}" />` +
         `<rect x="${x - 3.1}" y="${mid - 1.1}" width="6.2" height="2.2" rx="1" fill="#FBF7EE" />` +
         `<rect x="${x - 2.6}" y="${mid - 0.55}" width="5.2" height="1.1" rx="0.5" fill="${color}" />` +
         `<line x1="${x}" y1="${y + 2}" x2="${x}" y2="${mid - 2}" stroke="rgba(255,255,255,0.45)" stroke-width="0.9" stroke-linecap="round"/>`;
}

const svgTileCache = new Map();
export function getTileSVG(t) {
  if (svgTileCache.has(t)) return svgTileCache.get(t);
  let inner = "";
  if (t < 9) {
    // 萬子
    const n = t + 1;
    inner = `
      <text x="20" y="21.5" text-anchor="middle" font-family="Noto Serif TC, Songti TC, PMingLiU, serif" font-weight="800" font-size="20" fill="#1F2421">${NUM_ZH[n]}</text>
      <text x="20" y="43.5" text-anchor="middle" font-family="Noto Serif TC, Songti TC, PMingLiU, serif" font-weight="900" font-size="18.5" fill="#B73728">萬</text>
      <line x1="11" y1="26" x2="29" y2="26" stroke="rgba(183,55,40,0.22)" stroke-width="0.9"/>
    `;
  } else if (t < 18) {
    // 筒子
    const n = t - 9 + 1;
    const dots = DOT_LAYOUTS[n];
    for (const [cx, cy, r, col, isBig] of dots) {
      if (isBig) {
        inner += `
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#1A6848" stroke-width="2.2"/>
          <circle cx="${cx}" cy="${cy}" r="${r - 3.2}" fill="#234B7A"/>
          <circle cx="${cx}" cy="${cy}" r="${r - 6.2}" fill="#B73728"/>
          <circle cx="${cx}" cy="${cy}" r="2.2" fill="#FBF7EE"/>
          <path d="M20 14.5v3.5M20 34v3.5M8.5 26H12M28 26h3.5" stroke="#C29D53" stroke-width="1.3" stroke-linecap="round"/>
        `;
      } else {
        inner += `
          <circle cx="${cx}" cy="${cy}" r="${r}" fill="${col}"/>
          <circle cx="${cx}" cy="${cy}" r="${Math.max(1.2, r * 0.56)}" fill="none" stroke="#FBF7EE" stroke-width="1.05"/>
          <circle cx="${cx}" cy="${cy}" r="${Math.max(0.8, r * 0.22)}" fill="#FBF7EE"/>
        `;
      }
    }
  } else if (t < 27) {
    // 條子
    const n = t - 18 + 1;
    if (n === 1) {
      // Stylized modern Japanese-Taiwanese bird (么雞 / 孔雀)
      inner = `
        <circle cx="20" cy="27" r="14.5" fill="none" stroke="rgba(26,104,72,0.18)" stroke-width="1.1"/>
        <path d="M19 10c-2.5 0-4.2 1.8-4 4.2.1 1.4.8 2.4 1.8 3.2-3.2 1.6-5.3 5-5.3 9.2 0 5.4 3.6 9.6 8.6 9.6 4.7 0 8.5-3.9 8.5-9.2 0-3.8-1.6-7.2-4.6-9.1.7-.9 1.1-2 1-3.3-.2-2.6-2.4-4.6-6-4.6z" fill="#1A6848"/>
        <path d="M19.5 19.5c-2.7 1.8-4.5 5-4.3 8.5.1 2.8 1.8 5.2 4.3 6.2 2.4-1 4.1-3.4 4.2-6.2.1-3.5-1.6-6.7-4.2-8.5z" fill="#234B7A"/>
        <path d="M19.5 23l-2.6 5.5 2.6 2.8 2.6-2.8z" fill="#B73728"/>
        <path d="M14.5 13.5l-4.2 1 4 2.1z" fill="#B73728"/>
        <circle cx="17.2" cy="13.8" r="1.25" fill="#FBF7EE"/>
        <circle cx="17.2" cy="13.8" r="0.6" fill="#1F2421"/>
        <path d="M13 38.5l-2 4.2M19.5 39.2v4.3M26 38.5l2 4.2" stroke="#1A6848" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M16 40.5h7" stroke="#B73728" stroke-width="1.6" stroke-linecap="round"/>
      `;
    } else if (n === 2) {
      inner = bambooStalk(20, 7, 17, "#1A6848") + bambooStalk(20, 28, 17, "#1A6848");
    } else if (n === 3) {
      inner = bambooStalk(20, 7, 17, "#1A6848") + bambooStalk(12, 28, 17, "#1A6848") + bambooStalk(28, 28, 17, "#1A6848");
    } else if (n === 4) {
      inner = bambooStalk(12, 7, 17, "#1A6848") + bambooStalk(28, 7, 17, "#234B7A") + bambooStalk(12, 28, 17, "#234B7A") + bambooStalk(28, 28, 17, "#1A6848");
    } else if (n === 5) {
      inner = bambooStalk(10, 7, 17, "#1A6848") + bambooStalk(30, 7, 17, "#234B7A") + bambooStalk(20, 17.5, 17, "#B73728") + bambooStalk(10, 28, 17, "#234B7A") + bambooStalk(30, 28, 17, "#1A6848");
    } else if (n === 6) {
      inner = bambooStalk(10, 7, 17, "#1A6848") + bambooStalk(20, 7, 17, "#1A6848") + bambooStalk(30, 7, 17, "#1A6848") +
              bambooStalk(10, 28, 17, "#1A6848") + bambooStalk(20, 28, 17, "#1A6848") + bambooStalk(30, 28, 17, "#1A6848");
    } else if (n === 7) {
      inner = bambooStalk(20, 4.5, 13.5, "#B73728") +
              bambooStalk(10, 20.5, 13, "#1A6848") + bambooStalk(20, 20.5, 13, "#234B7A") + bambooStalk(30, 20.5, 13, "#1A6848") +
              bambooStalk(10, 35.5, 13, "#1A6848") + bambooStalk(20, 35.5, 13, "#234B7A") + bambooStalk(30, 35.5, 13, "#1A6848");
    } else if (n === 8) {
      inner = bambooStalk(9, 6, 16, "#1A6848") + bambooStalk(31, 6, 16, "#1A6848") +
              `<path d="M14 21l6-12 6 12" fill="none" stroke="#1A6848" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>` +
              bambooStalk(9, 30, 16, "#234B7A") + bambooStalk(31, 30, 16, "#234B7A") +
              `<path d="M14 31l6 12 6-12" fill="none" stroke="#234B7A" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>`;
    } else if (n === 9) {
      inner = bambooStalk(10, 5, 13, "#B73728") + bambooStalk(20, 5, 13, "#234B7A") + bambooStalk(30, 5, 13, "#1A6848") +
              bambooStalk(10, 20, 13, "#B73728") + bambooStalk(20, 20, 13, "#234B7A") + bambooStalk(30, 20, 13, "#1A6848") +
              bambooStalk(10, 35, 13, "#B73728") + bambooStalk(20, 35, 13, "#234B7A") + bambooStalk(30, 35, 13, "#1A6848");
    }
  } else if (t < 31) {
    // 風牌
    const ch = WINDS[t - 27];
    inner = `
      <text x="20" y="34.5" text-anchor="middle" font-family="Noto Serif TC, Songti TC, PMingLiU, serif" font-weight="900" font-size="27" fill="#1F2421">${ch}</text>
    `;
  } else if (t === 31) {
    inner = `
      <text x="20" y="35" text-anchor="middle" font-family="Noto Serif TC, Songti TC, PMingLiU, serif" font-weight="900" font-size="28" fill="#B73728">中</text>
    `;
  } else if (t === 32) {
    inner = `
      <text x="20" y="34.5" text-anchor="middle" font-family="Noto Serif TC, Songti TC, PMingLiU, serif" font-weight="900" font-size="26.5" fill="#1A6848">發</text>
    `;
  } else if (t === 33) {
    // 白板 (elegant cobalt filigree double frame)
    inner = `
      <rect x="7" y="8" width="26" height="36" rx="3" fill="none" stroke="#234B7A" stroke-width="2.1"/>
      <rect x="10.5" y="11.5" width="19" height="29" rx="1.8" fill="none" stroke="rgba(35,75,122,0.55)" stroke-width="1" stroke-dasharray="2.5 1.8"/>
    `;
  } else {
    // 花牌
    const isSeason = t <= 37;
    const num = isSeason ? t - 33 : t - 37;
    const col = isSeason ? "#B73728" : "#1A6848";
    const subCol = isSeason ? "#D97F54" : "#2E7D63";
    inner = `
      <text x="31" y="13" text-anchor="middle" font-family="serif" font-weight="800" font-size="11.5" fill="${col}">${num}</text>
      <circle cx="19" cy="29" r="10.5" fill="${subCol}" fill-opacity="0.16" stroke="${col}" stroke-width="1.2"/>
      <text x="19" y="34.5" text-anchor="middle" font-family="Noto Serif TC, Songti TC, PMingLiU, serif" font-weight="800" font-size="16" fill="${col}">${TILE_NAMES[t]}</text>
    `;
  }

  const svg = `<svg viewBox="0 0 40 52" class="w-full h-full pointer-events-none" aria-hidden="true">${inner}</svg>`;
  svgTileCache.set(t, svg);
  return svg;
}

export function renderTileHTML(tile, opts = {}) {
  const {
    size = "hand", // hand | lg | md | sm | xs | side
    selected = false,
    disabled = false,
    flat = false,
    latest = false,
    highlight = false,
    recRing = false,
    bestDot = false,
    badge = "",
    badgeTone = "gold",
    isDrawn = false,
    drawnCol = null,
      showIndex = null,
    extraClass = "",
    dataAttr = "",
    title = TILE_NAMES[tile] || ""
  } = opts;

  const classes = ["mj-tile", `mj-tile-${size}`];
  if (flat) classes.push("mj-tile-flat");
  if (selected) classes.push("mj-tile-selected");
  if (disabled) classes.push("mj-tile-disabled");
  if (latest) classes.push("mj-tile-latest");
  if (highlight) classes.push("mj-tile-match-highlight");
  if (recRing) classes.push("mj-tile-rec-ring");
  if (isDrawn) classes.push("mj-drawn-gap", "mj-tile-drawn-mobile");
  if (extraClass) classes.push(extraClass);

  const colStyle = (isDrawn && drawnCol) ? `style="--mj-drawn-col:${drawnCol};"` : "";

  const showIdx = (showIndex ?? defaultShowIndex) && tile < 27 && (size === "hand" || size === "lg" || size === "md");
  const idxColor = tileSuit(tile) === 0 ? "#B73728" : (tileSuit(tile) === 1 ? "#234B7A" : "#1A6848");
  const idxHTML = showIdx ? `<span class="mj-corner-idx" style="color:${idxColor}">${tileRank(tile)}</span>` : "";

  let badgeHTML = "";
  if (badge) {
    const bg = badgeTone === "gold" ? "bg-[#C29D53] text-[#1F2421]" :
               badgeTone === "green" ? "bg-[#1A6848] text-[#FAF6EE]" :
               "bg-black/75 text-[#FBF7EE]";
    badgeHTML = `<span class="absolute -top-[18px] left-1/2 -translate-x-1/2 z-10 px-1.5 py-[1px] rounded text-xs leading-tight font-bold whitespace-nowrap shadow-sm pointer-events-none ${bg}" style="font-size:10px;">${badge}</span>`;
  } else if (bestDot) {
    badgeHTML = `<span class="absolute -top-2.5 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-[#E5BF68] ring-1 ring-black/40 pointer-events-none"></span>`;
  }

  const innerRotate = size === "side"
    ? `style="transform:rotate(90deg); width:16px; height:22px;"`
    : `class="w-full h-full ${size === "xxs" ? "p-[0.5px]" : "p-[1.5px]"}"`;
  const tag = (size === "hand" || size === "lg") && !flat ? "button" : "div";
  const typeAttr = tag === "button" ? `type="button"` : "";

  return `<${tag} ${typeAttr} class="${classes.join(" ")}" ${colStyle} ${dataAttr} title="${title}" aria-label="${title}">${badgeHTML}${idxHTML}<div ${innerRotate}>${getTileSVG(tile)}</div></${tag}>`;
}

export function renderMeldHTML(meld, size = "xs", hoveredTile = null) {
  const tiles = meld.tiles;
  const isAnkan = meld.type === "ankan";
  const backCls = size === "xxs" ? "mj-tile-back-xxs" : "mj-tile-back-flat";
  return `<div class="inline-flex items-center gap-[1px] p-[2px] rounded bg-black/20 border border-white/10">` +
    tiles.map((t, i) => {
      if (isAnkan && (i === 0 || i === 3)) {
        return `<div class="${backCls}"></div>`;
      }
      return renderTileHTML(t, { size, flat: true, highlight: hoveredTile === t });
    }).join("") +
    `</div>`;
}
