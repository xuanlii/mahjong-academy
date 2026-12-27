import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

import { DEAD_WALL_COUNT } from "../src/engine/index.js";
import { STORAGE_KEY, loadPersistedState, savePersistedState } from "../src/services/storage.js";
import { createScheduler } from "../src/services/scheduler.js";
import { createStore } from "../src/state/store.js";
import { createGameController } from "../src/game/controller.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

function walkJsFiles(dir) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walkJsFiles(full));
    else if (entry.isFile() && entry.name.endsWith(".js")) out.push(full);
  }
  return out;
}

function getLayer(filePath) {
  const rel = path.relative(path.join(ROOT, "src"), filePath).replace(/\\/g, "/");
  if (!rel.includes("/")) return "main";
  return rel.split("/")[0];
}

function parseImports(code) {
  const specs = [];
  const re = /^\s*(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["'](\.[^"']+)["'];?/gm;
  let m;
  while ((m = re.exec(code)) !== null) specs.push(m[1]);
  return specs;
}

// 1. Pure Domain Boundary Check (src/engine/* must have zero browser/runtime globals)
const engineDir = path.join(ROOT, "src", "engine");
const engineFiles = walkJsFiles(engineDir);
assert.ok(engineFiles.length >= 8, `Expected >= 8 engine modules, found ${engineFiles.length}`);
const forbiddenEngineTokens = /\b(window|document|localStorage|sessionStorage|setTimeout|setInterval|AudioContext|webkitAudioContext)\b/;
for (const file of engineFiles) {
  const code = fs.readFileSync(file, "utf8");
  const strippedComments = code.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!forbiddenEngineTokens.test(strippedComments), `Forbidden browser API in pure engine module: ${path.relative(ROOT, file)}`);
}
console.log(`PASS: Pure domain boundary (${engineFiles.length} engine modules free of browser APIs)`);

// 2. Import Graph, Layer Direction & Zero Circular Dependencies
const ALLOWED_LAYER_DEPS = {
  engine: new Set(["engine"]),
  services: new Set(["engine", "services"]),
  state: new Set(["services", "engine", "state"]),
  game: new Set(["engine", "game"]),
  ui: new Set(["engine", "ui"]),
  main: new Set(["engine", "services", "state", "game", "ui", "main"])
};

const allSrcFiles = walkJsFiles(path.join(ROOT, "src"));
const graph = new Map();
for (const file of allSrcFiles) {
  const code = fs.readFileSync(file, "utf8");
  const layer = getLayer(file);
  const deps = [];
  for (const spec of parseImports(code)) {
    const resolved = path.resolve(path.dirname(file), spec);
    assert.ok(fs.existsSync(resolved), `Broken import "${spec}" in ${path.relative(ROOT, file)}`);
    const depLayer = getLayer(resolved);
    assert.ok(
      ALLOWED_LAYER_DEPS[layer].has(depLayer),
      `Layer violation: ${path.relative(ROOT, file)} (${layer}) must not import ${path.relative(ROOT, resolved)} (${depLayer})`
    );
    deps.push(resolved);
  }
  graph.set(file, deps);

  // Also ensure game controller never accesses DOM directly
  if (layer === "game") {
    const stripped = code.replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
    assert.ok(!/\b(document|window|localStorage)\b/.test(stripped), `Game layer must stay headless: ${path.relative(ROOT, file)}`);
  }
}

const visited = new Set();
const stack = new Set();
function checkCycles(node) {
  if (visited.has(node)) return;
  assert.ok(!stack.has(node), `Circular dependency detected at ${path.relative(ROOT, node)}`);
  stack.add(node);
  for (const dep of graph.get(node) || []) checkCycles(dep);
  stack.delete(node);
  visited.add(node);
}
for (const file of allSrcFiles) checkCycles(file);
console.log(`PASS: Layer dependency direction & acyclic graph (${allSrcFiles.length} modules verified)`);

