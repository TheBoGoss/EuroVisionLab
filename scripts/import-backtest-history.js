const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");
const outputPath = path.join(rootDir, "data", "backtest.history.seed.json");

const history = [
  // Eurovision 2025 - Grand Final
  { year: 2025, country: "Austria", finalRank: 1, finalPoints: 436 },
  { year: 2025, country: "Israel", finalRank: 2, finalPoints: 357 },
  { year: 2025, country: "Estonia", finalRank: 3, finalPoints: 356 },
  { year: 2025, country: "Sweden", finalRank: 4, finalPoints: 321 },
  { year: 2025, country: "Italy", finalRank: 5, finalPoints: 256 },
  { year: 2025, country: "Greece", finalRank: 6, finalPoints: 231 },
  { year: 2025, country: "France", finalRank: 7, finalPoints: 230 },
  { year: 2025, country: "Albania", finalRank: 8, finalPoints: 218 },
  { year: 2025, country: "Ukraine", finalRank: 9, finalPoints: 218 },
  { year: 2025, country: "Switzerland", finalRank: 10, finalPoints: 214 },
  { year: 2025, country: "Finland", finalRank: 11, finalPoints: 196 },
  { year: 2025, country: "Netherlands", finalRank: 12, finalPoints: 175 },
  { year: 2025, country: "Latvia", finalRank: 13, finalPoints: 158 },
  { year: 2025, country: "Poland", finalRank: 14, finalPoints: 156 },
  { year: 2025, country: "Germany", finalRank: 15, finalPoints: 151 },
  { year: 2025, country: "Lithuania", finalRank: 16, finalPoints: 96 },
  { year: 2025, country: "Malta", finalRank: 17, finalPoints: 91 },
  { year: 2025, country: "Norway", finalRank: 18, finalPoints: 89 },
  { year: 2025, country: "United Kingdom", finalRank: 19, finalPoints: 88 },
  { year: 2025, country: "Armenia", finalRank: 20, finalPoints: 72 },
  { year: 2025, country: "Portugal", finalRank: 21, finalPoints: 50 },
  { year: 2025, country: "Luxembourg", finalRank: 22, finalPoints: 47 },
  { year: 2025, country: "Denmark", finalRank: 23, finalPoints: 47 },
  { year: 2025, country: "Spain", finalRank: 24, finalPoints: 37 },
  { year: 2025, country: "Iceland", finalRank: 25, finalPoints: 33 },
  { year: 2025, country: "San Marino", finalRank: 26, finalPoints: 27 },

  // Eurovision 2024 - Grand Final
  { year: 2024, country: "Switzerland", finalRank: 1, finalPoints: 591 },
  { year: 2024, country: "Croatia", finalRank: 2, finalPoints: 547 },
  { year: 2024, country: "Ukraine", finalRank: 3, finalPoints: 453 },
  { year: 2024, country: "France", finalRank: 4, finalPoints: 445 },
  { year: 2024, country: "Israel", finalRank: 5, finalPoints: 375 },
  { year: 2024, country: "Ireland", finalRank: 6, finalPoints: 278 },
  { year: 2024, country: "Italy", finalRank: 7, finalPoints: 268 },
  { year: 2024, country: "Armenia", finalRank: 8, finalPoints: 183 },
  { year: 2024, country: "Sweden", finalRank: 9, finalPoints: 174 },
  { year: 2024, country: "Portugal", finalRank: 10, finalPoints: 152 },
  { year: 2024, country: "Greece", finalRank: 11, finalPoints: 126 },
  { year: 2024, country: "Germany", finalRank: 12, finalPoints: 117 },
  { year: 2024, country: "Luxembourg", finalRank: 13, finalPoints: 103 },
  { year: 2024, country: "Lithuania", finalRank: 14, finalPoints: 90 },
  { year: 2024, country: "Cyprus", finalRank: 15, finalPoints: 78 },
  { year: 2024, country: "Latvia", finalRank: 16, finalPoints: 64 },
  { year: 2024, country: "Serbia", finalRank: 17, finalPoints: 54 },
  { year: 2024, country: "United Kingdom", finalRank: 18, finalPoints: 46 },
  { year: 2024, country: "Finland", finalRank: 19, finalPoints: 38 },
  { year: 2024, country: "Estonia", finalRank: 20, finalPoints: 37 },
  { year: 2024, country: "Georgia", finalRank: 21, finalPoints: 34 },
  { year: 2024, country: "Spain", finalRank: 22, finalPoints: 30 },
  { year: 2024, country: "Slovenia", finalRank: 23, finalPoints: 27 },
  { year: 2024, country: "Austria", finalRank: 24, finalPoints: 24 },
  { year: 2024, country: "Norway", finalRank: 25, finalPoints: 16 },

  // Eurovision 2023 - Grand Final
  { year: 2023, country: "Sweden", finalRank: 1, finalPoints: 583 },
  { year: 2023, country: "Finland", finalRank: 2, finalPoints: 526 },
  { year: 2023, country: "Israel", finalRank: 3, finalPoints: 362 },
  { year: 2023, country: "Italy", finalRank: 4, finalPoints: 350 },
  { year: 2023, country: "Norway", finalRank: 5, finalPoints: 268 },
  { year: 2023, country: "Ukraine", finalRank: 6, finalPoints: 243 },
  { year: 2023, country: "Belgium", finalRank: 7, finalPoints: 182 },
  { year: 2023, country: "Estonia", finalRank: 8, finalPoints: 168 },
  { year: 2023, country: "Australia", finalRank: 9, finalPoints: 151 },
  { year: 2023, country: "Czechia", finalRank: 10, finalPoints: 129 },
  { year: 2023, country: "Lithuania", finalRank: 11, finalPoints: 127 },
  { year: 2023, country: "Cyprus", finalRank: 12, finalPoints: 126 },
  { year: 2023, country: "Croatia", finalRank: 13, finalPoints: 123 },
  { year: 2023, country: "Armenia", finalRank: 14, finalPoints: 122 },
  { year: 2023, country: "Austria", finalRank: 15, finalPoints: 120 },
  { year: 2023, country: "France", finalRank: 16, finalPoints: 104 },
  { year: 2023, country: "Spain", finalRank: 17, finalPoints: 100 },
  { year: 2023, country: "Moldova", finalRank: 18, finalPoints: 96 },
  { year: 2023, country: "Poland", finalRank: 19, finalPoints: 93 },
  { year: 2023, country: "Switzerland", finalRank: 20, finalPoints: 92 },
  { year: 2023, country: "Slovenia", finalRank: 21, finalPoints: 78 },
  { year: 2023, country: "Albania", finalRank: 22, finalPoints: 76 },
  { year: 2023, country: "Portugal", finalRank: 23, finalPoints: 59 },
  { year: 2023, country: "Serbia", finalRank: 24, finalPoints: 30 },
  { year: 2023, country: "United Kingdom", finalRank: 25, finalPoints: 24 },
  { year: 2023, country: "Germany", finalRank: 26, finalPoints: 18 },
].map((row) => ({
  ...row,
  status: "reale",
  source: "Wikipedia split results / Eurovision final scoreboard",
  note: "Backtest storico: classifica finale e punti totali. Jury/televote split da aggiungere in step successivo.",
}));

fs.writeFileSync(outputPath, JSON.stringify(history, null, 2), "utf8");

console.log("Creato/aggiornato:", outputPath);
console.log("Righe importate:", history.length);

console.table(
  [2025, 2024, 2023].map((year) => {
    const rows = history.filter((row) => row.year === year);
    return {
      year,
      finalists: rows.length,
      winner: rows.find((row) => row.finalRank === 1)?.country,
      top5: rows
        .filter((row) => row.finalRank <= 5)
        .map((row) => row.country)
        .join(", "),
    };
  })
);
