const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");

const songsPath = path.join(rootDir, "data", "songs.seed.json");
const historyPath = path.join(rootDir, "data", "backtest.history.seed.json");
const outputPath = path.join(rootDir, "data", "country-history.score.json");

function readJson(filePath, fallback = []) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function normalizeCountry(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

const countryAliases = new Map([
  ["ITALIA", "ITALY"],
  ["SVEZIA", "SWEDEN"],
  ["FINLANDIA", "FINLAND"],
  ["FRANCIA", "FRANCE"],
  ["GERMANIA", "GERMANY"],
  ["SVIZZERA", "SWITZERLAND"],
  ["GRAN BRETAGNA", "UNITED KINGDOM"],
  ["REGNO UNITO", "UNITED KINGDOM"],
  ["UCRAINA", "UKRAINE"],
  ["GRECIA", "GREECE"],
  ["CIPRO", "CYPRUS"],
  ["REP CECA", "CZECHIA"],
  ["CECHIA", "CZECHIA"],
  ["CROAZIA", "CROATIA"],
  ["POLONIA", "POLAND"],
  ["AUSTRIA", "AUSTRIA"],
  ["ESTONIA", "ESTONIA"],
  ["LETTONIA", "LATVIA"],
  ["LITUANIA", "LITHUANIA"],
  ["NORVEGIA", "NORWAY"],
  ["PORTOGALLO", "PORTUGAL"],
  ["SPAGNA", "SPAIN"],
  ["ISRAELE", "ISRAEL"],
  ["DANIMARCA", "DENMARK"],
  ["MALTA", "MALTA"],
  ["ALBANIA", "ALBANIA"],
  ["ARMENIA", "ARMENIA"],
  ["AZERBAIJAN", "AZERBAIJAN"],
  ["BELGIO", "BELGIUM"],
  ["BULGARIA", "BULGARIA"],
  ["GEORGIA", "GEORGIA"],
  ["LUSSEMBURGO", "LUXEMBOURG"],
  ["MOLDOVA", "MOLDOVA"],
  ["MONTENEGRO", "MONTENEGRO"],
  ["ROMANIA", "ROMANIA"],
  ["SAN MARINO", "SAN MARINO"],
  ["SERBIA", "SERBIA"],
]);

function canonicalCountry(value) {
  const key = normalizeCountry(value);
  return countryAliases.get(key) || key;
}

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function historyBand(score) {
  if (score >= 75) return "storico_forte";
  if (score >= 55) return "storico_buono";
  if (score >= 35) return "storico_medio";
  return "storico_debole";
}

const songs = readJson(songsPath);
const history = readJson(historyPath).filter((row) => row.status === "reale");

const historyByCountry = new Map();

for (const row of history) {
  const key = canonicalCountry(row.country);
  if (!historyByCountry.has(key)) historyByCountry.set(key, []);
  historyByCountry.get(key).push(row);
}

const output = songs
  .filter((song) => song.country)
  .map((song) => {
    const key = canonicalCountry(song.country);
    const rows = historyByCountry.get(key) || [];

    const appearances = rows.length;
    const top3Count = rows.filter((row) => row.finalRank <= 3).length;
    const top5Count = rows.filter((row) => row.finalRank <= 5).length;
    const top10Count = rows.filter((row) => row.finalRank <= 10).length;

    const bestRank = rows.length
      ? Math.min(...rows.map((row) => Number(row.finalRank)))
      : null;

    const averageRank = rows.length
      ? rows.reduce((sum, row) => sum + Number(row.finalRank), 0) / rows.length
      : null;

    const averagePoints = rows.length
      ? rows.reduce((sum, row) => sum + Number(row.finalPoints || 0), 0) / rows.length
      : null;

    let score = 20;
    const reasons = [];

    if (appearances >= 3) {
      score += 18;
      reasons.push("presente in tutte le ultime 3 finali");
    } else if (appearances === 2) {
      score += 12;
      reasons.push("presente in 2 delle ultime 3 finali");
    } else if (appearances === 1) {
      score += 6;
      reasons.push("presente in 1 delle ultime 3 finali");
    } else {
      reasons.push("nessun dato storico recente nel dataset");
    }

    if (top3Count >= 2) {
      score += 24;
      reasons.push("top 3 ricorrente");
    } else if (top3Count === 1) {
      score += 14;
      reasons.push("almeno una top 3 recente");
    }

    if (top5Count >= 2) {
      score += 18;
      reasons.push("top 5 ricorrente");
    } else if (top5Count === 1) {
      score += 10;
      reasons.push("almeno una top 5 recente");
    }

    if (top10Count >= 3) {
      score += 18;
      reasons.push("sempre top 10 nel triennio");
    } else if (top10Count === 2) {
      score += 12;
      reasons.push("due top 10 recenti");
    } else if (top10Count === 1) {
      score += 6;
      reasons.push("una top 10 recente");
    }

    if (averageRank !== null && averageRank <= 6) {
      score += 12;
      reasons.push("media piazzamento molto alta");
    } else if (averageRank !== null && averageRank <= 12) {
      score += 7;
      reasons.push("media piazzamento buona");
    }

    score = clamp(score);

    return {
      country: song.country,
      artist: song.artist,
      song: song.song,
      historyScore: round(score),
      historyBand: historyBand(score),
      appearances,
      bestRank,
      averageRank: averageRank === null ? null : round(averageRank),
      averagePoints: averagePoints === null ? null : round(averagePoints),
      top3Count,
      top5Count,
      top10Count,
      years: rows.map((row) => row.year).sort((a, b) => b - a),
      reasons,
    };
  })
  .sort((a, b) => b.historyScore - a.historyScore);

fs.writeFileSync(outputPath, JSON.stringify(output, null, 2), "utf8");

console.log("Creato file:", outputPath);
console.log("Paesi elaborati:", output.length);
console.table(
  output.map((row) => ({
    country: row.country,
    history: row.historyScore,
    band: row.historyBand,
    apps: row.appearances,
    best: row.bestRank ?? "-",
    avgRank: row.averageRank ?? "-",
    top3: row.top3Count,
    top5: row.top5Count,
    top10: row.top10Count,
    reasons: row.reasons.join(" | "),
  }))
);
