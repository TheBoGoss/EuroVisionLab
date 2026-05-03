const fs = require("fs");
const path = require("path");

const inputPath = path.join(__dirname, "..", "data", "jury-odds.json");
const outputPath = path.join(__dirname, "..", "data", "jury-odds.score.json");

const rows = JSON.parse(fs.readFileSync(inputPath, "utf-8"));

function round(value, digits = 2) {
  if (value === null || value === undefined) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function normalize(value, min, max) {
  if (value === null || value === undefined) return 0;
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (max === min) return 100;

  const result = ((value - min) / (max - min)) * 100;
  return Math.min(100, Math.max(0, result));
}

const validRows = rows
  .filter((item) => item.verified && Number.isFinite(item.juryWinnerOdds) && item.juryWinnerOdds > 0)
  .map((item) => {
    const impliedProbability = 1 / item.juryWinnerOdds;

    return {
      ...item,
      juryWinnerImpliedProbability: impliedProbability,
      juryWinnerImpliedPercent: round(impliedProbability * 100, 2),
    };
  });

const impliedValues = validRows.map((item) => item.juryWinnerImpliedProbability);
const min = impliedValues.length ? Math.min(...impliedValues) : 0;
const max = impliedValues.length ? Math.max(...impliedValues) : 0;

const scored = validRows
  .map((item) => ({
    ...item,
    juryOddsScore: round(normalize(item.juryWinnerImpliedProbability, min, max)),
  }))
  .sort((a, b) => b.juryOddsScore - a.juryOddsScore);

fs.writeFileSync(outputPath, JSON.stringify(scored, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Quote giuria valide: ${scored.length}`);

console.table(
  scored.map((item) => ({
    country: item.country,
    odds: item.juryWinnerOdds,
    implied: `${item.juryWinnerImpliedPercent}%`,
    juryOddsScore: item.juryOddsScore,
    source: item.source,
  }))
);