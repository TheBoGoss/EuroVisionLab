const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");

const seedPath = path.join(rootDir, "data", "performance.seed.json");
const scorePath = path.join(rootDir, "data", "performance.score.json");
const compositePath = path.join(rootDir, "data", "composite.score.json");
const surprisePath = path.join(rootDir, "data", "surprise.score.json");

function readJson(filePath, fallback = []) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function normalizeCountry(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function makeMap(rows) {
  const map = new Map();

  for (const row of rows || []) {
    const key = normalizeCountry(row.country);
    if (key) map.set(key, row);
  }

  return map;
}

const seedRows = readJson(seedPath);
const scoreRows = readJson(scorePath);
const compositeRows = readJson(compositePath);
const surpriseRows = readJson(surprisePath);

const scoreMap = makeMap(scoreRows);
const compositeMap = makeMap(compositeRows);
const surpriseMap = makeMap(surpriseRows);

const rows = seedRows
  .filter((row) => row.country)
  .map((row) => {
    const key = normalizeCountry(row.country);
    const score = scoreMap.get(key);
    const composite = compositeMap.get(key);
    const surprise = surpriseMap.get(key);

    const isDone =
      row.dataStatus !== "da_valutare" &&
      score?.confidenceBand !== "debole" &&
      Number(score?.performanceScore) >= 60;

    return {
      country: row.country,
      status: row.dataStatus,
      done: isDone,
      performance: score?.performanceScore ?? "-",
      band: score?.confidenceBand ?? "-",
      modelRank: composite?.modelRank ?? "-",
      composite: composite?.compositeScore ?? "-",
      surpriseRank: surprise?.surpriseRank ?? "-",
      surprise: surprise?.surpriseScore ?? "-",
      note: row.note ?? "",
    };
  });

const doneRows = rows.filter((row) => row.done);
const pendingRows = rows.filter((row) => !row.done);

const priorityPending = [...pendingRows].sort((a, b) => {
  const rankA = Number(a.modelRank) || 999;
  const rankB = Number(b.modelRank) || 999;

  const surpriseA = Number(a.surpriseRank) || 999;
  const surpriseB = Number(b.surpriseRank) || 999;

  return rankA - rankB || surpriseA - surpriseB;
});

console.log("");
console.log("==================================================");
console.log("REPORT PERFORMANCE SCORE");
console.log("==================================================");
console.log(`Totale paesi: ${rows.length}`);
console.log(`Compilati/usabili: ${doneRows.length}`);
console.log(`Da valutare o ancora deboli: ${pendingRows.length}`);

console.log("");
console.log("✅ PAESI GIÀ COMPILATI / USABILI");
console.table(
  doneRows.map((row) => ({
    country: row.country,
    status: row.status,
    performance: row.performance,
    band: row.band,
    modelRank: row.modelRank,
    composite: row.composite,
  }))
);

console.log("");
console.log("🟡 PROSSIMI PAESI DA VALUTARE");
console.table(
  priorityPending.slice(0, 20).map((row) => ({
    country: row.country,
    status: row.status,
    performance: row.performance,
    band: row.band,
    modelRank: row.modelRank,
    composite: row.composite,
    surpriseRank: row.surpriseRank,
    surprise: row.surprise,
  }))
);

console.log("");
console.log("Comando esempio per aggiornare un paese:");
console.log('node scripts/set-performance-score.js "Italia" 78 70 74 72 22 stimato "Nota tua qui"');

console.log("");
console.log("Schema valori:");
console.log("vocal staging song jury risk status nota");
console.log("- vocal: qualità vocale 0-100");
console.log("- staging: resa scenica 0-100");
console.log("- song: qualità brano 0-100");
console.log("- jury: appeal per giuria 0-100");
console.log("- risk: rischio live 0-100, più alto = peggio");
console.log('- status: "stimato" oppure "verificato"');
