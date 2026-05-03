const fs = require("fs");
const path = require("path");

const inputPath = path.join(__dirname, "..", "data", "model.base.json");

const songs = JSON.parse(fs.readFileSync(inputPath, "utf-8"));

const rows = songs
  .filter((song) => song.oddsTop3 || song.oddsTop5 || song.oddsTop10)
  .map((song) => ({
    paese: song.country,
    artista: song.artist,
    canzone: song.song,
    quotaTop3: song.oddsTop3 ?? "-",
    probImpTop3: song.impliedTop3Percent !== null ? `${song.impliedTop3Percent}%` : "-",
    quotaTop5: song.oddsTop5 ?? "-",
    probImpTop5: song.impliedTop5Percent !== null ? `${song.impliedTop5Percent}%` : "-",
    quotaTop10: song.oddsTop10 ?? "-",
    probImpTop10: song.impliedTop10Percent !== null ? `${song.impliedTop10Percent}%` : "-",
    punteggioFoglio: song.scoreWithBookmakerJury,
    rankingFoglio: song.finalRankWithJury ?? "-",
  }));

console.log("REPORT BASE - SOLO DATI REALI / MATEMATICI");
console.log("Nessuna previsione generata da questo script.");
console.log("Le probabilità implicite sono calcolate con: 1 / quota.\n");

console.table(rows);