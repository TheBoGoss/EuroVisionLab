const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");

const rootDir = path.join(__dirname, "..");

const steps = [
  ["calculate-performance-score.js"],
  ["calculate-jury-signal.js"],
  ["calculate-data-confidence-score.js"],
  ["calculate-composite-score.js"],
  ["calculate-model-probabilities.js"],
  ["calculate-value-bets.js"],
  ["calculate-surprise-score.js"],
  ["validate-country-coverage.js"],
];

const filesToCopy = [
  "performance.score.json",
  "jury.signal.json",
  "data-confidence.score.json",
  "composite.score.json",
  "model.probabilities.json",
  "value.bets.json",
  "surprise.score.json",
  "coverage.report.json",
];

function runNodeScript(scriptName) {
  console.log("");
  console.log(`▶️  node scripts/${scriptName}`);

  const result = spawnSync("node", [path.join(rootDir, "scripts", scriptName)], {
    cwd: rootDir,
    stdio: "inherit",
  });

  if (result.status !== 0) {
    console.error("");
    console.error(`❌ Errore in scripts/${scriptName}`);
    process.exit(result.status || 1);
  }

  console.log(`✅ OK: scripts/${scriptName}`);
}

function copyJsonToFrontend(fileName) {
  const source = path.join(rootDir, "data", fileName);
  const destination = path.join(rootDir, "frontend", "public", "data", fileName);

  if (!fs.existsSync(source)) {
    console.warn(`⚠️ Mancante: data/${fileName}`);
    return false;
  }

  fs.mkdirSync(path.dirname(destination), { recursive: true });
  fs.copyFileSync(source, destination);
  return true;
}

const startedAt = Date.now();

console.log("");
console.log("==================================================");
console.log("🔁 REFRESH DOPO MODIFICA PERFORMANCE");
console.log("==================================================");

for (const [scriptName] of steps) {
  runNodeScript(scriptName);
}

console.log("");
console.log("📦 Copia JSON aggiornati nel frontend");

let copied = 0;
let missing = 0;

for (const fileName of filesToCopy) {
  const ok = copyJsonToFrontend(fileName);
  if (ok) copied += 1;
  else missing += 1;
}

console.log(`✅ Copiati: ${copied}`);
console.log(`⚠️ Mancanti: ${missing}`);

console.log("");
console.log("🔍 Report performance aggiornato");
runNodeScript("report-performance-status.js");

const durationSeconds = Math.round((Date.now() - startedAt) / 1000);

console.log("");
console.log("==================================================");
console.log(`🏁 Refresh completato in ${durationSeconds}s`);
console.log("Ora puoi fare:");
console.log("cd frontend && npm run build");
console.log("==================================================");
