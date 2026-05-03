const fs = require("fs");
const path = require("path");

const latestPath = path.join(__dirname, "..", "data", "spotify.latest.json");
const outputPath = path.join(__dirname, "..", "data", "spotify.score.json");

const latest = JSON.parse(fs.readFileSync(latestPath, "utf-8"));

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

const popularityValues = latest
  .map((item) => item.popularity)
  .filter((value) => Number.isFinite(value) && value > 0);

const minPopularity = popularityValues.length ? Math.min(...popularityValues) : 0;
const maxPopularity = popularityValues.length ? Math.max(...popularityValues) : 0;

const scored = latest
  .map((item) => {
    const popularityScore = normalize(item.popularity, minPopularity, maxPopularity);

    return {
      country: item.country,
      spotifyTrackId: item.spotifyTrackId,
      spotifyUrl: item.spotifyUrl,
      verified: item.verified,
      fetchedAt: item.fetchedAt,

      name: item.name,
      artists: item.artists,
      album: item.album,
      releaseDate: item.releaseDate,
      popularity: item.popularity,

      components: {
        popularityScore: round(popularityScore),
      },

      spotifyScore: round(popularityScore),
    };
  })
  .sort((a, b) => b.spotifyScore - a.spotifyScore);

fs.writeFileSync(outputPath, JSON.stringify(scored, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Tracce elaborate: ${scored.length}`);
console.log(`Popularity minima: ${minPopularity}`);
console.log(`Popularity massima: ${maxPopularity}`);

console.table(
  scored.map((item) => ({
    country: item.country,
    spotifyScore: item.spotifyScore,
    popularity: item.popularity,
    track: item.name,
    artists: Array.isArray(item.artists) ? item.artists.join(", ") : "-",
  }))
);