# 雀學堂 — 台灣十六張麻將學習遊戲

靜謐現代和風的 **台灣 16 張麻將** 純前端互動學習遊戲，採 **分層 ES Module 模組化架構**（零打包工具、零後端、零付費 API），直接在瀏覽器或 GitHub Pages 即可執行。

## 主要特色

- **靜謐現代和風介面**：暖米和紙底色搭配細微織紋的深墨翠絨布牌桌與胡桃木桌框；全部 42 張牌（萬、筒、條、風、三元、春夏秋冬／梅蘭竹菊花牌）皆以手工內嵌向量 SVG 繪製，支援桌面與直式手機響應式排版。
- **四段即時可調的「電腦小幫手」**：
  - `Lv.0 關閉`：專注實戰自我測驗，隱藏對局中所有提示，但保留局後覆盤。
  - `Lv.1 輕量`：顯示向聽數、聽牌張數，以及退向聽或大幅損失進張的失誤提醒。
  - `Lv.2 進階`（預設）：提供面子／搭子／對子／孤張結構、前三名推薦出牌點位、選中牌即時進張與防守安全度，以及吃／碰／槓決策建議。
  - `Lv.3 教學`：在手牌上方直接標示進張數與推薦角標（`★XX張`／`XX張`／`退`），附完整白話導師思維拆解與即時評級回饋。
- **五級公平電腦對手（Lv.1 初學 ～ Lv.5 雀聖）**：發牌全程維持完全隨機、絕不讀取他家暗牌或牌牆內容；強度差異純粹來自牌效、鳴牌、台數期望、一向聽好形前瞻與現物／筋牌／壁防守判斷。
- **白話覆盤與當時牌面還原**：每盤結束後以淺顯易懂的白話說明失誤原因與改進方向，並還原當時的四家牌河、副露、花牌、剩餘牌張與單張角標手牌，加深實戰記憶。
- **完整台灣十六張規則**：逆時針行牌、自動補花（144 張含花／136 張無花切換）、鐵八墩（16 張）流局、嚴格優先順序（胡 ＞ 碰／明槓 ＞ 吃）、暗槓／加槓／搶槓與完整台數明細計算。
- **何切特訓與牌理速查**：內建 10 題經典牌型與實戰隨機 17 張題庫，作答後揭曉前 5 名候選牌效排行與拆搭心法；側欄隨時查閱牌型基礎、牌效原則與台數總表。

## 專案架構（分層純前端 ES Modules）

```text
.
├── index.html                  # 語意化 HTML 外殼（無內嵌 style / script / onclick）
├── styles/
│   └── main.css                # 桌面、牌桌質感、牌面尺寸與響應式樣式
├── src/
│   ├── main.js                 # 啟動組合根（Dependency Injection 接線）
│   ├── engine/                 # 【純領域層】零 DOM / 瀏覽器依賴，100% 可單測
│   │   ├── constants.js        # 規則常數、牌名與五級 AI 設定資料
│   │   ├── tiles.js            # 牌種判斷、洗牌發牌、牌型文字格式化
│   │   ├── shanten.js          # 胡牌判定、記憶化 DP 向聽數、吃槓合法性
│   │   ├── scoring.js          # 台灣 16 張牌型拆解與台數計算引擎
│   │   ├── analyzer.js         # 16/17 張進張、防守評價、詳細原因與鳴牌分析
│   │   ├── review.js           # 白話覆盤解說、習慣分類與公開牌桌快照
│   │   ├── ai.js               # 五級公平電腦對手（零作弊、僅讀公開資訊）
│   │   ├── drills.js           # 10 題經典何切題庫與隨機題生成器
│   │   └── index.js            # 引擎統一匯出入口
│   ├── services/               # 【平台服務層】瀏覽器 API 轉接器
│   │   ├── storage.js          # localStorage 讀寫與容錯（沿用 mahjong_academy_v1）
│   │   ├── audio.js            # Web Audio API 陶瓷牌聲與提示音合成
│   │   └── scheduler.js        # 局次 Session 管理與定時器排程
│   ├── state/
│   │   └── store.js            # 集中式應用程式狀態管理
│   ├── game/
│   │   └── controller.js       # 無頭（Headless）台灣麻將對局狀態機
│   └── ui/                     # 【畫面與互動層】DOM 渲染與事件綁定
│       ├── tileSvg.js          # 42 張手工向量 SVG 牌面與副露渲染
│       ├── headerView.js       # 頂部模式／提示列與對手強度設定 UI
│       ├── tableView.js        # 牌桌、牌河、手牌、動作列與高亮回饋
│       ├── coachView.js        # 桌面側欄與手機底部小幫手分析面板
│       ├── resultModalView.js  # 結算台數明細、白話覆盤與當時牌面還原
│       ├── drillView.js        # 何切特訓模式介面
│       ├── referenceView.js    # 牌理速查抽屜內容
│       └── bindEvents.js       # 集中式 DOM／鍵盤事件綁定
├── scripts/
│   └── build-standalone.mjs    # 選用：一鍵打包成單一離線 HTML 檔案
├── tests/
│   ├── test_mahjong.mjs        # 核心引擎、AI 公平性與對局模擬測試
│   └── test_architecture.mjs   # 分層依賴方向、HTML 整潔度、服務層與無頭控制器測試
└── package.json                # 開發、測試與打包指令
```

## 本機開發與指令

需安裝 Node.js（建議 v20+）與 Python 3（啟動靜態伺服器，因為 ES Modules 需透過 HTTP 開啟）：

```bash
npm run dev               # 啟動本機伺服器 http://127.0.0.1:8080
npm test                  # 執行全部核心引擎 + 架構與控制器測試
npm run test:engine       # 僅執行麻將引擎、AI 與模擬測試
npm run test:arch         # 僅執行分層邊界、循環依賴、服務層與無頭狀態機測試
npm run build:standalone  # 產生單檔 HTML（dist/mahjong-academy.standalone.html）
```

> **提醒**：線上版透過 GitHub Pages 直接提供模組化 ES Modules（無需任何建置步驟）。`index.html` 仍使用 Tailwind CSS Play CDN（`https://www.gstatic.com/antigravity/web/dev/tailwindcss.min.js`）繪製版面樣式，開啟頁面時需具備網路連線。
