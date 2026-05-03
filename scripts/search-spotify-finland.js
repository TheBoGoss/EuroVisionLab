require("dotenv").config();

const clientId = process.env.SPOTIFY_CLIENT_ID;
const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

if (!clientId || !clientSecret) {
  console.error("Credenziali Spotify mancanti.");
  process.exit(1);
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

  const data = await response.json();
  return data.access_token;
}

async function search(token, query) {
  const url = new URL("https://api.spotify.com/v1/search");
  url.searchParams.set("q", query);
  url.searchParams.set("type", "track");
  url.searchParams.set("limit", "10");

  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });

  const data = await response.json();

  console.log("\nQUERY:", query);

  for (const track of data.tracks?.items || []) {
    console.log(
      `${track.name} | ${track.artists.map((a) => a.name).join(", ")} | popularity ${track.popularity} | ${track.external_urls.spotify}`
    );
  }
}

async function main() {
  const token = await getSpotifyToken();

  await search(token, "Liekinheitin");
  await search(token, "Linda Lampenius Pete Parkkonen Liekinheitin");
  await search(token, "Linda Lampenius Liekinheitin");
  await search(token, "Pete Parkkonen Liekinheitin");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});