// 3. HTML Hygiene Check
const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
assert.ok(html.includes(`<link rel="stylesheet" href="./styles/main.css" />`), "Missing external stylesheet link");
assert.ok(html.includes(`<script type="module" src="./src/main.js"></script>`), "Missing ES module entry script");
assert.ok(!/<style[\s>]/i.test(html), "index.html must not contain inline <style> tags");
assert.ok(!/<script(?![^>]*\bsrc=)[^>]*>/i.test(html), "index.html must not contain inline <script> blocks");
assert.ok(!/\bonclick\s*=/i.test(html), "index.html must not contain inline onclick attributes");
// Also ensure no ui JS emits inline onclick=
for (const file of walkJsFiles(path.join(ROOT, "src", "ui"))) {
  const code = fs.readFileSync(file, "utf8");
  assert.ok(!/\bonclick\s*=\s*["']/i.test(code), `UI module ${path.relative(ROOT, file)} must not emit inline onclick attributes`);
}
console.log("PASS: HTML & UI hygiene (no inline styles, inline scripts, or inline onclick handlers)");

// 4. Services Unit Tests (storage + scheduler)
const mem = new Map();
const mockStorage = {
  getItem: k => mem.get(k) ?? null,
  setItem: (k, v) => mem.set(k, String(v))
};
savePersistedState({ withFlowers: false, aiLevel: 9, hintLevel: 3, sound: false, speed: "fast", showIndex: true, confirmDiscard: false }, { handsPlayed: 4, totalDiscards: 10, bestDiscards: 7, drillCorrect: 2, drillTotal: 3, drillStreak: 1 }, mockStorage);
const loaded = loadPersistedState(mockStorage);
assert.equal(loaded.settings.aiLevel, 5, "loadPersistedState must clamp aiLevel to max 5");
assert.equal(loaded.settings.withFlowers, false);
assert.equal(loaded.stats.bestDiscards, 7);

mockStorage.setItem(STORAGE_KEY, "{bad-json");
const fallbackLoaded = loadPersistedState(mockStorage);
assert.equal(fallbackLoaded.settings.aiLevel, 3, "Corrupt JSON must fall back to default settings");

const sched = createScheduler();
let fired = [];
sched.schedule(() => fired.push("stale"), 5);
sched.nextSession();
sched.schedule(() => fired.push("fresh"), 5);
await new Promise(r => setTimeout(r, 30));
assert.deepEqual(fired, ["fresh"], "nextSession() must cancel stale scheduled callbacks");
console.log("PASS: Platform services (storage clamping/resilience & scheduler session cancellation OK)");

// 5. Headless Game Controller Test
const store = createStore();
const noopAudio = { playClack() {}, playChime() {} };
const fakeSched = {
  nextSession() {},
  getSessionId() { return 1; },
  schedule() { return 0; }, // manual stepping; do not auto-run async AI timer
  clearAll() {},
  aiDelay() { return 0; }
};
let renderCalls = 0;
let savedCalls = 0;
const controller = createGameController({
  store,
  audio: noopAudio,
  scheduler: fakeSched,
  callbacks: {
    onRenderAll: () => { renderCalls++; },
    onSaveStorage: () => { savedCalls++; }
  }
});

controller.startNewRound(true);
assert.ok(store.game, "startNewRound must initialize store.game");
assert.ok(store.ui.cachedAnalysis && store.ui.cachedAnalysis.mode === "17", "Dealer seat 0 should start with 17-tile analysis");
let tileSum = store.game.wall.length;
for (const p of store.game.players) {
  tileSum += p.hand.length + p.discards.length + p.flowers.length;
  for (const m of p.melds) tileSum += m.tiles.length;
}
assert.equal(tileSum, 144, "Headless startNewRound tile conservation must equal 144");
assert.ok(store.game.wall.length >= DEAD_WALL_COUNT, "Wall must preserve dead wall");

const firstDiscardTile = store.game.players[0].hand[0];
controller.playerDiscard(firstDiscardTile);
assert.equal(store.game.roundLog.length, 1, "playerDiscard must append to roundLog");
assert.ok(store.game.roundLog[0].tableSnapshot, "playerDiscard must capture tableSnapshot");
assert.equal("hand" in store.game.roundLog[0].tableSnapshot.seats[1], false, "Snapshot must not leak opponent hand");
assert.ok(savedCalls >= 1 && renderCalls >= 2, "Controller should invoke injected callbacks");

store.game.pendingResult = { nextDealer: 1, nextStreak: 0, nextRoundWind: 0 };
controller.goToNextRound();
assert.equal(store.match.handNumber, 2, "goToNextRound must increment handNumber");
assert.equal(store.match.dealerSeat, 1, "goToNextRound must rotate dealerSeat");
console.log("PASS: Headless game controller (startNewRound, conservation, playerDiscard snapshot, goToNextRound OK)");
