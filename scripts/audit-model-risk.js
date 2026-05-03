const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");

function readJson(fileName, fallback = []) {
  const filePath = path.join(rootDir, "data", fileName);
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

function mapByCountry(rows) {
  const map = new Map();
  for (const row of rows || []) {
    const key = normalizeCountry(row.country);
    if (key) map.set(key, row);
  }
  return map;
}

function round(value, digits = 2) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const factor = 10 ** digits;
  return Math.round(n * factor) / factor;
}

const probabilities = readJson("model.probabilities.json");
const composite = readJson("composite.score.json");
const surprise = readJson("surprise.score.json");
const valueBets = readJson("value.bets.json");

const compositeMap = mapByCountry(composite);
const surpriseMap = mapByCountry(surprise);

const rows = probabilities.map((row) => {
  const key = normalizeCountry(row.country);
  const comp = compositeMap.get(key);
  const surp = surpriseMap.get(key);

  const warnings = [];

  if (row.top10ProbabilityPercent >= 90 && row.modelRank > 5) {
    warnings.push("top10 molto alta fuori top5");
  }

  if (row.top3ProbabilityPercent >= 30 && row.modelRank > 3) {
    warnings.push("top3 alta fuori top3 modello");
  }

  if (row.dataConfidenceScore < 85) {
    warnings.push("confidence non piena");
  }

  if ((surp?.surpriseScore ?? 0) >= 35 && row.modelRank <= 5) {
    warnings.push("sorpresa alta su paese già favorito");
  }

  return {
    country: row.country,
    rank: row.modelRank,
    adjusted: round(row.adjustedCompositeScore),
    raw: round(row.rawCompositeScore),
    confidence: row.dataConfidenceScore,
    top3: row.top3ProbabilityPercent,
    top5: row.top5ProbabilityPercent,
    top10: row.top10ProbabilityPercent,
    surprise: round(surp?.surpriseScore),
    surpriseBand: surp?.surpriseBand ?? "-",
    profile: comp?.profile ?? row.profile ?? "-",
    warnings: warnings.length ? warnings.join(" | ") : "ok",
  };
});

const riskyValueBets = (valueBets.flatMarkets || valueBets || [])
  .filter((row) => {
    const edge = Number(row.edgePercent);
    const confidence = Number(row.dataConfidenceScore);
    return (
      row.valueLabel === "value alta" ||
      edge >= 10 ||
      confidence < 85
    );
  })
  .map((row) => ({
    country: row.country,
    market: row.market,
    odds: row.odds,
    implied: `${row.impliedProbabilityPercent}%`,
    model: `${row.modelProbabilityPercent}%`,
    edge: `${row.edgePercent}%`,
    confidence: row.dataConfidenceScore,
    label: row.valueLabel,
    risk: row.riskFlag,
  }));

console.log("");
console.log("==================================================");
console.log("AUDIT RISCHIO MODELLO");
console.log("==================================================");

console.log("");
console.log("Controllo probabilità principali:");
console.table(rows);

console.log("");
console.log("Value bet da controllare con più attenzione:");
console.table(riskyValueBets);

const problematicRows = rows.filter((row) => row.warnings !== "ok");

console.log("");
console.log("Righe modello con warning:");
if (problematicRows.length === 0) {
  console.log("Nessuna riga critica trovata.");
} else {
  console.table(problematicRows);
}

console.log("");
console.log("Nota:");
console.log("- Questo NON cambia il modello.");
console.log("- Serve a trovare probabilità troppo aggressive, value bet sospette e paesi da ricontrollare.");
console.log("- Se una riga ha warning, non è per forza sbagliata: va solo verificata.");
