const fs = require("fs");
const path = require("path");

const latestPath = path.join(__dirname, "..", "data", "youtube.latest.json");
const trendsPath = path.join(__dirname, "..", "data", "youtube.trends.json");
const outputPath = path.join(__dirname, "..", "data", "youtube.score.json");

const latest = JSON.parse(fs.readFileSync(latestPath, "utf-8"));
const trends = JSON.parse(fs.readFileSync(trendsPath, "utf-8"));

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

const trendMap = new Map();

for (const trend of trends) {
  trendMap.set(normalizeCountry(trend.country), trend);
}

const combined = latest.map((item) => {
  const trend = trendMap.get(normalizeCountry(item.country));

  return {
    country: item.country,
    videoId: item.videoId,
    type: item.type,
    verified: item.verified,
    title: item.title,
    channelTitle: item.channelTitle,

    viewCount: item.viewCount ?? 0,
    likeCount: item.likeCount ?? 0,
    commentCount: item.commentCount ?? 0,
    engagementRatePercent: item.engagementRatePercent ?? 0,

    viewsPerHour: trend?.viewsPerHour ?? 0,
    viewsGrowthPercent: trend?.viewsGrowthPercent ?? 0,
    viewsGained: trend?.viewsGained ?? 0,
    likesGained: trend?.likesGained ?? 0,
    commentsGained: trend?.commentsGained ?? 0,
    snapshotsCount: trend?.snapshotsCount ?? 1,
    hoursObserved: trend?.hoursObserved ?? 0,
  };
});

const stats = {
  viewCount: getStats(combined, (item) => item.viewCount),
  viewsPerHour: getStats(combined, (item) => item.viewsPerHour),
  viewsGrowthPercent: getStats(combined, (item) => item.viewsGrowthPercent),
  engagementRatePercent: getStats(combined, (item) => item.engagementRatePercent),
};

const scored = combined.map((item) => {
  const viewsScore = normalize(item.viewCount, stats.viewCount.min, stats.viewCount.max);
  const velocityScore = normalize(item.viewsPerHour, stats.viewsPerHour.min, stats.viewsPerHour.max);
  const growthScore = normalize(item.viewsGrowthPercent, stats.viewsGrowthPercent.min, stats.viewsGrowthPercent.max);
  const engagementScore = normalize(item.engagementRatePercent, stats.engagementRatePercent.min, stats.engagementRatePercent.max);

  const youtubeScore =
    viewsScore * 0.3 +
    velocityScore * 0.3 +
    growthScore * 0.2 +
    engagementScore * 0.2;

  return {
    ...item,

    components: {
      viewsScore: round(viewsScore),
      velocityScore: round(velocityScore),
      growthScore: round(growthScore),
      engagementScore: round(engagementScore),
    },

    youtubeScore: round(youtubeScore),
  };
});

scored.sort((a, b) => b.youtubeScore - a.youtubeScore);

fs.writeFileSync(outputPath, JSON.stringify(scored, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Video elaborati: ${scored.length}`);

console.table(
  scored.map((item) => ({
    country: item.country,
    youtubeScore: item.youtubeScore,
    viewsScore: item.components.viewsScore,
    velocityScore: item.components.velocityScore,
    growthScore: item.components.growthScore,
    engagementScore: item.components.engagementScore,
    views: item.viewCount,
    viewsPerHour: item.viewsPerHour,
    growthPercent: item.viewsGrowthPercent,
    engagement: item.engagementRatePercent,
  }))
);