const fs = require("fs");
const path = require("path");

const rootDir = path.join(__dirname, "..");
const inputPath = path.join(rootDir, "data", "performance.seed.json");
const outputPath = path.join(rootDir, "data", "performance.score.json");

function clamp(value, min = 0, max = 100) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(max, Math.max(min, n));
}

function round(value, digits = 2) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

if (!fs.existsSync(inputPath)) {
  console.error("Manca data/performance.seed.json. Esegui prima scripts/create-performance-seed.js");
  process.exit(1);
}

const rows = JSON.parse(fs.readFileSync(inputPath, "utf-8"));

const scored = rows.map((row) => {
  const vocal = clamp(row.vocalScore);
  const staging = clamp(row.stagingScore);
  const songCraft = clamp(row.songCraftScore);
  const juryAppeal = clamp(row.juryAppealScore);
  const liveRisk = clamp(row.liveRiskScore);

  /*
    Peso scelto:
    - voce 30%
    - appeal giuria 25%
    - qualità canzone 20%
    - staging 15%
    - rischio live -10%

    Il rischio live sottrae punti, perché una canzone rischiosa può essere forte ma meno sicura per la giuria.
  */

  const rawScore =
    vocal * 0.3 +
    juryAppeal * 0.25 +
    songCraft * 0.2 +
    staging * 0.15 -
    liveRisk * 0.1;

  const performanceScore = clamp(rawScore);

  let confidenceBand = "media";

  if (row.dataStatus === "da_valutare") {
    confidenceBand = "debole";
  } else if (row.dataStatus === "verificato") {
    confidenceBand = "alta";
  }

  return {
    country: row.country,
    artist: row.artist ?? null,
    song: row.song ?? null,

    vocalScore: vocal,
    stagingScore: staging,
    songCraftScore: songCraft,
    juryAppealScore: juryAppeal,
    liveRiskScore: liveRisk,

    performanceScore: round(performanceScore),
    confidenceBand,
    dataStatus: row.dataStatus ?? "da_valutare",
    note: row.note ?? null,

    components: {
      vocalComponent: round(vocal * 0.3),
      juryAppealComponent: round(juryAppeal * 0.25),
      songCraftComponent: round(songCraft * 0.2),
      stagingComponent: round(staging * 0.15),
      liveRiskPenalty: round(liveRisk * 0.1),
    },
  };
});

fs.writeFileSync(outputPath, JSON.stringify(scored, null, 2), "utf-8");

console.log(`Creato file: ${outputPath}`);
console.log(`Paesi elaborati: ${scored.length}`);
console.table(
  scored.map((row) => ({
    country: row.country,
    performance: row.performanceScore,
    band: row.confidenceBand,
    status: row.dataStatus,
    vocal: row.vocalScore,
    staging: row.stagingScore,
    song: row.songCraftScore,
    jury: row.juryAppealScore,
    risk: row.liveRiskScore,
  }))
);
