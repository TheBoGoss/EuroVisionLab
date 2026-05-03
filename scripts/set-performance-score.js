const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");
const filePath = path.join(rootDir, "data", "performance.seed.json");

function normalizeCountry(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function clamp(value, min = 0, max = 100) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, n));
}

function usage() {
  console.log("");
  console.log("Uso:");
  console.log('node scripts/set-performance-score.js "Italia" 75 65 70 72 20 verificato "Nota libera"');
  console.log("");
  console.log("Ordine valori:");
  console.log("paese vocal staging song jury risk status note");
  console.log("");
  console.log("status ammessi: da_valutare, stimato, verificato");
  process.exit(1);
}

const [
  countryArg,
  vocalArg,
  stagingArg,
  songArg,
  juryArg,
  riskArg,
  statusArg = "stimato",
  ...noteParts
] = process.argv.slice(2);

if (!countryArg || !vocalArg || !stagingArg || !songArg || !juryArg || !riskArg) {
  usage();
}

const allowedStatuses = new Set(["da_valutare", "stimato", "verificato"]);

if (!allowedStatuses.has(statusArg)) {
  console.error(`Status non valido: ${statusArg}`);
  usage();
}

const vocalScore = clamp(vocalArg);
const stagingScore = clamp(stagingArg);
const songCraftScore = clamp(songArg);
const juryAppealScore = clamp(juryArg);
const liveRiskScore = clamp(riskArg);

if (
  vocalScore === null ||
  stagingScore === null ||
  songCraftScore === null ||
  juryAppealScore === null ||
  liveRiskScore === null
) {
  console.error("Errore: i valori vocal/staging/song/jury/risk devono essere numeri da 0 a 100.");
  usage();
}

if (!fs.existsSync(filePath)) {
  console.error(`File non trovato: ${filePath}`);
  process.exit(1);
}

const rows = JSON.parse(fs.readFileSync(filePath, "utf8"));
const key = normalizeCountry(countryArg);
const index = rows.findIndex((row) => normalizeCountry(row.country) === key);

if (index === -1) {
  console.error(`Paese non trovato in performance.seed.json: ${countryArg}`);
  process.exit(1);
}

const previous = rows[index];

rows[index] = {
  ...previous,
  vocalScore,
  stagingScore,
  songCraftScore,
  juryAppealScore,
  liveRiskScore,
  dataStatus: statusArg,
  note: noteParts.join(" ").trim() || previous.note || "",
  updatedAt: new Date().toISOString(),
};

fs.writeFileSync(filePath, JSON.stringify(rows, null, 2), "utf8");

console.log(`Aggiornato performance.seed.json per: ${rows[index].country}`);
console.table([
  {
    country: rows[index].country,
    vocal: rows[index].vocalScore,
    staging: rows[index].stagingScore,
    song: rows[index].songCraftScore,
    jury: rows[index].juryAppealScore,
    risk: rows[index].liveRiskScore,
    status: rows[index].dataStatus,
    note: rows[index].note,
  },
]);
