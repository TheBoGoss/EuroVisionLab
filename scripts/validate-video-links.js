const fs = require("fs");
const path = require("path");

const inputPath = path.join(__dirname, "..", "data", "video-links.json");

const countries = JSON.parse(fs.readFileSync(inputPath, "utf-8"));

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

const rows = [];

for (const item of countries) {
  const videos = Array.isArray(item.videos) ? item.videos : [];

  if (videos.length === 0) {
    rows.push({
      country: item.country,
      type: "-",
      verified: false,
      videoId: "-",
      status: "Nessun video",
    });
    continue;
  }

  for (const video of videos) {
    const input = getVideoInput(video);
    const videoId = extractYouTubeVideoId(input);

    rows.push({
      country: item.country,
      type: video.type || "-",
      verified: Boolean(video.verified),
      videoId: videoId || "-",
      status: input
        ? videoId
          ? "OK"
          : "URL/videoId non valido"
        : "Manca URL/videoId",
    });
  }
}

console.log("Controllo link YouTube multi-video");
console.table(rows);

const invalid = rows.filter((row) => row.status !== "OK");

if (invalid.length > 0) {
  console.log(`\nLink da sistemare: ${invalid.length}`);
} else {
  console.log("\nTutti i link sono validi.");
}