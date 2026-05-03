const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");

function readJson(file, fallback = []) {
  const filePath = path.join(rootDir, file);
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

function makeMap(rows) {
  const map = new Map();
  for (const row of rows || []) {
    const key = normalizeCountry(row.country);
    if (key) map.set(key, row);
  }
  return map;
}

function round(value, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return null;
  const factor = 10 ** digits;
  return Math.round(Number(value) * factor) / factor;
}

const performance = readJson("data/performance.seed.json");
const composite = readJson("data/composite.score.json");
const surprise = readJson("data/surprise.score.json");
const jury = readJson("data/jury.signal.json");
const televote = readJson("data/televote.signal.json");
const youtube = readJson("data/youtube.score.json");
const spotify = readJson("data/spotify.score.json");

const compositeMap = makeMap(composite);
const surpriseMap = makeMap(surprise);
const juryMap = makeMap(jury);
const televoteMap = makeMap(televote);
const youtubeMap = makeMap(youtube);
const spotifyMap = makeMap(spotify);

const rows = performance.map((row) => {
  const key = normalizeCountry(row.country);

  const c = compositeMap.get(key);
  const s = surpriseMap.get(key);
  const j = juryMap.get(key);
  const t = televoteMap.get(key);
  const y = youtubeMap.get(key);
  const sp = spotifyMap.get(key);

  const modelRank = c?.modelRank ?? 999;
  const surpriseRank = s?.surpriseRank ?? 999;

  let priority = 0;
  const reasons = [];

  if (modelRank <= 8) {
    priority += 35;
    reasons.push("alta classifica modello");
  }

  if (surpriseRank <= 8) {
    priority += 30;
    reasons.push("possibile sorpresa");
  }

  if ((j?.jurySignalScore ?? 0) >= 35) {
    priority += 15;
    reasons.push("segnale giuria rilevante");
  }

  if ((t?.televoteSignalScore ?? 0) >= 50) {
    priority += 15;
    reasons.push("segnale pubblico forte");
  }

  if ((y?.youtubeScore ?? 0) >= 45) {
    priority += 8;
    reasons.push("YouTube forte");
  }

  if ((sp?.spotifyScore ?? 0) >= 65) {
    priority += 8;
    reasons.push("Spotify forte");
  }

  if (row.dataStatus === "da_valutare") {
    priority += 10;
    reasons.push("performance ancora neutra");
  }

  return {
    country: row.country,
    priority,
    modelRank: c?.modelRank ?? "-",
    surpriseRank: s?.surpriseRank ?? "-",
    composite: round(c?.compositeScore),
    televote: round(t?.televoteSignalScore),
    jury: round(j?.jurySignalScore),
    youtube: round(y?.youtubeScore),
    spotify: round(sp?.spotifyScore),
    status: row.dataStatus,
    reasons: reasons.join(" | "),
  };
})
  .sort((a, b) => b.priority - a.priority);

console.log("");
console.log("PAESI DA VALUTARE PRIMA PER PERFORMANCE SCORE");
console.log("");

console.table(
  rows.slice(0, 18).map((row) => ({
    country: row.country,
    priority: row.priority,
    modelRank: row.modelRank,
    surpriseRank: row.surpriseRank,
    composite: row.composite,
    televote: row.televote,
    jury: row.jury,
    youtube: row.youtube,
    spotify: row.spotify,
    status: row.status,
    reasons: row.reasons,
  }))
);

console.log("");
console.log("Legenda veloce:");
console.log("- priority alta = paese da ascoltare/valutare prima");
console.log("- performance ancora neutra = non abbiamo ancora un vero giudizio live/manuale");
console.log("- questi valori NON modificano il modello: servono solo a decidere cosa compilare prima");
