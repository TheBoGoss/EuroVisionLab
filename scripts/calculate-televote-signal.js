const fs = require("fs");
const path = require("path");

const youtubeScorePath = path.join(__dirname, "..", "data", "youtube.score.json");
const spotifyScorePath = path.join(__dirname, "..", "data", "spotify.score.json");
const outputPath = path.join(__dirname, "..", "data", "televote.signal.json");

const youtubeScores = JSON.parse(fs.readFileSync(youtubeScorePath, "utf-8"));
const spotifyScores = JSON.parse(fs.readFileSync(spotifyScorePath, "utf-8"));

function normalizeCountry(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function round(value, digits = 2) {
  if (value === null || value === undefined) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function normalize(value, min, max) {
  if (value === null || value === undefined) return 0;
  if (!Number.isFinite(value)) return 0;
  if (value <= 0) return 0;
  if (max === min) return 100;

  const result = ((value - min) / (max - min)) * 100;
  return Math.min(100, Math.max(0, result));
}

function getStats(items, getter) {
  const values = items
    .map(getter)
    .filter((value) => Number.isFinite(value) && value > 0);

  return {
    min: values.length ? Math.min(...values) : 0,
    max: values.length ? Math.max(...values) : 0,
  };
}

const spotifyMap = new Map();

for (const item of spotifyScores) {
  spotifyMap.set(normalizeCountry(item.country), item);
}

const combined = youtubeScores.map((youtube) => {
  const spotify = spotifyMap.get(normalizeCountry(youtube.country));

  return {
    country: youtube.country,

    youtubeScore: youtube.youtubeScore ?? 0,
    spotifyScore: spotify?.spotifyScore ?? 0,

    youtubeGrowthPercent: youtube.viewsGrowthPercent ?? 0,
    youtubeEngagementPercent: youtube.engagementRatePercent ?? 0,

    youtubeViews: youtube.viewCount ?? 0,
    spotifyPopularity: spotify?.popularity ?? null,
  };
});

const stats = {
  youtubeGrowthPercent: getStats(combined, (item) => item.youtubeGrowthPercent),
  youtubeEngagementPercent: getStats(combined, (item) => item.youtubeEngagementPercent),
};

const scored = combined
  .map((item) => {
    const growthComponent = normalize(
      item.youtubeGrowthPercent,
      stats.youtubeGrowthPercent.min,
      stats.youtubeGrowthPercent.max
    );

    const engagementComponent = normalize(
      item.youtubeEngagementPercent,
      stats.youtubeEngagementPercent.min,
      stats.youtubeEngagementPercent.max
    );

    const televoteSignalScore =
      item.youtubeScore * 0.45 +
      item.spotifyScore * 0.35 +
      growthComponent * 0.1 +
      engagementComponent * 0.1;

    return {
      ...item,

      components: {
        youtubeScoreComponent: round(item.youtubeScore),
        spotifyScoreComponent: round(item.spotifyScore),
        growthComponent: round(growthComponent),
        engagementComponent: round(engagementComponent),
      },

      televoteSignalScore: round(televoteSignalScore),
    };
  })
  .sort((a, b) => b.televoteSignalScore - a.televoteSignalScore);

fs.writeFileSync(outputPath, JSON.stringify(scored, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Paesi elaborati: ${scored.length}`);

console.table(
  scored.map((item) => ({
    country: item.country,
    televoteSignal: item.televoteSignalScore,
    youtube: item.components.youtubeScoreComponent,
    spotify: item.components.spotifyScoreComponent,
    growth: item.components.growthComponent,
    engagement: item.components.engagementComponent,
  }))
);