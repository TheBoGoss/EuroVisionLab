const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");
const frontendPublicDataDir = path.join(rootDir, "frontend", "public", "data");

const UPDATE_INTERVAL_MINUTES = Number(process.env.UPDATE_INTERVAL_MINUTES || 5);
const UPDATE_INTERVAL_MS = UPDATE_INTERVAL_MINUTES * 60 * 1000;

let isRunning = false;
let runNumber = 0;

const pipelineScripts = [
  "scripts/update-youtube.js",
  "scripts/update-spotify.js",

  "scripts/calculate-youtube-trends.js",
  "scripts/calculate-youtube-score.js",
  "scripts/calculate-spotify-score.js",
  "scripts/calculate-label-score.js",
  "scripts/calculate-jury-odds-score.js",
  "scripts/calculate-televote-signal.js",
  "scripts/calculate-jury-signal.js",
  "scripts/calculate-data-confidence-score.js",
  "scripts/calculate-composite-score.js",
  "scripts/calculate-model-probabilities.js",
  "scripts/calculate-value-bets.js",
  "scripts/calculate-surprise-score.js",
  "scripts/validate-country-coverage.js",
];

const filesToCopy = [
  "coverage.report.json",
  "data-confidence.score.json",
  "surprise.score.json",

  "composite.score.json",
  "model.probabilities.json",
  "value.bets.json",

  "jury-odds.score.json",
  "jury.signal.json",
  "label.score.json",
  "model.base.json",

  "spotify.latest.json",
  "spotify.score.json",

  "televote.signal.json",

  "youtube.latest.json",
  "youtube.score.json",
  "youtube.trends.json",
];

function nowLabel() {
  return new Date().toLocaleString("it-IT", {
    dateStyle: "short",
    timeStyle: "medium",
  });
}

function runNodeScript(relativeScriptPath) {
  return new Promise((resolve) => {
    const absoluteScriptPath = path.join(rootDir, relativeScriptPath);

    if (!fs.existsSync(absoluteScriptPath)) {
      console.log(`⚠️ Script non trovato: ${relativeScriptPath}`);
      resolve(false);
      return;
    }

    console.log(`\n▶️  node ${relativeScriptPath}`);

    const child = spawn("node", [absoluteScriptPath], {
      cwd: rootDir,
      stdio: "inherit",
      env: process.env,
    });

    child.on("close", (code) => {
      if (code === 0) {
        console.log(`✅ OK: ${relativeScriptPath}`);
        resolve(true);
      } else {
        console.log(`❌ ERRORE: ${relativeScriptPath} è terminato con codice ${code}`);
        resolve(false);
      }
    });

    child.on("error", (error) => {
      console.log(`❌ ERRORE avvio ${relativeScriptPath}: ${error.message}`);
      resolve(false);
    });
  });
}

function copyDataToFrontend() {
  console.log("\n📦 Copia JSON aggiornati in frontend/public/data");

  fs.mkdirSync(frontendPublicDataDir, { recursive: true });

  let copied = 0;
  let missing = 0;

  for (const fileName of filesToCopy) {
    const source = path.join(rootDir, "data", fileName);
    const destination = path.join(frontendPublicDataDir, fileName);

    if (!fs.existsSync(source)) {
      console.log(`⚠️ Mancante: data/${fileName}`);
      missing += 1;
      continue;
    }

    fs.copyFileSync(source, destination);
    copied += 1;
  }

  console.log(`✅ Copiati: ${copied}`);
  console.log(`⚠️ Mancanti: ${missing}`);
}

async function runPipeline() {
  if (isRunning) {
    console.log(`\n⏭️  Aggiornamento saltato alle ${nowLabel()}: quello precedente è ancora in corso.`);
    return;
  }

  isRunning = true;
  runNumber += 1;

  console.log("\n==================================================");
  console.log(`🚀 Aggiornamento #${runNumber} iniziato: ${nowLabel()}`);
  console.log(`⏱️ Intervallo configurato: ${UPDATE_INTERVAL_MINUTES} minuti`);
  console.log("==================================================");

  const startedAt = Date.now();
  const failedScripts = [];

  try {
    for (const script of pipelineScripts) {
      const ok = await runNodeScript(script);
      if (!ok) failedScripts.push(script);
    }

    copyDataToFrontend();

    const seconds = Math.round((Date.now() - startedAt) / 1000);

    console.log("\n==================================================");
    console.log(`🏁 Aggiornamento #${runNumber} finito: ${nowLabel()}`);
    console.log(`⏳ Durata: ${seconds}s`);

    if (failedScripts.length > 0) {
      console.log("⚠️ Script con errori:");
      for (const script of failedScripts) {
        console.log(`- ${script}`);
      }
    } else {
      console.log("✅ Tutta la pipeline è andata a buon fine.");
    }

    console.log("==================================================");
  } catch (error) {
    console.log(`\n❌ Errore generale pipeline: ${error.message}`);
  } finally {
    isRunning = false;
  }
}

console.log("EuroVisionLab Local Updater");
console.log(`Cartella progetto: ${rootDir}`);
console.log(`Intervallo: ogni ${UPDATE_INTERVAL_MINUTES} minuti`);
console.log("");
console.log("Per fermarlo: CTRL + C");
console.log("");

runPipeline();
setInterval(runPipeline, UPDATE_INTERVAL_MS);
