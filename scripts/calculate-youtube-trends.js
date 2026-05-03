const fs = require("fs");
const path = require("path");

const historyPath = path.join(__dirname, "..", "data", "youtube.history.json");
const outputPath = path.join(__dirname, "..", "data", "youtube.trends.json");

const history = JSON.parse(fs.readFileSync(historyPath, "utf-8"));

function round(value, digits = 2) {
  if (value === null || value === undefined) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function hoursBetween(dateA, dateB) {
  const diffMs = new Date(dateB).getTime() - new Date(dateA).getTime();
  return diffMs / 1000 / 60 / 60;
}

function inferType(row) {
  if (row.type) return row.type;

  // Compatibilità con le prime righe dello storico create prima del formato multi-video.
  if (row.country === "Danimarca") return "eurovision_national_final";

  return "eurovision_official";
}

function keyFor(row) {
  return `${row.country}__${row.videoId}__${inferType(row)}`;
}

const grouped = new Map();

for (const row of history) {
  const normalizedRow = {
    ...row,
    type: inferType(row),
    verified: row.verified ?? true,
  };

  const key = keyFor(normalizedRow);

  if (!grouped.has(key)) {
    grouped.set(key, []);
  }

  grouped.get(key).push(normalizedRow);
}

const trends = [];

for (const rows of grouped.values()) {
  const sorted = [...rows].sort(
    (a, b) => new Date(a.fetchedAt).getTime() - new Date(b.fetchedAt).getTime()
  );

  const first = sorted[0];
  const latest = sorted[sorted.length - 1];

  const hours = hoursBetween(first.fetchedAt, latest.fetchedAt);

  const viewsGained =
    latest.viewCount !== null && first.viewCount !== null
      ? latest.viewCount - first.viewCount
      : null;

  const likesGained =
    latest.likeCount !== null && first.likeCount !== null
      ? latest.likeCount - first.likeCount
      : null;

  const commentsGained =
    latest.commentCount !== null && first.commentCount !== null
      ? latest.commentCount - first.commentCount
      : null;

  const viewsGrowthPercent =
    first.viewCount && viewsGained !== null
      ? (viewsGained / first.viewCount) * 100
      : null;

  const viewsPerHour =
    hours > 0 && viewsGained !== null
      ? viewsGained / hours
      : null;

  trends.push({
    country: latest.country,
    videoId: latest.videoId,
    type: latest.type,
    verified: latest.verified,

    firstFetchedAt: first.fetchedAt,
    latestFetchedAt: latest.fetchedAt,
    snapshotsCount: sorted.length,
    hoursObserved: round(hours, 2),

    firstViews: first.viewCount,
    latestViews: latest.viewCount,
    viewsGained,
    viewsGrowthPercent: round(viewsGrowthPercent, 4),
    viewsPerHour: round(viewsPerHour, 2),

    firstLikes: first.likeCount,
    latestLikes: latest.likeCount,
    likesGained,

    firstComments: first.commentCount,
    latestComments: latest.commentCount,
    commentsGained,

    latestEngagementPercent: latest.engagementRatePercent,
  });
}

trends.sort((a, b) => (b.viewsPerHour || 0) - (a.viewsPerHour || 0));

fs.writeFileSync(outputPath, JSON.stringify(trends, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Trend calcolati: ${trends.length}`);

console.table(
  trends.map((item) => ({
    country: item.country,
    type: item.type,
    snapshots: item.snapshotsCount,
    hours: item.hoursObserved,
    viewsGained: item.viewsGained,
    viewsPerHour: item.viewsPerHour,
    growthPercent: `${item.viewsGrowthPercent}%`,
    likesGained: item.likesGained,
    commentsGained: item.commentsGained,
  }))
);