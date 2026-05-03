require("dotenv").config();

const fs = require("fs");
const path = require("path");

const tracksPath = path.join(__dirname, "..", "data", "spotify-tracks.json");
const latestOutputPath = path.join(__dirname, "..", "data", "spotify.latest.json");
const historyOutputPath = path.join(__dirname, "..", "data", "spotify.history.json");

const clientId = process.env.SPOTIFY_CLIENT_ID;
const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

if (!clientId || !clientSecret) {
  console.error("Errore: SPOTIFY_CLIENT_ID o SPOTIFY_CLIENT_SECRET mancanti nel file .env");
  process.exit(1);
}

function readJsonIfExists(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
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

async function fetchTracks(token, ids) {
  const url = new URL("https://api.spotify.com/v1/tracks");
  url.searchParams.set("ids", ids.join(","));

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Errore Spotify tracks ${response.status}: ${text}`);
  }

  return response.json();
}

async function main() {
  const trackLinks = JSON.parse(fs.readFileSync(tracksPath, "utf-8"))
    .filter((item) => item.verified && item.spotifyTrackId);

  if (trackLinks.length === 0) {
    console.error("Nessuna traccia Spotify verificata trovata.");
    process.exit(1);
  }

  const token = await getSpotifyToken();
  const data = await fetchTracks(token, trackLinks.map((item) => item.spotifyTrackId));

  const fetchedAt = new Date().toISOString();

  const latest = trackLinks.map((link) => {
    const track = data.tracks.find((item) => item && item.id === link.spotifyTrackId);

    if (!track) {
      return {
        country: link.country,
        spotifyTrackId: link.spotifyTrackId,
        spotifyUrl: link.spotifyUrl,
        verified: link.verified,
        fetchedAt,
        error: "Traccia non trovata da Spotify",
      };
    }

    return {
      country: link.country,
      spotifyTrackId: link.spotifyTrackId,
      spotifyUrl: link.spotifyUrl,
      verified: link.verified,
      sourceNote: link.sourceNote || null,
      fetchedAt,

      name: track.name,
      artists: track.artists.map((artist) => artist.name),
      album: track.album?.name || null,
      releaseDate: track.album?.release_date || null,
      popularity: track.popularity,
      explicit: track.explicit,
      durationMs: track.duration_ms,
      previewUrl: track.preview_url || null,
    };
  });

  const previousHistory = readJsonIfExists(historyOutputPath, []);

  const newHistoryRows = latest.map((item) => ({
    country: item.country,
    spotifyTrackId: item.spotifyTrackId,
    fetchedAt: item.fetchedAt,
    popularity: item.popularity ?? null,
  }));

  const updatedHistory = [...previousHistory, ...newHistoryRows];

  fs.writeFileSync(latestOutputPath, JSON.stringify(latest, null, 2), "utf-8");
  fs.writeFileSync(historyOutputPath, JSON.stringify(updatedHistory, null, 2), "utf-8");

  console.log(`Creato/aggiornato file latest: ${latestOutputPath}`);
  console.log(`Creato/aggiornato file history: ${historyOutputPath}`);
  console.log(`Tracce latest salvate: ${latest.length}`);
  console.log(`Righe totali nello storico Spotify: ${updatedHistory.length}`);

  console.table(
    latest.map((item) => ({
      country: item.country,
      track: item.name,
      artists: Array.isArray(item.artists) ? item.artists.join(", ") : "-",
      popularity: item.popularity,
      releaseDate: item.releaseDate,
    }))
  );
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});