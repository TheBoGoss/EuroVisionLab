const fs = require("fs");
const path = require("path");

const compositePath = path.join(__dirname, "..", "data", "composite.score.json");
const outputPath = path.join(__dirname, "..", "data", "model.probabilities.json");

const compositeScores = JSON.parse(fs.readFileSync(compositePath, "utf-8"));

function round(value, digits = 2) {
  if (value === null || value === undefined) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function softmax(items, scoreGetter, temperature = 16) {
  const maxScore = Math.max(...items.map(scoreGetter));

  const expValues = items.map((item) => {
    const score = scoreGetter(item);
    return Math.exp((score - maxScore) / temperature);
  });

  const sum = expValues.reduce((acc, value) => acc + value, 0);

  return expValues.map((value) => value / sum);
}

/*
  MODELLO BASE - NON ANCORA BACKTESTATO

  Questa non è una probabilità storicamente calibrata.
  È una conversione prudente del Composite Score in probabilità operative.

  Abbiamo messo limiti massimi per evitare risultati troppo sicuri:
  - Top 3 massimo 65%
  - Top 5 massimo 80%
  - Top 10 massimo 92%
*/

function getProbabilityScore(item) {
  return item.adjustedCompositeScore ?? item.compositeScore ?? 0;
}

const strengthShares = softmax(
  compositeScores,
  getProbabilityScore,
  16
);

const scored = compositeScores.map((item, index) => {
  const baseShare = strengthShares[index];

  const top3Probability = clamp(baseShare * 2.4, 0.01, 0.65);
  const top5Probability = clamp(baseShare * 3.8, 0.03, 0.8);
  const top10Probability = clamp(baseShare * 6.8, 0.08, 0.92);

  return {
    modelRank: item.modelRank,
    country: item.country,
    artist: item.artist,
    song: item.song,

    compositeScore: item.compositeScore,
    adjustedCompositeScore: item.adjustedCompositeScore ?? item.compositeScore,
    rawCompositeScore: item.rawCompositeScore ?? item.compositeScore,
    dataConfidenceScore: item.dataConfidenceScore ?? null,
    confidenceBand: item.confidenceBand ?? null,
    confidenceMultiplier: item.confidenceMultiplier ?? 1,
    warnings: item.warnings ?? [],
    televoteSignalScore: item.televoteSignalScore,
    jurySignalScore: item.jurySignalScore,
    profile: item.profile,
    signalGap: item.signalGap,

    modelStrengthShare: round(baseShare, 6),

    top3Probability: round(top3Probability, 4),
    top3ProbabilityPercent: round(top3Probability * 100, 2),

    top5Probability: round(top5Probability, 4),
    top5ProbabilityPercent: round(top5Probability * 100, 2),

    top10Probability: round(top10Probability, 4),
    top10ProbabilityPercent: round(top10Probability * 100, 2),

    calibrationStatus: "MODELLO BASE PRUDENTE - NON ANCORA BACKTESTATO",
  };
});

fs.writeFileSync(outputPath, JSON.stringify(scored, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Paesi elaborati: ${scored.length}`);
console.log("ATTENZIONE: probabilità prudenziali non ancora calibrate da backtest.");

console.table(
  scored.map((item) => ({
    rank: item.modelRank,
    country: item.country,
    adjusted: item.adjustedCompositeScore,
    raw: item.rawCompositeScore ?? item.compositeScore,
    confidence: item.dataConfidenceScore ?? "-",
    top3: `${item.top3ProbabilityPercent}%`,
    top5: `${item.top5ProbabilityPercent}%`,
    top10: `${item.top10ProbabilityPercent}%`,
    status: "prudente / non backtestato",
  }))
);