require("dotenv").config();

const fs = require("fs");
const path = require("path");

const songsPath = path.join(__dirname, "..", "data", "songs.seed.json");
const outputPath = path.join(__dirname, "..", "data", "youtube.search-results.json");

const apiKey = process.env.YOUTUBE_API_KEY;

if (!apiKey) {
  console.error("Errore: YOUTUBE_API_KEY mancante nel file .env");
  process.exit(1);
}

const songs = JSON.parse(fs.readFileSync(songsPath, "utf-8"));

const targetCountries = songs
  .map((song) => song.country)
  .filter(Boolean);

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function searchVideo(song) {
  const query = `${song.artist} ${song.song} Eurovision 2026 official`;

  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.searchParams.set("part", "snippet");
  url.searchParams.set("type", "video");
  url.searchParams.set("maxResults", "5");
  url.searchParams.set("q", query);
  url.searchParams.set("key", apiKey);

  const response = await fetch(url);

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`YouTube API error ${response.status}: ${text}`);
  }

  const data = await response.json();

  return {
    country: song.country,
    artist: song.artist,
    song: song.song,
    query,
    candidates: (data.items || []).map((item) => ({
      videoId: item.id?.videoId,
      title: item.snippet?.title,
      channelTitle: item.snippet?.channelTitle,
      publishedAt: item.snippet?.publishedAt,
      url: `https://www.youtube.com/watch?v=${item.id?.videoId}`,
    })),
  };
}

async function main() {
  const selectedSongs = songs.filter((song) => targetCountries.includes(song.country));

  const results = [];

  for (const song of selectedSongs) {
    console.log(`Cerco: ${song.country} - ${song.artist} - ${song.song}`);

    const result = await searchVideo(song);
    results.push(result);

    await sleep(250);
  }

  fs.writeFileSync(outputPath, JSON.stringify(results, null, 2), "utf-8");

  console.log(`\nCreato file: ${outputPath}`);
  console.log(`Ricerche completate: ${results.length}`);

  for (const result of results) {
    console.log("\n-----------------------------");
    console.log(`${result.country} — ${result.artist} — ${result.song}`);
    console.log(`Query: ${result.query}`);

    result.candidates.forEach((candidate, index) => {
      console.log(
        `${index + 1}. ${candidate.title} | ${candidate.channelTitle} | ${candidate.url}`
      );
    });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});