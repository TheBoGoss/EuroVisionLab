const fs = require("fs");
const path = require("path");

const songsPath = path.join(__dirname, "..", "data", "songs.seed.json");
const televotePath = path.join(__dirname, "..", "data", "televote.signal.json");
const juryPath = path.join(__dirname, "..", "data", "jury.signal.json");
const confidencePath = path.join(__dirname, "..", "data", "data-confidence.score.json");
const countryHistoryPath = path.join(__dirname, "..", "data", "country-history.score.json");
const outputPath = path.join(__dirname, "..", "data", "composite.score.json");

const songs = JSON.parse(fs.readFileSync(songsPath, "utf-8"));
const televoteSignals = JSON.parse(fs.readFileSync(televotePath, "utf-8"));
const jurySignals = JSON.parse(fs.readFileSync(juryPath, "utf-8"));
const dataConfidenceRows = fs.existsSync(confidencePath)
  ? JSON.parse(fs.readFileSync(confidencePath, "utf-8"))
  : [];

const countryHistoryRows = fs.existsSync(countryHistoryPath)
  ? JSON.parse(fs.readFileSync(countryHistoryPath, "utf-8"))
  : [];

const targetCountries = songs
  .map((song) => song.country)
  .filter(Boolean);

function normalizeCountry(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function round(value, digits = 2) {
  if (value === null || value === undefined) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function getConfidenceMultiplier(confidenceScore) {
  if (confidenceScore === null || confidenceScore === undefined) return 0.9;

  if (confidenceScore >= 90) return 1;
  if (confidenceScore >= 75) return 0.96;
  if (confidenceScore >= 60) return 0.9;
  if (confidenceScore >= 45) return 0.82;

  return 0.72;
}

function getConfidenceWarning(confidenceScore, band) {
  if (confidenceScore === null || confidenceScore === undefined) {
    return "Data confidence mancante: composito leggermente penalizzato.";
  }

  if (confidenceScore < 60) {
    return "Data confidence debole: ranking da leggere con cautela, dati ancora poco maturi.";
  }

  if (confidenceScore < 75) {
    return "Data confidence media/debole: il paese ha dati presenti ma ancora poco storicizzati.";
  }

  return null;
}

const songMap = new Map();

for (const song of songs) {
  songMap.set(normalizeCountry(song.country), song);
}

const televoteMap = new Map();

for (const item of televoteSignals) {
  televoteMap.set(normalizeCountry(item.country), item);
}

const juryMap = new Map();

for (const item of jurySignals) {
  juryMap.set(normalizeCountry(item.country), item);
}

const confidenceMap = new Map();

for (const item of dataConfidenceRows) {
  confidenceMap.set(normalizeCountry(item.country), item);
}

const historyMap = new Map();

for (const item of countryHistoryRows) {
  historyMap.set(normalizeCountry(item.country), item);
}

const scored = targetCountries
  .map((country) => {
    const key = normalizeCountry(country);
    const song = songMap.get(key);
    const televote = televoteMap.get(key);
    const jury = juryMap.get(key);
    const confidence = confidenceMap.get(key);
      const history = historyMap.get(key);

    const televoteSignalScore = televote?.televoteSignalScore ?? 0;
    const jurySignalScore = jury?.jurySignalScore ?? 0;

    const compositeScore = televoteSignalScore * 0.5 + jurySignalScore * 0.5;

    const dataConfidenceScore = confidence?.dataConfidenceScore ?? null;
    const confidenceBand = confidence?.confidenceBand ?? "non_calcolata";
    const confidenceMultiplier = getConfidenceMultiplier(dataConfidenceScore);

    const adjustedCompositeScore = compositeScore * confidenceMultiplier;

    const gap = Math.abs(televoteSignalScore - jurySignalScore);

    let profile = "balanced";

    if (gap >= 25 && televoteSignalScore > jurySignalScore) {
      profile = "televote_heavy";
    }

    if (gap >= 25 && jurySignalScore > televoteSignalScore) {
      profile = "jury_heavy";
    }

    const warnings = [];

    const confidenceWarning = getConfidenceWarning(dataConfidenceScore, confidenceBand);
    if (confidenceWarning) warnings.push(confidenceWarning);

    if (!televote) {
      warnings.push("Televote Signal mancante: usato valore 0.");
    }

    if (!jury) {
      warnings.push("Jury Signal mancante: usato valore 0.");
    }

    return {
      country,
      artist: song?.artist ?? null,
      song: song?.song ?? null,

      televoteSignalScore: round(televoteSignalScore),
      jurySignalScore: round(jurySignalScore),

      compositeScore: round(compositeScore),
      adjustedCompositeScore: round(adjustedCompositeScore),

      dataConfidenceScore,
      confidenceBand,
      confidenceMultiplier: round(confidenceMultiplier, 3),

      profile,
      signalGap: round(gap),

      sheetRank: song?.finalRankWithJury ?? null,
      sheetScore: song?.scoreWithBookmakerJury ?? null,

        historyScore: history?.historyScore ?? null,
        historyBand: history?.historyBand ?? null,
        historyReasons: history?.reasons ?? [],

      warnings,

      notes: {
        meaning:
          "Composite Score grezzo = 50% Televote Signal + 50% Jury Signal. Adjusted Composite Score = Composite Score corretto con Data Confidence.",
        profile:
          profile === "balanced"
            ? "Segnali pubblico e giuria relativamente equilibrati"
            : profile === "televote_heavy"
              ? "Molto più forte lato pubblico/streaming/social che lato giuria"
              : "Molto più forte lato giuria che lato pubblico/streaming/social",
        confidence:
          "La Data Confidence non misura quanto è forte una canzone, ma quanto sono maturi/affidabili i dati usati per stimarla.",
      },
    };
  })
  .sort((a, b) => b.adjustedCompositeScore - a.adjustedCompositeScore)
  .map((item, index) => ({
    modelRank: index + 1,
    ...item,
  }));

fs.writeFileSync(outputPath, JSON.stringify(scored, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Paesi elaborati: ${scored.length}`);

console.table(
  scored.map((item) => ({
    rank: item.modelRank,
    country: item.country,
    adjusted: item.adjustedCompositeScore,
    raw: item.compositeScore,
    confidence: item.dataConfidenceScore ?? "-",
    band: item.confidenceBand,
    mult: item.confidenceMultiplier,
    televote: item.televoteSignalScore,
    jury: item.jurySignalScore,
    profile: item.profile,
    warnings: item.warnings.length,
    sheetRank: item.sheetRank ?? "-",
    history: item.historyScore ?? "-",
  }))
);
