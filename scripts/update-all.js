const { execSync } = require("child_process");
const path = require("path");
const fs = require("fs");

const rootDir = path.join(__dirname, "..");

function run(command) {
  console.log(`\n> ${command}`);
  execSync(command, {
    cwd: rootDir,
    stdio: "inherit",
  });
}

function copyFile(source, destination) {
  const sourcePath = path.join(rootDir, source);
  const destinationPath = path.join(rootDir, destination);

  fs.copyFileSync(sourcePath, destinationPath);
  console.log(`Copiato: ${source} -> ${destination}`);
}

console.log("Aggiornamento EuroVisionLab");

run("node scripts/update-youtube.js");
run("node scripts/calculate-youtube-trends.js");
run("node scripts/calculate-youtube-score.js");

run("node scripts/update-spotify.js");
run("node scripts/calculate-spotify-score.js");

run("node scripts/calculate-label-score.js");
run("node scripts/calculate-televote-signal.js");

run("node scripts/calculate-jury-odds-score.js");
run("node scripts/calculate-jury-signal.js");

run("node scripts/calculate-composite-score.js");
run("node scripts/calculate-model-probabilities.js");
run("node scripts/calculate-value-bets.js");

run("node scripts/validate-country-coverage.js");

copyFile("data/youtube.latest.json", "frontend/public/data/youtube.latest.json");
copyFile("data/youtube.trends.json", "frontend/public/data/youtube.trends.json");
copyFile("data/youtube.score.json", "frontend/public/data/youtube.score.json");

copyFile("data/spotify.latest.json", "frontend/public/data/spotify.latest.json");
copyFile("data/spotify.score.json", "frontend/public/data/spotify.score.json");

copyFile("data/label.score.json", "frontend/public/data/label.score.json");
copyFile("data/televote.signal.json", "frontend/public/data/televote.signal.json");

copyFile("data/jury-odds.score.json", "frontend/public/data/jury-odds.score.json");
copyFile("data/jury.signal.json", "frontend/public/data/jury.signal.json");

copyFile("data/composite.score.json", "frontend/public/data/composite.score.json");
copyFile("data/model.probabilities.json", "frontend/public/data/model.probabilities.json");
copyFile("data/value.bets.json", "frontend/public/data/value.bets.json");

copyFile("data/coverage.report.json", "frontend/public/data/coverage.report.json");

console.log("\nAggiornamento completato.");