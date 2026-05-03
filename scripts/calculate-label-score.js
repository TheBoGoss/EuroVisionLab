const fs = require("fs");
const path = require("path");

const songsPath = path.join(__dirname, "..", "data", "songs.seed.json");
const outputPath = path.join(__dirname, "..", "data", "label.score.json");

const songs = JSON.parse(fs.readFileSync(songsPath, "utf-8"));

function normalizeText(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function classifyLabel(label) {
  const text = normalizeText(label);

  if (!text) {
    return {
      labelTier: "unknown",
      labelScore: 0,
      labelBonusPoints: 0,
      reason: "Casa discografica mancante o non chiara",
    };
  }

  if (text.includes("universal") || text.includes("emi")) {
    return {
      labelTier: "major_universal",
      labelScore: 100,
      labelBonusPoints: 5,
      reason: "Major/Universal/EMI: possibile vantaggio promozionale, ma limitato a massimo 5 punti",
    };
  }

  if (text.includes("warner")) {
    return {
      labelTier: "major_warner",
      labelScore: 90,
      labelBonusPoints: 4.5,
      reason: "Major/Warner: possibile vantaggio promozionale, ma limitato",
    };
  }

  if (text.includes("sony")) {
    return {
      labelTier: "major_sony",
      labelScore: 90,
      labelBonusPoints: 4.5,
      reason: "Major/Sony: possibile vantaggio promozionale, ma limitato",
    };
  }

  if (
    text.includes("indipendente") ||
    text.includes("independent") ||
    text === "i"
  ) {
    return {
      labelTier: "independent",
      labelScore: 30,
      labelBonusPoints: 1.5,
      reason: "Indipendente: bonus basso, non penalità automatica",
    };
  }

  return {
    labelTier: "other_or_unclear",
    labelScore: 50,
    labelBonusPoints: 2.5,
    reason: "Etichetta non classificata chiaramente: bonus neutro",
  };
}

const scored = songs.map((song) => {
  const classification = classifyLabel(song.label);

  return {
    country: song.country,
    artist: song.artist,
    song: song.song,
    label: song.label,

    oldLabelMultiplierFromSheet: song.labelMultiplier,

    labelTier: classification.labelTier,
    labelScore: classification.labelScore,
    labelBonusPoints: round(classification.labelBonusPoints),
    reason: classification.reason,
  };
});

fs.writeFileSync(outputPath, JSON.stringify(scored, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Canzoni elaborate: ${scored.length}`);

console.table(
  scored
    
    .map((item) => ({
      country: item.country,
      label: item.label,
      oldMultiplier: item.oldLabelMultiplierFromSheet,
      tier: item.labelTier,
      labelScore: item.labelScore,
      bonus: item.labelBonusPoints,
    }))
);