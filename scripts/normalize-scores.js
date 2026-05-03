const fs = require("fs");
const path = require("path");

const inputPath = path.join(__dirname, "..", "data", "songs.seed.json");
const outputPath = path.join(__dirname, "..", "data", "songs.normalized.json");

const songs = JSON.parse(fs.readFileSync(inputPath, "utf-8"));

const metricsToNormalize = [
  "youtubeScore",
  "youtubeInteractionScore",
  "monthlySpotifyScore",
  "spotifyScore",
  "tiktokScore",
  "bookmakerJuryScore",
  "performanceScore",
  "forecastScore",
  "bookmakerAverageScore",
  "forecastAverageScore",
];

function normalizeMetric(value, min, max) {
  if (value === null || value === undefined) return null;
  if (!Number.isFinite(value)) return null;

  // 0 nel foglio significa "dato assente o nullo": lo teniamo a 0.
  if (value <= 0) return 0;

  if (max === min) return 100;

  const normalized = ((value - min) / (max - min)) * 100;

  // Blocco di sicurezza: mai sotto 0, mai sopra 100.
  return Math.min(100, Math.max(0, normalized));
}

function round2(value) {
  if (value === null || value === undefined) return null;
  return Math.round(value * 100) / 100;
}

const metricStats = {};

for (const metric of metricsToNormalize) {
  const values = songs
    .map((song) => song[metric])
    .filter((value) => Number.isFinite(value) && value > 0);

  metricStats[metric] = {
    minPositive: values.length ? Math.min(...values) : null,
    maxPositive: values.length ? Math.max(...values) : null,
  };
}

const normalizedSongs = songs.map((song) => {
  const normalized = {};

  for (const metric of metricsToNormalize) {
    const stats = metricStats[metric];

    normalized[`${metric}Normalized`] =
      stats.minPositive !== null && stats.maxPositive !== null
        ? round2(normalizeMetric(song[metric], stats.minPositive, stats.maxPositive))
        : null;
  }

  return {
    ...song,
    normalized,
  };
});

fs.writeFileSync(outputPath, JSON.stringify(normalizedSongs, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Canzoni normalizzate: ${normalizedSongs.length}`);

console.log("\nMetriche normalizzate:");
console.table(
  Object.entries(metricStats).map(([metric, stats]) => ({
    metrica: metric,
    minimo_positivo: stats.minPositive,
    massimo_positivo: stats.maxPositive,
  }))
);

console.log("\nPrime 10 canzoni:");
console.table(
  normalizedSongs.slice(0, 10).map((song) => ({
    paese: song.country,
    artista: song.artist,
    youtube: song.youtubeScore,
    youtubeNorm: song.normalized.youtubeScoreNormalized,
    spotify: song.spotifyScore,
    spotifyNorm: song.normalized.spotifyScoreNormalized,
    tiktok: song.tiktokScore,
    tiktokNorm: song.normalized.tiktokScoreNormalized,
    interazioni: song.youtubeInteractionScore,
    interazioniNorm: song.normalized.youtubeInteractionScoreNormalized,
  }))
);