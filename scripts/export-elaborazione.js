const XLSX = require("xlsx");
const fs = require("fs");
const path = require("path");

const filePath = path.join(__dirname, "..", "data", "eurovision-2026.xlsx");
const outputPath = path.join(__dirname, "..", "data", "songs.seed.json");

const workbook = XLSX.readFile(filePath);
const sheet = workbook.Sheets["ELABORAZIONE"];

if (!sheet) {
  console.error("Errore: foglio ELABORAZIONE non trovato.");
  process.exit(1);
}

const rows = XLSX.utils.sheet_to_json(sheet, {
  defval: null,
});

const songs = rows
  .filter((row) => row["PAESE"] && row["ARTISTA"] && row["CANZONE"])
  .map((row, index) => {
    const sisal = Number(row["SISIAL"]);
    const snai = Number(row["SNAI"]);

    return {
      id: index + 1,
      label: row["CASA DISCOGRAFICA"],
      country: row["PAESE"],
      artist: row["ARTISTA"],
      song: String(row["CANZONE"]).replace(/[“”]/g, "").trim(),

      manualPrediction: row["previsione"],
      youtubeScore: Number(row["youtube"]) || 0,
      youtubeInteractionScore: Number(row["interazioni youtube"]) || 0,
      monthlySpotifyScore: Number(row["media mensile spotify"]) || 0,
      spotifyScore: Number(row["spotify"]) || 0,
      tiktokScore: Number(row["tiktok"]) || 0,
      bookmakerJuryScore: Number(row["giuria scommesse"]) || 0,
      performanceScore: Number(row["performance"]) || 0,
      forecastScore: Number(row["pronostici"]) || 0,

      sisalOdds: Number.isFinite(sisal) && sisal > 0 ? sisal : null,
      snaiOdds: Number.isFinite(snai) && snai > 0 ? snai : null,

      bookmakerAverageScore: Number(row["media scommesse"]) || 0,
      forecastAverageScore: Number(row["media pronostici"]) || 0,
      labelMultiplier: Number(row["APPARTENENZA"]) || 1,
      penaltyMultiplier: Number(row["PENALIZZAZIONE"]) || 1,

      originalScore: Number(row["PUNTEGGIO"]) || 0,
      scoreWithoutJury: Number(row["senza giuria"]) || null,
      scoreWithBookmakerJury: Number(row["con giuria scommesse"]) || 0,
      finalRankWithJury: Number(row["CON GIURIA"]) || null,
      range: row["range"] || null,
    };
  });

fs.writeFileSync(outputPath, JSON.stringify(songs, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Canzoni esportate: ${songs.length}`);

console.table(
  songs.slice(0, 10).map((song) => ({
    id: song.id,
    country: song.country,
    artist: song.artist,
    song: song.song,
    originalScore: song.originalScore,
    scoreWithBookmakerJury: song.scoreWithBookmakerJury,
    finalRankWithJury: song.finalRankWithJury,
  }))
);