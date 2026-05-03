const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");

const songsPath = path.join(rootDir, "data", "songs.seed.json");
const juryOddsScorePath = path.join(rootDir, "data", "jury-odds.score.json");
const labelScorePath = path.join(rootDir, "data", "label.score.json");
const performanceScorePath = path.join(rootDir, "data", "performance.score.json");
const outputPath = path.join(rootDir, "data", "jury.signal.json");

function readJsonIfExists(filePath, fallback = []) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

function normalizeCountry(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ");
}

function round(value, digits = 2) {
  if (value === null || value === undefined) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function clamp(value, min = 0, max = 100) {
  const n = Number(value);
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}

function makeCountryMap(rows) {
  const map = new Map();

  for (const row of rows || []) {
    const key = normalizeCountry(row.country);
    if (!key) continue;
    map.set(key, row);
  }

  return map;
}

function bookmakerJuryScoreFromRank(row) {
  /*
    Segnale "foglio/amico" più morbido.

    Prima usa scoreWithBookmakerJury, perché contiene informazione anche nella
    seconda metà della lista. Prima invece usavamo solo finalRankWithJury e dal
    10° posto in poi diventava tutto 0: questo schiacciava troppo le possibili sorprese.

    Se scoreWithBookmakerJury manca, usa il rank come fallback.
  */

  const sheetScore = Number(row?.scoreWithBookmakerJury);

  if (Number.isFinite(sheetScore) && sheetScore > 0) {
    /*
      Scala morbida:
      - sotto 0 resta 0
      - sopra 75 viene trattato come segnale fortissimo
      - i punteggi piccoli non vengono azzerati, quindi la seconda parte resta leggibile
    */
    return clamp((sheetScore / 75) * 100);
  }

  const rank = Number(row?.finalRankWithJury);

  if (!Number.isFinite(rank) || rank <= 0) return 8;

  /*
    Fallback morbido sul rank:
    1° = molto forte, ma dal 10° in poi non azzera totalmente.
  */
  return clamp(100 - (rank - 1) * 7, 8, 100);
}

function performanceWeightByStatus(performance) {
  /*
    Se il dato performance è ancora neutro/da valutare, non deve pesare troppo.
    Se è verificato manualmente, può pesare davvero.
  */

  if (!performance) return 0;

  if (performance.dataStatus === "verificato") return 0.25;
  if (performance.dataStatus === "stimato") return 0.16;

  return 0.08;
}

const songs = readJsonIfExists(songsPath);
const juryOddsScores = readJsonIfExists(juryOddsScorePath);
const labelScores = readJsonIfExists(labelScorePath);
const performanceScores = readJsonIfExists(performanceScorePath);

const juryOddsMap = makeCountryMap(juryOddsScores);
const labelMap = makeCountryMap(labelScores);
const performanceMap = makeCountryMap(performanceScores);

const scored = songs
  .filter((song) => song.country)
  .map((song) => {
    const key = normalizeCountry(song.country);

    const juryOdds = juryOddsMap.get(key);
    const label = labelMap.get(key);
    const performance = performanceMap.get(key);

    const juryOddsComponent = clamp(juryOdds?.juryOddsScore ?? 0);
    const labelComponent = clamp(label?.labelScore ?? 50);
    const bookmakerJuryComponent = clamp(bookmakerJuryScoreFromRank(song));
    const performanceComponent = clamp(performance?.performanceScore ?? 0);

    const perfWeight = performanceWeightByStatus(performance);

    /*
      Peso dinamico:
      - quote giuria Sisal: base forte
      - label/struttura discografica: supporto
      - bookmaker/foglio del tuo amico: supporto
      - performance: pesa poco finché non verificata

      Le quote restano centrali, ma ora il live/performance entra nel modello.
    */

    const juryOddsWeight = 0.48;
    const labelWeight = 0.17;
    const bookmakerWeight = 0.18;
    const baseWeights = juryOddsWeight + labelWeight + bookmakerWeight + perfWeight;

    const jurySignalScore =
      (
        juryOddsComponent * juryOddsWeight +
        labelComponent * labelWeight +
        bookmakerJuryComponent * bookmakerWeight +
        performanceComponent * perfWeight
      ) / baseWeights;

    const warnings = [];

    if (!juryOdds) {
      warnings.push("quota giuria mancante");
    }

    if (!label) {
      warnings.push("label score mancante");
    }

    if (!performance) {
      warnings.push("performance score mancante");
    } else if (performance.dataStatus === "da_valutare") {
      warnings.push("performance neutra da valutare");
    }

    if (!Number.isFinite(Number(song.finalRankWithJury))) {
      warnings.push("rank giuria foglio mancante");
    }

    return {
      country: song.country,
      artist: song.artist ?? null,
      song: song.song ?? null,

      juryOddsScore: round(juryOddsComponent),
      juryWinnerOdds: juryOdds?.juryWinnerOdds ?? null,
      juryWinnerImpliedPercent: juryOdds?.juryWinnerImpliedPercent ?? null,

      labelScore: round(labelComponent),
      labelBonusPoints: label?.bonus ?? null,
      labelTier: label?.tier ?? null,

      bookmakerJuryScore: round(bookmakerJuryComponent),

      performanceScore: round(performanceComponent),
      performanceStatus: performance?.dataStatus ?? "mancante",
      performanceConfidence: performance?.confidenceBand ?? "mancante",

      components: {
        juryOddsComponent: round(juryOddsComponent),
        labelComponent: round(labelComponent),
        bookmakerJuryComponent: round(bookmakerJuryComponent),
        performanceComponent: round(performanceComponent),
        performanceWeight: round(perfWeight, 3),
      },

      jurySignalScore: round(jurySignalScore),
      warnings,
    };
  })
  .sort((a, b) => b.jurySignalScore - a.jurySignalScore);

fs.writeFileSync(outputPath, JSON.stringify(scored, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Paesi elaborati: ${scored.length}`);

console.table(
  scored.map((row) => ({
    country: row.country,
    jurySignal: row.jurySignalScore,
    juryOdds: row.juryOddsScore,
    label: row.labelScore,
    bookmakerJury: row.bookmakerJuryScore,
    performance: row.performanceScore,
    perfStatus: row.performanceStatus,
    perfWeight: row.components.performanceWeight,
    odds: row.juryWinnerOdds ?? "-",
    warnings: row.warnings.join(" | "),
  }))
);
