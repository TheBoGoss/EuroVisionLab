const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");
const filePath = path.join(rootDir, "data", "backtest.history.seed.json");

function readJson(filePath, fallback = []) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

const rows = readJson(filePath);

const realRows = rows.filter((row) => row.status !== "placeholder" && row.country && row.finalRank);
const placeholders = rows.filter((row) => row.status === "placeholder");

console.log("");
console.log("==================================================");
console.log("REPORT BACKTEST STORICO");
console.log("==================================================");

console.log(`Righe totali: ${rows.length}`);
console.log(`Righe reali compilate: ${realRows.length}`);
console.log(`Placeholder da compilare: ${placeholders.length}`);

console.log("");
console.log("Stato anni:");
console.table(
  rows.map((row) => ({
    year: row.year,
    status: row.status,
    country: row.country ?? "-",
    finalRank: row.finalRank ?? "-",
    note: row.note ?? "-",
  }))
);

console.log("");
if (realRows.length === 0) {
  console.log("⚠️ Backtest non ancora disponibile: mancano risultati storici reali.");
  console.log("Prossimo step: importare o compilare i risultati 2023/2024/2025.");
} else {
  console.log("✅ Backtest parziale disponibile.");
}
