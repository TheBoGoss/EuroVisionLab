require("dotenv").config();

const fs = require("fs");
const path = require("path");

const songsPath = path.join(__dirname, "..", "data", "songs.seed.json");
const outputPath = path.join(__dirname, "..", "data", "spotify.search-results.json");

const clientId = process.env.SPOTIFY_CLIENT_ID;
const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

if (!clientId || !clientSecret) {
  console.error("Errore: SPOTIFY_CLIENT_ID o SPOTIFY_CLIENT_SECRET mancanti nel file .env");
  process.exit(1);
}

const songs = JSON.parse(fs.readFileSync(songsPath, "utf-8"));

const targetCountries = songs
  .map((song) => song.country)
  .filter(Boolean);

function cleanText(value) {
  return String(value || "")
    .replace(/[“”"]/g, "")
    .trim();
}

async function getSpotifyToken() {
  const credentials = Buffer.from(`${clientId}:${clientSecret}`).toString("base64");

  const response = await fetch("https://accounts.spotify.com/api/token", {
    method: "POST",
    headers: {
      Authorization: `Basic ${credentials}`,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Errore token Spotify ${response.status}: ${text}`);
  }

  const data = await response.json();
  return data.access_token;
}

async function searchTrack(token, song) {
  const artist = cleanText(song.artist);
  const title = cleanText(song.song);

  const query = `track:${title} artist:${artist}`;

  const url = new URL("https://api.spotify.com/v1/search");
  url.searchParams.set("q", query);
  url.searchParams.set("type", "track");
  url.searchParams.set("limit", "5");

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Errore ricerca Spotify ${response.status}: ${text}`);
  }

  const data = await response.json();

  return {
    country: song.country,
    artist: song.artist,
    song: cleanText(song.song),
    query,
    candidates: (data.tracks?.items || []).map((track) => ({
      spotifyTrackId: track.id,
      name: track.name,
      artists: track.artists.map((artist) => artist.name).join(", "),
      album: track.album?.name,
      releaseDate: track.album?.release_date,
      popularity: track.popularity,
      explicit: track.explicit,
      url: track.external_urls?.spotify,
    })),
  };
}

async function main() {
  const selectedSongs = songs.filter((song) => targetCountries.includes(song.country));
  const token = await getSpotifyToken();

  const results = [];

  for (const song of selectedSongs) {
    console.log(`Cerco: ${song.country} - ${song.artist} - ${song.song}`);
    const result = await searchTrack(token, song);
    results.push(result);
  }

  fs.writeFileSync(outputPath, JSON.stringify(results, null, 2), "utf-8");

  console.log(`\nCreato file: ${outputPath}`);
  console.log(`Ricerche completate: ${results.length}`);

  for (const result of results) {
    console.log("\n-----------------------------");
    console.log(`${result.country} — ${result.artist} — ${result.song}`);
    console.log(`Query: ${result.query}`);

    if (result.candidates.length === 0) {
      console.log("Nessun risultato trovato.");
      continue;
    }

    result.candidates.forEach((candidate, index) => {
      console.log(
        `${index + 1}. ${candidate.name} | ${candidate.artists} | popularity ${candidate.popularity} | ${candidate.url}`
      );
    });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});