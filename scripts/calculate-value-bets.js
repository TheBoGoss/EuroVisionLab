const fs = require("fs");
const path = require("path");

const modelPath = path.join(__dirname, "..", "data", "model.probabilities.json");
const basePath = path.join(__dirname, "..", "data", "model.base.json");
const outputPath = path.join(__dirname, "..", "data", "value.bets.json");

const modelRows = JSON.parse(fs.readFileSync(modelPath, "utf-8"));
const baseRows = JSON.parse(fs.readFileSync(basePath, "utf-8"));

function normalizeCountry(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function round(value, digits = 2) {
  if (value === null || value === undefined) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function impliedProbabilityFromOdds(odds) {
  if (!Number.isFinite(odds) || odds <= 0) return null;
  return 1 / odds;
}

function getEdge(modelProbability, impliedProbability) {
  if (!Number.isFinite(modelProbability) || !Number.isFinite(impliedProbability)) return null;
  return modelProbability - impliedProbability;
}

function getValueLabel(edge, confidenceBand) {
  if (edge === null || edge === undefined) return "non valutabile";

  const weakData = confidenceBand === "debole";

  if (weakData && edge >= 0.07) return "value teorica - dati deboli";
  if (weakData && edge >= 0.02) return "spunto leggero - dati deboli";

  if (edge >= 0.15) return "value alta";
  if (edge >= 0.07) return "value media";
  if (edge >= 0.02) return "value leggera";
  if (edge > -0.02) return "neutra";
  return "negativa";
}

function getRiskFlag(edge, confidenceBand, warnings = []) {
  if (edge === null || edge === undefined) return "non valutabile";

  if (confidenceBand === "debole" && edge > 0.02) {
    return "attenzione: edge positivo ma dati deboli";
  }

  if (warnings.length > 0 && edge > 0.02) {
    return "attenzione: edge positivo con avvisi dati";
  }

  if (edge >= 0.07) return "edge interessante";
  if (edge >= 0.02) return "edge leggero";

  return "nessun segnale forte";
}

function buildMarket({ model, base, market, oddsField, modelProbabilityField }) {
  const odds = base?.[oddsField] ?? null;
  const impliedProbability = impliedProbabilityFromOdds(odds);
  const modelProbability = model?.[modelProbabilityField] ?? null;
  const edge = getEdge(modelProbability, impliedProbability);

  const confidenceBand = model?.confidenceBand ?? null;
  const warnings = Array.isArray(model?.warnings) ? model.warnings : [];

  return {
    market,
    odds,

    impliedProbability: impliedProbability === null ? null : round(impliedProbability, 4),
    impliedProbabilityPercent: impliedProbability === null ? null : round(impliedProbability * 100, 2),

    modelProbability: modelProbability === null ? null : round(modelProbability, 4),
    modelProbabilityPercent: modelProbability === null ? null : round(modelProbability * 100, 2),

    edge: edge === null ? null : round(edge, 4),
    edgePercent: edge === null ? null : round(edge * 100, 2),

    valueLabel: getValueLabel(edge, confidenceBand),
    riskFlag: getRiskFlag(edge, confidenceBand, warnings),
  };
}

const baseMap = new Map();

for (const row of baseRows) {
  baseMap.set(normalizeCountry(row.country), row);
}

const result = modelRows.map((model) => {
  const key = normalizeCountry(model.country);
  const base = baseMap.get(key);

  const warnings = Array.isArray(model.warnings) ? model.warnings : [];

  const markets = [
    buildMarket({
      model,
      base,
      market: "Top 3",
      oddsField: "oddsTop3",
      modelProbabilityField: "top3Probability",
    }),
    buildMarket({
      model,
      base,
      market: "Top 5",
      oddsField: "oddsTop5",
      modelProbabilityField: "top5Probability",
    }),
    buildMarket({
      model,
      base,
      market: "Top 10",
      oddsField: "oddsTop10",
      modelProbabilityField: "top10Probability",
    }),
  ];

  const bestMarket =
    markets
      .filter((market) => market.edge !== null)
      .sort((a, b) => b.edge - a.edge)[0] ?? null;

  return {
    modelRank: model.modelRank,
    country: model.country,
    artist: model.artist,
    song: model.song,

    adjustedCompositeScore: model.adjustedCompositeScore ?? model.compositeScore,
    rawCompositeScore: model.rawCompositeScore ?? model.compositeScore,
    compositeScore: model.adjustedCompositeScore ?? model.compositeScore,

    dataConfidenceScore: model.dataConfidenceScore ?? null,
    confidenceBand: model.confidenceBand ?? null,
    confidenceMultiplier: model.confidenceMultiplier ?? null,
    warnings,

    televoteSignalScore: model.televoteSignalScore,
    jurySignalScore: model.jurySignalScore,
    profile: model.profile,

    calibrationStatus: model.calibrationStatus,
    warning:
      "MODELLO BASE PRUDENTE - NON ANCORA BACKTESTATO. Non usare come consiglio di scommessa.",

    markets,
    bestMarket,
  };
});

const flatMarkets = result
  .flatMap((row) =>
    row.markets.map((market) => ({
      country: row.country,
      artist: row.artist,
      song: row.song,
      modelRank: row.modelRank,

      adjustedCompositeScore: row.adjustedCompositeScore,
      rawCompositeScore: row.rawCompositeScore,
      compositeScore: row.compositeScore,

      dataConfidenceScore: row.dataConfidenceScore,
      confidenceBand: row.confidenceBand,
      confidenceMultiplier: row.confidenceMultiplier,
      warnings: row.warnings,

      profile: row.profile,
      calibrationStatus: row.calibrationStatus,
      warning: row.warning,
      ...market,
    }))
  )
  .filter((market) => market.edge !== null)
  .sort((a, b) => b.edge - a.edge);

const output = {
  generatedAt: new Date().toISOString(),
  warning:
    "MODELLO BASE PRUDENTE - NON ANCORA BACKTESTATO. Le value bet sono solo confronti matematici, non consigli di scommessa.",
  countries: result,
  flatMarkets,
};

fs.writeFileSync(outputPath, JSON.stringify(output, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Paesi elaborati: ${result.length}`);
console.log(`Mercati confrontati: ${flatMarkets.length}`);
console.log("ATTENZIONE: value bet non ancora validate da backtest.");

console.table(
  flatMarkets.slice(0, 25).map((item) => ({
    country: item.country,
    market: item.market,
    odds: item.odds,
    implied:
      item.impliedProbabilityPercent === null ? "-" : `${item.impliedProbabilityPercent}%`,
    model:
      item.modelProbabilityPercent === null ? "-" : `${item.modelProbabilityPercent}%`,
    edge: item.edgePercent === null ? "-" : `${item.edgePercent}%`,
    confidence: item.dataConfidenceScore ?? "-",
    band: item.confidenceBand ?? "-",
    label: item.valueLabel,
    risk: item.riskFlag,
  }))
);
