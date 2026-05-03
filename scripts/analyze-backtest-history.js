const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");
const historyPath = path.join(rootDir, "data", "backtest.history.seed.json");
const outputPath = path.join(rootDir, "data", "backtest.summary.json");

function readJson(filePath, fallback = []) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

const history = readJson(historyPath);

const realRows = history.filter((row) => row.status === "reale");

const years = [...new Set(realRows.map((row) => row.year))].sort((a, b) => b - a);

const summaryByYear = years.map((year) => {
  const rows = realRows
    .filter((row) => row.year === year)
    .sort((a, b) => a.finalRank - b.finalRank);

  const winner = rows.find((row) => row.finalRank === 1);
  const top3 = rows.filter((row) => row.finalRank <= 3);
  const top5 = rows.filter((row) => row.finalRank <= 5);
  const top10 = rows.filter((row) => row.finalRank <= 10);

  const totalPoints = rows.reduce((sum, row) => sum + Number(row.finalPoints || 0), 0);
  const avgPoints = rows.length ? totalPoints / rows.length : 0;

  return {
    year,
    finalists: rows.length,
    winner: winner?.country ?? null,
    winnerPoints: winner?.finalPoints ?? null,
    top3: top3.map((row) => row.country),
    top5: top5.map((row) => row.country),
    top10: top10.map((row) => row.country),
    averagePoints: round(avgPoints),
    lowestPoints: rows.at(-1)?.finalPoints ?? null,
  };
});

const recurringFinalists = new Map();

for (const row of realRows) {
  const key = row.country;
  if (!recurringFinalists.has(key)) {
    recurringFinalists.set(key, {
      country: key,
      appearances: 0,
      years: [],
      bestRank: null,
      worstRank: null,
      averageRank: 0,
      top5Count: 0,
      top10Count: 0,
      totalPoints: 0,
    });
  }

  const item = recurringFinalists.get(key);
  item.appearances += 1;
  item.years.push(row.year);
  item.bestRank = item.bestRank === null ? row.finalRank : Math.min(item.bestRank, row.finalRank);
  item.worstRank = item.worstRank === null ? row.finalRank : Math.max(item.worstRank, row.finalRank);
  item.top5Count += row.finalRank <= 5 ? 1 : 0;
  item.top10Count += row.finalRank <= 10 ? 1 : 0;
  item.totalPoints += Number(row.finalPoints || 0);
}

const recurringRows = [...recurringFinalists.values()]
  .map((item) => {
    const countryRows = realRows.filter((row) => row.country === item.country);
    const avgRank =
      countryRows.reduce((sum, row) => sum + Number(row.finalRank || 0), 0) /
      countryRows.length;

    return {
      ...item,
      years: item.years.sort((a, b) => b - a),
      averageRank: round(avgRank),
      averagePoints: round(item.totalPoints / item.appearances),
    };
  })
  .sort((a, b) => {
    if (b.top5Count !== a.top5Count) return b.top5Count - a.top5Count;
    if (b.top10Count !== a.top10Count) return b.top10Count - a.top10Count;
    return a.averageRank - b.averageRank;
  });

const output = {
  status: "BACKTEST_HISTORY_READY",
  note: "Dataset storico reale caricato. Mancano ancora ranking giuria/televoto e confronto con predizioni storiche.",
  totals: {
    rows: realRows.length,
    years: years.length,
    finalistsByYear: Object.fromEntries(
      years.map((year) => [
        year,
        realRows.filter((row) => row.year === year).length,
      ])
    ),
  },
  summaryByYear,
  recurringFinalists: recurringRows,
};

fs.writeFileSync(outputPath, JSON.stringify(output, null, 2), "utf8");

console.log("==================================================");
console.log("ANALISI BACKTEST STORICO");
console.log("==================================================");
console.log("Creato file:", outputPath);
console.log("");

console.log("Riepilogo anni:");
console.table(
  summaryByYear.map((row) => ({
    year: row.year,
    finalists: row.finalists,
    winner: row.winner,
    winnerPoints: row.winnerPoints,
    top3: row.top3.join(", "),
    top5: row.top5.join(", "),
    averagePoints: row.averagePoints,
  }))
);

console.log("");
console.log("Paesi più ricorrenti/forti nel triennio:");
console.table(
  recurringRows
    .filter((row) => row.appearances >= 2)
    .slice(0, 20)
    .map((row) => ({
      country: row.country,
      appearances: row.appearances,
      years: row.years.join(", "),
      bestRank: row.bestRank,
      averageRank: row.averageRank,
      top5: row.top5Count,
      top10: row.top10Count,
      avgPoints: row.averagePoints,
    }))
);

console.log("");
console.log("Prossimo step consigliato:");
console.log("aggiungere juryRank e televoteRank per trasformare il backtest da parziale a completo.");
