import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const outPath = process.argv[2]
  ? path.resolve(process.cwd(), process.argv[2])
  : path.join(ROOT, "dist", "mahjong-academy.standalone.html");

const visited = new Set();
const visiting = new Set();
const orderedFiles = [];

function parseRelativeDeps(code, filePath) {
  const deps = [];
  const re = /^\s*(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?["'](\.[^"']+)["'];?/gm;
  let m;
  while ((m = re.exec(code)) !== null) {
    const resolved = path.resolve(path.dirname(filePath), m[1]);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Broken import "${m[1]}" in ${path.relative(ROOT, filePath)}`);
    }
    deps.push(resolved);
  }
  return deps;
}

function visit(filePath) {
  if (visited.has(filePath)) return;
  if (visiting.has(filePath)) {
    throw new Error(`Circular dependency detected involving ${path.relative(ROOT, filePath)}`);
  }
  visiting.add(filePath);
  const code = fs.readFileSync(filePath, "utf8");
  for (const dep of parseRelativeDeps(code, filePath)) {
    visit(dep);
  }
  visiting.delete(filePath);
  visited.add(filePath);
  orderedFiles.push({ filePath, code });
}

visit(path.join(ROOT, "src", "main.js"));

// Verify zero duplicate top-level declarations across bundled modules
const seenDecls = new Map();
const stripAndCollect = ({ filePath, code }) => {
  const rel = path.relative(ROOT, filePath);
  let body = code
    .replace(/^\s*import\s+[\s\S]*?\s+from\s+["'][^"']+["'];?\s*$/gm, "")
    .replace(/^\s*export\s+\*\s+from\s+["'][^"']+["'];?\s*$/gm, "")
    .replace(/^export\s+(?=(?:async\s+)?function\b|const\b|let\b|var\b|class\b)/gm, "");

  const declRe = /^(?:(?:async\s+)?function\s+([A-Za-z0-9_$]+)|(?:const|let|var|class)\s+([A-Za-z0-9_$]+))/gm;
  let m;
  while ((m = declRe.exec(body)) !== null) {
    const name = m[1] || m[2];
    if (seenDecls.has(name)) {
      throw new Error(`Duplicate top-level declaration "${name}" in ${rel} and ${seenDecls.get(name)}`);
    }
    seenDecls.set(name, rel);
  }
  return `// --- ${rel} ---\n${body.trim()}`;
};

const bundledJs = [
  "(() => {",
  '  "use strict";',
  ...orderedFiles.map(stripAndCollect),
  "})();"
].join("\n\n");

// Syntax check bundled output before writing
new vm.Script(bundledJs, { filename: "mahjong-academy.standalone.js" });

const htmlTemplate = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const css = fs.readFileSync(path.join(ROOT, "styles", "main.css"), "utf8");

const linkTag = `<link rel="stylesheet" href="./styles/main.css" />`;
const scriptTag = `<script type="module" src="./src/main.js"></script>`;
if (!htmlTemplate.includes(linkTag) || !htmlTemplate.includes(scriptTag)) {
  throw new Error("Expected modular link/script tags not found in index.html");
}

const standaloneHtml = htmlTemplate
  .replace(linkTag, () => `<style>\n${css.trimEnd()}\n  </style>`)
  .replace(scriptTag, () => `<script>\n${bundledJs}\n  </script>`);

fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, standaloneHtml, "utf8");
console.log(`Built standalone HTML: ${outPath} (${orderedFiles.length} modules, ${standaloneHtml.length} bytes, syntax OK)`);
