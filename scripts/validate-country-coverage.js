const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");

const modelBasePath = path.join(rootDir, "data", "model.base.json");
const juryOddsPath = path.join(rootDir, "data", "jury-odds.json");
const videoLinksPath = path.join(rootDir, "data", "video-links.json");
const spotifyLinksPath = path.join(rootDir, "data", "spotify-tracks.json");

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

function uniqueCountries(rows) {
  const map = new Map();

  for (const row of rows || []) {
    const country = row.country || row.paese || row.nation || row.name;
    const key = normalizeCountry(country);

    if (!key) continue;

    if (!map.has(key)) {
      map.set(key, country);
    }
  }

  return map;
}

function diffCountries(sourceMap, targetMap) {
  const missing = [];

  for (const [key, label] of sourceMap.entries()) {
    if (!targetMap.has(key)) {
      missing.push(label);
    }
  }

  return missing.sort((a, b) => String(a).localeCompare(String(b), "it"));
}

function buildCoverageRow(name, sourceMap, targetMap) {
  const missing = diffCountries(sourceMap, targetMap);

  return {
    confronto: name,
    sorgente: sourceMap.size,
    destinazione: targetMap.size,
    mancanti: missing.length,
    stato: missing.length === 0 ? "OK" : "ATTENZIONE",
  };
}

function isActiveModelCountry(row) {
  return Boolean(row.country);
}

const modelBase = readJsonIfExists(modelBasePath);
const juryOdds = readJsonIfExists(juryOddsPath);
const videoLinks = readJsonIfExists(videoLinksPath);
const spotifyTracks = readJsonIfExists(spotifyLinksPath);

const activeModelRows = modelBase.filter(isActiveModelCountry);

const allModelCountries = uniqueCountries(modelBase);
const activeModelCountries = uniqueCountries(activeModelRows);
const juryOddsCountries = uniqueCountries(juryOdds);
const videoCountries = uniqueCountries(videoLinks);
const spotifyCountries = uniqueCountries(spotifyTracks);

const excludedFromActiveModel = diffCountries(allModelCountries, activeModelCountries);

const juryMissingFromActiveModel = diffCountries(juryOddsCountries, activeModelCountries);
const activeModelMissingFromJury = diffCountries(activeModelCountries, juryOddsCountries);

const activeModelMissingFromYoutube = diffCountries(activeModelCountries, videoCountries);
const activeModelMissingFromSpotify = diffCountries(activeModelCountries, spotifyCountries);

const allModelMissingFromJury = diffCountries(allModelCountries, juryOddsCountries);
const allModelMissingFromYoutube = diffCountries(allModelCountries, videoCountries);
const allModelMissingFromSpotify = diffCountries(allModelCountries, spotifyCountries);

const coverageRows = [
  buildCoverageRow("Quote giuria Sisal -> modello attivo", juryOddsCountries, activeModelCountries),
  buildCoverageRow("Modello attivo -> quote giuria Sisal", activeModelCountries, juryOddsCountries),
  buildCoverageRow("Modello attivo -> video YouTube", activeModelCountries, videoCountries),
  buildCoverageRow("Modello attivo -> tracce Spotify", activeModelCountries, spotifyCountries),
  buildCoverageRow("Dataset totale -> quote giuria Sisal", allModelCountries, juryOddsCountries),
  buildCoverageRow("Dataset totale -> video YouTube", allModelCountries, videoCountries),
  buildCoverageRow("Dataset totale -> tracce Spotify", allModelCountries, spotifyCountries),
];

const partialModel = allModelCountries.size > activeModelCountries.size;
const activeCoverageRatio =
  allModelCountries.size === 0
    ? 0
    : activeModelCountries.size / allModelCountries.size;

