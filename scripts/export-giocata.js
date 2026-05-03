const XLSX = require("xlsx");
const fs = require("fs");
const path = require("path");

const filePath = path.join(__dirname, "..", "data", "eurovision-2026.xlsx");
const outputPath = path.join(__dirname, "..", "data", "bets.seed.json");

const workbook = XLSX.readFile(filePath);
const sheet = workbook.Sheets["GIOCATA"];

if (!sheet) {
  console.error("Errore: foglio GIOCATA non trovato.");
  process.exit(1);
}

const rows = XLSX.utils.sheet_to_json(sheet, {
  header: 1,
  defval: null,
  blankrows: true,
});

const bets = [];

for (const row of rows) {
  const country = row[10];
  const odds1 = Number(row[12]);
  const odds2 = Number(row[13]);
  const odds3 = Number(row[14]);

  if (!country || typeof country !== "string") continue;

  const cleanCountry = country.trim();

  if (cleanCountry.toLowerCase() === "quote sisal") continue;
  if (cleanCountry.toLowerCase() === "da compilare") continue;

  if (![odds1, odds2, odds3].some((value) => Number.isFinite(value) && value > 1)) {
    continue;
  }

  bets.push({
    country: cleanCountry,
    oddsTop3: Number.isFinite(odds1) && odds1 > 1 ? odds1 : null,
    oddsTop5: Number.isFinite(odds2) && odds2 > 1 ? odds2 : null,
    oddsTop10: Number.isFinite(odds3) && odds3 > 1 ? odds3 : null,
  });
}

fs.writeFileSync(outputPath, JSON.stringify(bets, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Giocate esportate: ${bets.length}`);

console.table(bets);