const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");

const modelBasePath = path.join(rootDir, "data", "model.base.json");
const youtubeTrendsPath = path.join(rootDir, "data", "youtube.trends.json");
const youtubeLatestPath = path.join(rootDir, "data", "youtube.latest.json");
const spotifyLatestPath = path.join(rootDir, "data", "spotify.latest.json");
const jurySignalPath = path.join(rootDir, "data", "jury.signal.json");
const performanceScorePath = path.join(rootDir, "data", "performance.score.json");

const outputPath = path.join(rootDir, "data", "data-confidence.score.json");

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

function indexByCountry(rows) {
  const map = new Map();

  for (const row of rows || []) {
    const key = normalizeCountry(row.country);
    if (key) map.set(key, row);
  }

  return map;
}

function clamp(value, min = 0, max = 100) {
  return Math.max(min, Math.min(max, value));
}

function confidenceBand(score) {
  if (score >= 85) return "alta";
  if (score >= 70) return "media";
  return "debole";
}

const modelBase = readJson(modelBasePath);
const youtubeTrends = readJson(youtubeTrendsPath);
const youtubeLatest = readJson(youtubeLatestPath);
const spotifyLatest = readJson(spotifyLatestPath);
const jurySignal = readJson(jurySignalPath);
const performanceScores = readJson(performanceScorePath);

const youtubeTrendsByCountry = indexByCountry(youtubeTrends);
const youtubeLatestByCountry = indexByCountry(youtubeLatest);
const spotifyLatestByCountry = indexByCountry(spotifyLatest);
const jurySignalByCountry = indexByCountry(jurySignal);
const performanceByCountry = indexByCountry(performanceScores);

const rows = modelBase
  .filter((row) => row.country)
  .map((baseRow) => {
    const key = normalizeCountry(baseRow.country);

    const ytTrend = youtubeTrendsByCountry.get(key);
    const ytLatest = youtubeLatestByCountry.get(key);
    const spLatest = spotifyLatestByCountry.get(key);
    const jury = jurySignalByCountry.get(key);
      const performance = performanceByCountry.get(key);

    const snapshotsCount = Number(ytTrend?.snapshotsCount || 0);
    const hoursObserved = Number(ytTrend?.hoursObserved || 0);

    const hasYoutubeLatest = Boolean(ytLatest?.videoId && ytLatest?.viewCount !== null && ytLatest?.viewCount !== undefined);
    const hasSpotifyLatest = Boolean(spLatest?.spotifyTrackId && spLatest?.popularity !== null && spLatest?.popularity !== undefined);
    const hasJurySignal = Boolean(jury);
    const hasPerformanceScore = Boolean(
        performance &&
          performance.dataStatus !== "da_valutare" &&
          performance.confidenceBand !== "debole" &&
          Number(performance.performanceScore) >= 60
      );

    let score = 0;
    const warnings = [];

    // YouTube latest: dato base presente
    if (hasYoutubeLatest) {
      score += 20;
    } else {
      warnings.push("YouTube latest mancante");
    }

    // Storico YouTube: serve per velocity/growth affidabili
    if (snapshotsCount >= 10) {
      score += 25;
    } else if (snapshotsCount >= 3) {
      score += 15;
      warnings.push("storico YouTube ancora corto");
    } else if (snapshotsCount >= 1) {
      score += 7;
      warnings.push("storico YouTube quasi assente");
    } else {
      warnings.push("storico YouTube assente");
    }

    // Ore osservate: evita di premiare troppo dati appena inseriti
    if (hoursObserved >= 48) {
      score += 20;
    } else if (hoursObserved >= 12) {
      score += 12;
      warnings.push("ore osservate YouTube ancora poche");
    } else if (hoursObserved > 0) {
      score += 5;
      warnings.push("ore osservate YouTube molto poche");
    } else {
      warnings.push("ore osservate YouTube assenti");
    }

    // Spotify
    if (hasSpotifyLatest) {
      score += 20;
    } else {
      warnings.push("Spotify latest mancante");
    }

    // Jury signal
    if (hasJurySignal) {
      score += 10;
    } else {
      warnings.push("jury signal mancante");
    }

    // Performance score: utile, ma non deve distruggere tutto se manca
    if (hasPerformanceScore) {
      score += 5;
    } else {
      warnings.push("performance score mancante o debole");
    }

    score = clamp(Math.round(score));

    return {
      country: baseRow.country,
      artist: baseRow.artist || null,
      song: baseRow.song || null,

      dataConfidenceScore: score,
      confidenceBand: confidenceBand(score),

      components: {
        hasYoutubeLatest,
        youtubeSnapshots: snapshotsCount,
        youtubeHoursObserved: hoursObserved,
        hasSpotifyLatest,
        hasJurySignal,
        hasPerformanceScore,
      },

      warnings,
    };
  })
  .sort((a, b) => {
    if (a.dataConfidenceScore !== b.dataConfidenceScore) {
      return a.dataConfidenceScore - b.dataConfidenceScore;
    }
    return a.country.localeCompare(b.country, "it");
  });

fs.writeFileSync(outputPath, JSON.stringify(rows, null, 2), "utf8");

console.log(`Creato file: ${outputPath}`);
console.log(`Paesi elaborati: ${rows.length}`);

console.table(
  rows.map((row) => ({
    country: row.country,
    confidence: row.dataConfidenceScore,
    band: row.confidenceBand,
    ytSnapshots: row.components.youtubeSnapshots,
    ytHours: row.components.youtubeHoursObserved,
    ytLatest: row.components.hasYoutubeLatest,
    spotify: row.components.hasSpotifyLatest,
    performance: row.components.hasPerformanceScore,
    warnings: row.warnings.length,
  }))
);

const weakRows = rows.filter((row) => row.dataConfidenceScore < 70);

console.log("");
console.log(
  "Paesi con data confidence sotto 70:",
  weakRows.length ? weakRows.map((row) => row.country).join(", ") : "nessuno"
);
