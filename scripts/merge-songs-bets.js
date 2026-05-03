const fs = require("fs");
const path = require("path");

const songsPath = path.join(__dirname, "..", "data", "songs.seed.json");
const betsPath = path.join(__dirname, "..", "data", "bets.seed.json");
const outputPath = path.join(__dirname, "..", "data", "model.base.json");

const songs = JSON.parse(fs.readFileSync(songsPath, "utf-8"));
const bets = JSON.parse(fs.readFileSync(betsPath, "utf-8"));

function normalizeCountry(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function impliedProbability(odds) {
  if (!odds || odds <= 1) return null;
  return 1 / odds;
}

function toPercent(value) {
  if (value === null || value === undefined) return null;
  return Math.round(value * 10000) / 100;
}

const betMap = new Map();

for (const bet of bets) {
  betMap.set(normalizeCountry(bet.country), bet);
}

const merged = songs.map((song) => {
  const bet = betMap.get(normalizeCountry(song.country));

  const impliedTop3 = impliedProbability(bet?.oddsTop3);
  const impliedTop5 = impliedProbability(bet?.oddsTop5);
  const impliedTop10 = impliedProbability(bet?.oddsTop10);

  return {
    id: song.id,
    country: song.country,
    artist: song.artist,
    song: song.song,
    label: song.label,

    originalScore: song.originalScore,
    scoreWithBookmakerJury: song.scoreWithBookmakerJury,
    finalRankWithJury: song.finalRankWithJury,

    oddsTop3: bet?.oddsTop3 ?? null,
    oddsTop5: bet?.oddsTop5 ?? null,
    oddsTop10: bet?.oddsTop10 ?? null,

    impliedTop3,
    impliedTop5,
    impliedTop10,

    impliedTop3Percent: toPercent(impliedTop3),
    impliedTop5Percent: toPercent(impliedTop5),
    impliedTop10Percent: toPercent(impliedTop10),
  };
});

fs.writeFileSync(outputPath, JSON.stringify(merged, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Canzoni totali: ${merged.length}`);
console.log(`Canzoni con quote: ${merged.filter((song) => song.oddsTop3).length}`);

console.table(
  merged
    .filter((song) => song.oddsTop3)
    .map((song) => ({
      country: song.country,
      artist: song.artist,
      oddsTop3: song.oddsTop3,
      impliedTop3: `${song.impliedTop3Percent}%`,
      oddsTop5: song.oddsTop5,
      impliedTop5: `${song.impliedTop5Percent}%`,
      oddsTop10: song.oddsTop10,
      impliedTop10: `${song.impliedTop10Percent}%`,
    }))
);