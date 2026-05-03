const { spawnSync } = require("child_process");
const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");

function run(script) {
  console.log("");
  console.log(`▶️  node scripts/${script}`);
  const result = spawnSync("node", [path.join(rootDir, "scripts", script)], {
    cwd: rootDir,
    stdio: "inherit",
  });

  if (result.status !== 0) {
    console.error(`❌ Errore in ${script}`);
    process.exit(result.status || 1);
  }

  console.log(`✅ OK: ${script}`);
}

function copyIfExists(fileName) {
  const src = path.join(rootDir, "data", fileName);
  const dst = path.join(rootDir, "frontend", "public", "data", fileName);

  if (!fs.existsSync(src)) {
    console.log(`⚠️ Mancante: ${fileName}`);
    return false;
  }

  fs.copyFileSync(src, dst);
  console.log(`✅ Copiato: ${fileName}`);
  return true;
}

console.log("==================================================");
console.log("🔁 FULL REFRESH EUROVISIONLAB");
console.log("==================================================");

const scripts = [
  "calculate-performance-score.js",
  "calculate-jury-signal.js",
  "calculate-data-confidence-score.js",
  "import-backtest-history.js",
  "analyze-backtest-history.js",
  "calculate-country-history-score.js",
  "calculate-composite-score.js",
  "calculate-model-probabilities.js",
  "calculate-value-bets.js",
  "calculate-surprise-score.js",
  "validate-country-coverage.js",
  "audit-model-risk.js",
  "report-performance-status.js",
  "report-backtest-status.js",
];

for (const script of scripts) {
  run(script);
}

console.log("");
console.log("📦 Copia JSON aggiornati nel frontend");

const filesToCopy = [
  "performance.score.json",
  "jury.signal.json",
  "data-confidence.score.json",
  "backtest.history.seed.json",
  "backtest.summary.json",
  "country-history.score.json",
  "composite.score.json",
  "model.probabilities.json",
  "value.bets.json",
  "surprise.score.json",
  "coverage.report.json",
];

let copied = 0;
let missing = 0;

for (const file of filesToCopy) {
  if (copyIfExists(file)) copied++;
  else missing++;
}

console.log("");
console.log("==================================================");
console.log("🏁 FULL REFRESH COMPLETATO");
console.log(`Copiati: ${copied}`);
console.log(`Mancanti: ${missing}`);
console.log("");
console.log("Ora puoi fare:");
console.log("cd frontend && npm run build");
console.log("==================================================");