const report = {
  generatedAt: new Date().toISOString(),

  status: partialModel ? "MODELLO_PARZIALE" : "MODELLO_COMPLETO",

  counts: {
    modelBaseTotalCountries: allModelCountries.size,
    activeModelCountries: activeModelCountries.size,
    excludedCountries: excludedFromActiveModel.length,
    activeCoveragePercent: Math.round(activeCoverageRatio * 10000) / 100,
    juryOddsCountries: juryOddsCountries.size,
    youtubeVideoCountries: videoCountries.size,
    spotifyTrackCountries: spotifyCountries.size,
  },

  warnings: [],

  missing: {
    excludedFromActiveModel,

    juryOddsCountriesMissingFromActiveModel: juryMissingFromActiveModel,
    activeModelCountriesMissingFromJuryOdds: activeModelMissingFromJury,
    activeModelCountriesMissingFromYoutubeVideos: activeModelMissingFromYoutube,
    activeModelCountriesMissingFromSpotifyTracks: activeModelMissingFromSpotify,

    allModelCountriesMissingFromJuryOdds: allModelMissingFromJury,
    allModelCountriesMissingFromYoutubeVideos: allModelMissingFromYoutube,
    allModelCountriesMissingFromSpotifyTracks: allModelMissingFromSpotify,
  },
};

if (partialModel) {
  report.warnings.push(
    `MODELLO PARZIALE: il dataset contiene ${allModelCountries.size} paesi, ma il modello attivo ne usa solo ${activeModelCountries.size}. Le probabilità e le value bet sono calcolate su un universo ridotto e possono essere sovrastimate.`
  );
}

if (juryMissingFromActiveModel.length > 0) {
  report.warnings.push(
    "Le quote giuria Sisal contengono paesi che non sono nel modello attivo. Le probabilità e le value bet possono essere sovrastimate."
  );
}

if (activeModelMissingFromJury.length > 0) {
  report.warnings.push(
    "Alcuni paesi del modello attivo non hanno quote giuria Sisal valide. Il Jury Signal può essere incompleto."
  );
}

if (activeModelMissingFromYoutube.length > 0) {
  report.warnings.push(
    "Alcuni paesi del modello attivo non hanno video YouTube collegato. Lo YouTube Score può essere incompleto."
  );
}

if (activeModelMissingFromSpotify.length > 0) {
  report.warnings.push(
    "Alcuni paesi del modello attivo non hanno traccia Spotify collegata. Lo Spotify Score può essere incompleto."
  );
}

const outputPath = path.join(rootDir, "data", "coverage.report.json");
fs.writeFileSync(outputPath, JSON.stringify(report, null, 2), "utf-8");

console.log("VALIDAZIONE COPERTURA PAESI");
console.log(`Creato file: ${outputPath}`);
console.log("");

console.table(coverageRows);

console.log("");
console.log("Conteggi:");
console.table([report.counts]);

console.log("");
console.log(`Stato modello: ${report.status}`);

if (report.warnings.length > 0) {
  console.log("");
  console.log("AVVISI:");
  for (const warning of report.warnings) {
    console.log(`- ${warning}`);
  }
} else {
  console.log("");
  console.log("Nessun avviso di copertura.");
}

console.log("");

if (excludedFromActiveModel.length > 0) {
  console.log("Paesi nel dataset totale ma esclusi dal modello attivo:");
  for (const country of excludedFromActiveModel) {
    console.log(`- ${country}`);
  }
  console.log("");
}

if (juryMissingFromActiveModel.length > 0) {
  console.log("Paesi presenti nelle quote giuria Sisal ma assenti dal modello attivo:");
  for (const country of juryMissingFromActiveModel) {
    console.log(`- ${country}`);
  }
  console.log("");
}

if (activeModelMissingFromJury.length > 0) {
  console.log("Paesi presenti nel modello attivo ma assenti dalle quote giuria Sisal:");
  for (const country of activeModelMissingFromJury) {
    console.log(`- ${country}`);
  }
  console.log("");
}

if (activeModelMissingFromYoutube.length > 0) {
  console.log("Paesi presenti nel modello attivo ma senza video YouTube:");
  for (const country of activeModelMissingFromYoutube) {
    console.log(`- ${country}`);
  }
  console.log("");
}

if (activeModelMissingFromSpotify.length > 0) {
  console.log("Paesi presenti nel modello attivo ma senza traccia Spotify:");
  for (const country of activeModelMissingFromSpotify) {
    console.log(`- ${country}`);
  }
  console.log("");
}