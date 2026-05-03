const fs = require("fs");
const path = require("path");

const inputPath = path.join(__dirname, "..", "data", "songs.seed.json");
const outputPath = path.join(__dirname, "..", "data", "songs.with-odds.json");

const songs = JSON.parse(fs.readFileSync(inputPath, "utf-8"));

function impliedProbability(odds) {
  if (!odds || odds <= 0) return null;
  return 1 / odds;
}

function toPercent(value) {
  if (value === null || value === undefined) return null;
  return Math.round(value * 10000) / 100;
}

// Questa è una probabilità modello provvisoria.
// Per ora la ricaviamo dal punteggio con giuria bookmaker.
// Più avanti la sostituiremo con un modello vero.
function temporaryModelProbability(song, maxScore) {
  if (!song.scoreWithBookmakerJury || !maxScore) return null;

  const raw = song.scoreWithBookmakerJury / maxScore;

  // Evitiamo probabilità assurde tipo 100%.
  // Questo blocca il valore tra 5% e 85%.
  return Math.min(0.85, Math.max(0.05, raw * 0.75));
}

const maxScore = Math.max(
  ...songs.map((song) => song.scoreWithBookmakerJury || 0)
);

const enriched = songs.map((song) => {
  const sisalImplicitProbability = impliedProbability(song.sisalOdds);
  const snaiImplicitProbability = impliedProbability(song.snaiOdds);

  const modelProbability = temporaryModelProbability(song, maxScore);

  const edgeVsSisal =
    modelProbability !== null && sisalImplicitProbability !== null
      ? modelProbability - sisalImplicitProbability
      : null;

  const edgeVsSnai =
    modelProbability !== null && snaiImplicitProbability !== null
      ? modelProbability - snaiImplicitProbability
      : null;

  return {
    ...song,

    sisalImplicitProbability,
    snaiImplicitProbability,
    modelProbability,

    sisalImplicitPercent: toPercent(sisalImplicitProbability),
    snaiImplicitPercent: toPercent(snaiImplicitProbability),
    modelProbabilityPercent: toPercent(modelProbability),

    edgeVsSisal,
    edgeVsSnai,
    edgeVsSisalPercent: toPercent(edgeVsSisal),
    edgeVsSnaiPercent: toPercent(edgeVsSnai),
  };
});

fs.writeFileSync(outputPath, JSON.stringify(enriched, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Canzoni elaborate: ${enriched.length}`);

console.table(
  enriched
    .filter((song) => song.sisalOdds)
    .map((song) => ({
      country: song.country,
      artist: song.artist,
      sisalOdds: song.sisalOdds,
      sisalImplicit: `${song.sisalImplicitPercent}%`,
      model: `${song.modelProbabilityPercent}%`,
      edge: `${song.edgeVsSisalPercent}%`,
    }))
    .sort((a, b) => parseFloat(b.edge) - parseFloat(a.edge))
);