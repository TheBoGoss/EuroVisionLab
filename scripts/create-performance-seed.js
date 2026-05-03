const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");
const songsPath = path.join(rootDir, "data", "songs.seed.json");
const outputPath = path.join(rootDir, "data", "performance.seed.json");

const songs = JSON.parse(fs.readFileSync(songsPath, "utf-8"));

function getDefaultProfile(song) {
  return {
    country: song.country,
    artist: song.artist ?? null,
    song: song.song ?? null,

    /*
      Scala 0-100.

      vocalScore:
      Quanto sembra forte/solida la resa vocale.

      stagingScore:
      Quanto può funzionare la messa in scena.

      songCraftScore:
      Qualità percepita del brano: scrittura, produzione, struttura.

      juryAppealScore:
      Quanto sembra adatta al gusto giuria.

      liveRiskScore:
      Rischio che live renda peggio.
      0 = rischio bassissimo.
      100 = rischio altissimo.

      note:
      Campo libero per spiegare perché hai dato quei valori.
    */

    vocalScore: 50,
    stagingScore: 50,
    songCraftScore: 50,
    juryAppealScore: 50,
    liveRiskScore: 35,

    dataStatus: "da_valutare",
    note: "Valori neutri iniziali: da rifinire manualmente dopo ascolto/performance."
  };
}

const existing = fs.existsSync(outputPath)
  ? JSON.parse(fs.readFileSync(outputPath, "utf-8"))
  : [];

const existingMap = new Map(
  existing.map((row) => [String(row.country || "").toUpperCase(), row])
);

const rows = songs
  .filter((song) => song.country)
  .map((song) => {
    const key = String(song.country || "").toUpperCase();
    return existingMap.get(key) ?? getDefaultProfile(song);
  });

fs.writeFileSync(outputPath, JSON.stringify(rows, null, 2), "utf-8");

console.log(`Creato/aggiornato file: ${outputPath}`);
console.log(`Paesi elaborati: ${rows.length}`);
console.table(
  rows.map((row) => ({
    country: row.country,
    vocal: row.vocalScore,
    staging: row.stagingScore,
    song: row.songCraftScore,
    jury: row.juryAppealScore,
    risk: row.liveRiskScore,
    status: row.dataStatus,
  }))
);
