const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");

const compositePath = path.join(rootDir, "data", "composite.score.json");
const youtubeScorePath = path.join(rootDir, "data", "youtube.score.json");
const spotifyScorePath = path.join(rootDir, "data", "spotify.score.json");
const televotePath = path.join(rootDir, "data", "televote.signal.json");
const juryPath = path.join(rootDir, "data", "jury.signal.json");
const valueBetsPath = path.join(rootDir, "data", "value.bets.json");
const confidencePath = path.join(rootDir, "data", "data-confidence.score.json");
const outputPath = path.join(rootDir, "data", "surprise.score.json");

function readJson(filePath, fallback) {
  if (!fs.existsSync(filePath)) return fallback;
  return JSON.parse(fs.readFileSync(filePath, "utf-8"));
}

function normalizeCountry(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function round(value, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return null;
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function makeMap(rows) {
  const map = new Map();

  for (const row of rows || []) {
    map.set(normalizeCountry(row.country), row);
  }

  return map;
}

function getBestPositiveEdge(country, valueBets) {
  const flat = valueBets?.flatMarkets || [];

  const markets = flat
    .filter((row) => normalizeCountry(row.country) === normalizeCountry(country))
    .filter((row) => Number.isFinite(row.edgePercent))
    .sort((a, b) => b.edgePercent - a.edgePercent);

  return markets[0] || null;
}

function getRankZoneBonus(rank) {
  if (rank >= 11 && rank <= 18) return 22;
  if (rank >= 19 && rank <= 26) return 18;
  if (rank >= 27) return 10;
  if (rank >= 8 && rank <= 10) return 8;
  return 0;
}

function getSurpriseBand(score) {
  /*
    Etichette più leggibili:
    - molto_interessante = sorpresa concreta da tenere d'occhio
    - interessante = possibile sorpresa abbastanza forte
    - da_monitorare = segnale presente, ma ancora prudente
    - debole = segnale basso
  */

  if (score >= 55) return "molto_interessante";
  if (score >= 38) return "interessante";
  if (score >= 25) return "da_monitorare";
  return "debole";
}

function getConfidencePenalty(confidenceScore) {
  if (confidenceScore >= 90) return 0;
  if (confidenceScore >= 70) return 4;
  if (confidenceScore >= 55) return 9;
  return 18;
}

const compositeRows = readJson(compositePath, []);
const youtubeRows = readJson(youtubeScorePath, []);
const spotifyRows = readJson(spotifyScorePath, []);
const televoteRows = readJson(televotePath, []);
const juryRows = readJson(juryPath, []);
const valueBets = readJson(valueBetsPath, { flatMarkets: [] });
const confidenceRows = readJson(confidencePath, []);

const youtubeMap = makeMap(youtubeRows);
const spotifyMap = makeMap(spotifyRows);
const televoteMap = makeMap(televoteRows);
const juryMap = makeMap(juryRows);
const confidenceMap = makeMap(confidenceRows);

const rows = compositeRows.map((row) => {
  const key = normalizeCountry(row.country);

  const youtube = youtubeMap.get(key);
  const spotify = spotifyMap.get(key);
  const televote = televoteMap.get(key);
  const jury = juryMap.get(key);
  const confidence = confidenceMap.get(key);
  const bestValue = getBestPositiveEdge(row.country, valueBets);

  const modelRank = row.modelRank;
  const adjustedComposite = row.adjustedCompositeScore ?? row.compositeScore ?? 0;
  const rawComposite = row.rawCompositeScore ?? row.compositeScore ?? adjustedComposite;

  const youtubeScore = youtube?.youtubeScore ?? 0;
  const spotifyScore = spotify?.spotifyScore ?? 0;
  const televoteSignal = televote?.televoteSignalScore ?? 0;
  const jurySignal = jury?.jurySignalScore ?? 0;

  const growthScore = youtube?.growthScore ?? 0;
  const engagementScore = youtube?.engagementScore ?? 0;
  const velocityScore = youtube?.velocityScore ?? 0;

  const confidenceScore =
    row.dataConfidenceScore ??
    confidence?.dataConfidenceScore ??
    0;

  const hiddenTelevoteSignal = clamp(televoteSignal - adjustedComposite, 0, 100);
  const hiddenRawSignal = clamp(rawComposite - adjustedComposite, 0, 100);

  const valueEdge = bestValue?.edgePercent ?? 0;
  const valueEdgeScore = clamp(valueEdge * 5, 0, 100);

  const rankZoneBonus = getRankZoneBonus(modelRank);
  const confidencePenalty = getConfidencePenalty(confidenceScore);

  const outsiderPenalty = modelRank <= 7 ? 22 : 0;

  const baseScore =
    rankZoneBonus +
    hiddenTelevoteSignal * 0.42 +
    hiddenRawSignal * 0.25 +
    growthScore * 0.23 +
    engagementScore * 0.2 +
    velocityScore * 0.11 +
    spotifyScore * 0.12 +
    valueEdgeScore * 0.18 +
    youtubeScore * 0.08 -
    confidencePenalty -
    outsiderPenalty;

  const surpriseScore = clamp(baseScore, 0, 100);
  const surpriseBand = getSurpriseBand(surpriseScore);

  const reasons = [];

  if (modelRank >= 11 && modelRank <= 18) reasons.push("zona ideale da sorpresa");
  if (modelRank >= 19) reasons.push("seconda metà classifica");
  if (hiddenTelevoteSignal >= 12) reasons.push("televoto nascosto sopra il composite");
  if (hiddenRawSignal >= 4) reasons.push("score grezzo tagliato dalla confidence");
  if (growthScore >= 45) reasons.push("crescita YouTube interessante");
  if (engagementScore >= 55) reasons.push("engagement YouTube alto");
  if (velocityScore >= 35) reasons.push("velocità YouTube discreta");
  if (spotifyScore >= 50) reasons.push("Spotify buono");
  if (valueEdge >= 2) reasons.push(`edge positivo su ${bestValue.market}`);
  if (confidenceScore < 70) reasons.push("dato ancora fragile");
  if (modelRank <= 7) reasons.push("non è outsider: già troppo alta nel modello");

  return {
    country: row.country,
    artist: row.artist,
    song: row.song,

    modelRank,
    adjustedCompositeScore: round(adjustedComposite),
    rawCompositeScore: round(rawComposite),

    surpriseScore: round(surpriseScore),
    surpriseBand,

    profile: row.profile,
    dataConfidenceScore: confidenceScore,
    confidenceBand: row.confidenceBand ?? confidence?.confidenceBand ?? null,

    components: {
      rankZoneBonus: round(rankZoneBonus),
      hiddenTelevoteSignal: round(hiddenTelevoteSignal),
      hiddenRawSignal: round(hiddenRawSignal),
      growthScore: round(growthScore),
      engagementScore: round(engagementScore),
      velocityScore: round(velocityScore),
      youtubeScore: round(youtubeScore),
      spotifyScore: round(spotifyScore),
      valueEdgeScore: round(valueEdgeScore),
      confidencePenalty: round(confidencePenalty),
      outsiderPenalty: round(outsiderPenalty),
    },

    signals: {
      televoteSignalScore: round(televoteSignal),
      jurySignalScore: round(jurySignal),
      youtubeScore: round(youtubeScore),
      spotifyScore: round(spotifyScore),
      bestValueMarket: bestValue
        ? {
            market: bestValue.market,
            odds: bestValue.odds,
            modelProbabilityPercent: bestValue.modelProbabilityPercent,
            impliedProbabilityPercent: bestValue.impliedProbabilityPercent,
            edgePercent: bestValue.edgePercent,
            valueLabel: bestValue.valueLabel,
            riskFlag: bestValue.riskFlag,
          }
        : null,
    },

    reasons,
    note:
      "Surprise Score = indicatore sperimentale per trovare outsider/sorprese. Non sostituisce il Composite Score.",
  };
});

const ranked = rows
  .sort((a, b) => b.surpriseScore - a.surpriseScore)
  .map((row, index) => ({
    surpriseRank: index + 1,
    ...row,
  }));

fs.writeFileSync(outputPath, JSON.stringify(ranked, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Paesi elaborati: ${ranked.length}`);

console.table(
  ranked.slice(0, 20).map((row) => ({
    surpriseRank: row.surpriseRank,
    country: row.country,
    modelRank: row.modelRank,
    surprise: row.surpriseScore,
    band: row.surpriseBand,
    confidence: row.dataConfidenceScore,
    profile: row.profile,
    reasons: row.reasons.slice(0, 4).join(" | "),
  }))
);
