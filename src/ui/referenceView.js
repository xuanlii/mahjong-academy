import { BASE_POINTS, TAI_POINTS } from "../engine/constants.js";
import { renderTileHTML } from "./tileSvg.js";

export function renderReferenceDrawer(store) {
  const { activeRefTab } = store.ui;
  document.querySelectorAll(".ref-tab-btn").forEach(btn => {
    const act = btn.dataset.refTab === activeRefTab;
    btn.className = `ref-tab-btn px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
      act ? "border-[#204B3D] text-[var(--foreground,#1F2421)]" : "border-transparent text-[var(--muted-foreground,#5F665F)]"
    }`;
  });

  const body = document.getElementById("reference-body");
  if (activeRefTab === "basics") {
    body.innerHTML = `
      <div class="space-y-3">
        <h3 class="mj-font-serif font-bold text-base">胡牌公式：五組面子 ＋ 一對眼</h3>
        <p class="text-xs leading-relaxed text-[var(--muted-foreground,#5F665F)]">台灣麻將平時手牌加副露為 16 張，輪到摸牌或胡牌時共 17 張（3 × 5 + 2 = 17）。</p>
        <div class="space-y-2.5">
          <div class="p-3 rounded-xl bg-[var(--content,#ECE5D7)] space-y-1.5">
            <div class="text-xs font-bold">順子（連續三張同花色，可吃上家）</div>
            <div class="flex gap-1">${[2,3,4].map(t => renderTileHTML(t, { size: "sm", flat: true })).join("")}</div>
          </div>
          <div class="p-3 rounded-xl bg-[var(--content,#ECE5D7)] space-y-1.5">
            <div class="text-xs font-bold">刻子（三張完全相同，可碰任何一家）</div>
            <div class="flex gap-1">${[31,31,31].map(t => renderTileHTML(t, { size: "sm", flat: true })).join("")}</div>
          </div>
          <div class="p-3 rounded-xl bg-[var(--content,#ECE5D7)] space-y-1.5">
            <div class="text-xs font-bold">對子／眼（兩張完全相同）</div>
            <div class="flex gap-1">${[13,13].map(t => renderTileHTML(t, { size: "sm", flat: true })).join("")}</div>
          </div>
        </div>
        <div class="p-3 rounded-xl border border-[var(--border,#DDD3C2)] text-xs leading-relaxed space-y-1">
          <div class="font-bold">台灣麻將關鍵規則</div>
          <ul class="list-disc pl-4 space-y-1 text-[var(--muted-foreground,#5F665F)]">
            <li>行牌為<strong>逆時針</strong>：你 → 下家（阿明）→ 對家（靜雅）→ 上家（老周）。</li>
            <li><strong>吃牌</strong>僅能吃「上家（左側）」剛打出的牌；碰、槓、胡則三家皆可。</li>
            <li>優先順序：<strong>胡 ＞ 碰／槓 ＞ 吃</strong>。</li>
            <li>花牌摸到即自動亮出補牌（補花）；留最後 16 張（鐵八墩）流局。</li>
          </ul>
        </div>
      </div>
    `;
  } else if (activeRefTab === "efficiency") {
    body.innerHTML = `
      <div class="space-y-3.5 text-xs leading-relaxed">
        <h3 class="mj-font-serif font-bold text-base">看懂 17 張手牌 4 步驟</h3>
        <ol class="list-decimal pl-4 space-y-1.5 text-[var(--muted-foreground,#5F665F)]">
          <li><strong class="text-[var(--foreground,#1F2421)]">先抽完整面子：</strong>把已湊好的順子（如 234）與刻子（如 紅中刻）暫時擺一邊，別誤拆。</li>
          <li><strong class="text-[var(--foreground,#1F2421)]">找出雀頭眼位：</strong>確認手牌是否至少有 1 組對子；3 組以上則留意互相搶眼位。</li>
          <li><strong class="text-[var(--foreground,#1F2421)]">數搭子是否足夠：</strong>台灣 16 張目標為「五組面子＋一對眼」，搭子超過需求時優先拆弱搭。</li>
          <li><strong class="text-[var(--foreground,#1F2421)]">孤張清理順序：</strong>已見死字 ＞ 無台客風 ＞ 么九（1、9）＞ 二八（2、8）＞ 中張（3–7）。</li>
        </ol>

        <h3 class="mj-font-serif font-bold text-base pt-2 border-t border-[var(--border,#DDD3C2)]">常見搭子與複合形圖解</h3>
        <div class="space-y-2">
          <div class="p-2.5 rounded-xl bg-[var(--content,#ECE5D7)] space-y-1">
            <div class="font-bold">兩面好搭（進張 8 張，最優先保留）</div>
            <div class="flex items-center gap-2">
              <div class="flex gap-0.5">${[3,4].map(t => renderTileHTML(t, { size: "xs", flat: true })).join("")}</div>
              <span class="text-[var(--muted-foreground,#5F665F)]">進 三萬、六萬（共 8 張）</span>
            </div>
          </div>
          <div class="p-2.5 rounded-xl bg-[var(--content,#ECE5D7)] space-y-1">
            <div class="font-bold">嵌張搭（進張 4 張，五搭過載時可考慮拆）</div>
            <div class="flex items-center gap-2">
              <div class="flex gap-0.5">${[11,13].map(t => renderTileHTML(t, { size: "xs", flat: true })).join("")}</div>
              <span class="text-[var(--muted-foreground,#5F665F)]">只進 四筒（共 4 張）</span>
            </div>
          </div>
          <div class="p-2.5 rounded-xl bg-[var(--content,#ECE5D7)] space-y-1">
            <div class="font-bold">邊張搭（進張 4 張，最弱搭子）</div>
            <div class="flex items-center gap-2">
              <div class="flex gap-0.5">${[0,1].map(t => renderTileHTML(t, { size: "xs", flat: true })).join("")}</div>
              <span class="text-[var(--muted-foreground,#5F665F)]">只進 三萬（拆牌時先切一萬留二萬）</span>
            </div>
          </div>
          <div class="p-2.5 rounded-xl bg-[var(--content,#ECE5D7)] space-y-1">
            <div class="font-bold">帶對兩面（如 四四五）</div>
            <div class="flex items-center gap-2">
              <div class="flex gap-0.5">${[3,3,4].map(t => renderTileHTML(t, { size: "xs", flat: true })).join("")}</div>
              <span class="text-[var(--muted-foreground,#5F665F)]">已有眼位時可切重複張四萬，留四五萬兩面</span>
            </div>
          </div>
          <div class="p-2.5 rounded-xl bg-[var(--content,#ECE5D7)] space-y-1">
            <div class="font-bold">四連延展形（如 三四五六）</div>
            <div class="flex items-center gap-2">
              <div class="flex gap-0.5">${[2,3,4,5].map(t => renderTileHTML(t, { size: "xs", flat: true })).join("")}</div>
              <span class="text-[var(--muted-foreground,#5F665F)]">可配順子又可當眼位，切任一端都不會破順</span>
            </div>
          </div>
          <div class="p-2.5 rounded-xl bg-[var(--content,#ECE5D7)] space-y-1">
            <div class="font-bold">中膨形（如 四五五六）</div>
            <div class="flex items-center gap-2">
              <div class="flex gap-0.5">${[12,13,13,14].map(t => renderTileHTML(t, { size: "xs", flat: true })).join("")}</div>
              <span class="text-[var(--muted-foreground,#5F665F)]">切中間重複的五筒即保留四五六筒完整順子</span>
            </div>
          </div>
        </div>

        <div class="p-3 rounded-xl border border-[var(--border,#DDD3C2)] space-y-1.5">
          <div class="font-bold">吃碰槓與防守讀牌心法</div>
          <p class="text-[var(--muted-foreground,#5F665F)]">前期儘量維持<strong>門清</strong>（有機會門清一摸三 +3 台），除非是碰<strong>役牌（中發白／圈門風）</strong>或能立刻進入聽牌。後盤牌牆低於 24 張或對手副露兩組以上時，善用滑過手牌高亮功能觀察牌河，優先選擇<strong>現物安全牌</strong>與已見兩張的字牌。</p>
        </div>
      </div>
    `;
  } else {
    const rows = [
      ["莊家／連莊", "1 / 2N 台", "坐莊 +1，連莊額外 +2N"],
      ["門清", "1 台", "無吃、碰、明槓（暗槓可）"],
      ["自摸", "1 台", "親手摸進胡牌張"],
      ["門清一摸三", "3 台", "門清＋自摸＋不求人合併計算"],
      ["三元牌／圈門風刻", "1 台／組", "中發白或符合圈風／門風之刻"],
      ["正花／花槓", "1 / 2 台", "對應座位花牌 +1；四季／四君子全齊 +2"],
      ["獨聽（邊嵌單吊）", "1 台", "只聽單一牌種胡牌"],
      ["平胡", "2 台", "無字無花、全順子、兩面聽非自摸"],
      ["全求人", "2 台", "五組全副露，單吊胡他家牌"],
      ["三／四／五暗刻", "2 / 5 / 8 台", "暗刻或暗槓數量"],
      ["碰碰胡", "4 台", "五組全為刻子或槓"],
      ["混一色／清一色", "4 / 8 台", "單花色搭字牌 / 純單一花色"],
      ["小三元／大三元", "4 / 8 台", "兩刻一對眼 / 三刻全齊"],
      ["小四喜／大四喜", "8 / 16 台", "三風刻一風眼 / 四風刻全齊"],
      ["字一色", "8 台", "全由風牌與三元牌組成"]
    ];
    body.innerHTML = `
      <div class="space-y-3">
        <p class="text-xs text-[var(--muted-foreground,#5F665F)]">本遊戲預設採標準 <strong>底 ${BASE_POINTS}／台 ${TAI_POINTS}</strong> 計分。</p>
        <div class="border border-[var(--border,#DDD3C2)] rounded-xl overflow-hidden divide-y divide-[var(--border,#DDD3C2)]">
          ${rows.map(([n, t, d]) => `
            <div class="px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
              <div>
                <div class="font-bold">${n}</div>
                <div class="text-[var(--muted-foreground,#5F665F)]">${d}</div>
              </div>
              <strong class="font-mono text-[#B73728] shrink-0">${t}</strong>
            </div>
          `).join("")}
        </div>
      </div>
    `;
  }
}
