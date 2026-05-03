require("dotenv").config();

const fs = require("fs");
const path = require("path");

const linksPath = path.join(__dirname, "..", "data", "video-links.json");
const latestOutputPath = path.join(__dirname, "..", "data", "youtube.latest.json");
const historyOutputPath = path.join(__dirname, "..", "data", "youtube.history.json");

const apiKey = process.env.YOUTUBE_API_KEY;

if (!apiKey) {
  console.error("Errore: YOUTUBE_API_KEY mancante nel file .env");
  process.exit(1);
}

const countries = JSON.parse(fs.readFileSync(linksPath, "utf-8"));

function extractYouTubeVideoId(urlOrId) {
  if (!urlOrId || typeof urlOrId !== "string") return null;

  const value = urlOrId.trim();

  // Accetta anche direttamente un videoId YouTube, es. V406FAGkhyQ
  if (/^[a-zA-Z0-9_-]{11}$/.test(value)) {
    return value;
  }

  try {
    const parsedUrl = new URL(value);

    if (parsedUrl.hostname.includes("youtu.be")) {
      return parsedUrl.pathname.replace("/", "").trim() || null;
    }

    if (parsedUrl.hostname.includes("youtube.com")) {
      return parsedUrl.searchParams.get("v");
    }

    return null;
  } catch {
    return null;
  }
}

function getVideoInput(video) {
  return video.youtubeUrl || video.url || video.videoUrl || video.videoId || null;
}

function buildYoutubeUrl(videoId) {
  return videoId ? `https://www.youtube.com/watch?v=${videoId}` : null;
}

function numberOrNull(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function calculateEngagementRate(likeCount, commentCount, viewCount) {
  if (!viewCount || viewCount <= 0) return null;
  return ((likeCount || 0) + (commentCount || 0)) / viewCount;
}

function round(value, digits = 6) {
  if (value === null || value === undefined) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function readJsonIfExists(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

async function fetchVideoStats(videoIds) {
  const url = new URL("https://www.googleapis.com/youtube/v3/videos");
  url.searchParams.set("part", "snippet,statistics,contentDetails");
  url.searchParams.set("id", videoIds.join(","));
  url.searchParams.set("key", apiKey);

  const response = await fetch(url);

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`YouTube API error ${response.status}: ${text}`);
  }

  return response.json();
}

function buildVideoList() {
  const videoLinks = [];

  for (const countryItem of countries) {
    const videos = Array.isArray(countryItem.videos) ? countryItem.videos : [];

    for (const video of videos) {
      const input = getVideoInput(video);
      const videoId = extractYouTubeVideoId(input);

      if (!videoId) continue;

      videoLinks.push({
        country: countryItem.country,
        videoId,
        youtubeUrl: video.youtubeUrl || buildYoutubeUrl(videoId),
        type: video.type || "unknown",
        sourceNote: video.sourceNote || null,
        verified: Boolean(video.verified),
      });
    }
  }

  return videoLinks;
}

async function main() {
  const videoLinks = buildVideoList();

  if (videoLinks.length === 0) {
    console.error("Nessun video valido trovato in data/video-links.json");
    process.exit(1);
  }

  const data = await fetchVideoStats(videoLinks.map((item) => item.videoId));

  const fetchedAt = new Date().toISOString();

  const latestSnapshots = videoLinks.map((link) => {
    const video = data.items.find((item) => item.id === link.videoId);

    if (!video) {
      return {
        country: link.country,
        videoId: link.videoId,
        youtubeUrl: link.youtubeUrl,
        type: link.type,
        sourceNote: link.sourceNote,
        verified: link.verified,
        fetchedAt,
        error: "Video non trovato dalla YouTube API",
      };
    }

    const viewCount = numberOrNull(video.statistics?.viewCount);
    const likeCount = numberOrNull(video.statistics?.likeCount);
    const commentCount = numberOrNull(video.statistics?.commentCount);
    const engagementRate = calculateEngagementRate(likeCount, commentCount, viewCount);

    return {
      country: link.country,
      videoId: link.videoId,
      youtubeUrl: link.youtubeUrl,
      type: link.type,
      sourceNote: link.sourceNote,
      verified: link.verified,
      fetchedAt,

      title: video.snippet?.title || null,
      channelTitle: video.snippet?.channelTitle || null,
      publishedAt: video.snippet?.publishedAt || null,

      viewCount,
      likeCount,
      commentCount,
      engagementRate,
      engagementRatePercent: engagementRate === null ? null : round(engagementRate * 100, 4),
    };
  });

  const previousHistory = readJsonIfExists(historyOutputPath, []);

  const newHistoryRows = latestSnapshots.map((snapshot) => ({
    country: snapshot.country,
    videoId: snapshot.videoId,
    type: snapshot.type,
    verified: snapshot.verified,
    fetchedAt: snapshot.fetchedAt,
    viewCount: snapshot.viewCount ?? null,
    likeCount: snapshot.likeCount ?? null,
    commentCount: snapshot.commentCount ?? null,
    engagementRate: snapshot.engagementRate ?? null,
    engagementRatePercent: snapshot.engagementRatePercent ?? null,
  }));

  const updatedHistory = [...previousHistory, ...newHistoryRows];

  fs.writeFileSync(latestOutputPath, JSON.stringify(latestSnapshots, null, 2), "utf-8");
  fs.writeFileSync(historyOutputPath, JSON.stringify(updatedHistory, null, 2), "utf-8");

  console.log(`Creato/aggiornato file latest: ${latestOutputPath}`);
  console.log(`Creato/aggiornato file history: ${historyOutputPath}`);
  console.log(`Video latest salvati: ${latestSnapshots.length}`);
  console.log(`Righe totali nello storico: ${updatedHistory.length}`);

  console.table(
    latestSnapshots.map((item) => ({
      country: item.country,
      type: item.type,
      verified: item.verified,
      views: item.viewCount,
      likes: item.likeCount,
      comments: item.commentCount,
      engagementPercent: item.engagementRatePercent,
      channel: item.channelTitle,
    }))
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});