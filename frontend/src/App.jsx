import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Crown,
  Gauge,
  LineChart,
  Music2,
  Search,
  Sparkles,
  Trophy,
  Users,
  Vote,
} from "lucide-react";
import "./App.css";

function normalizeCountry(value) {
  return String(value || "")
    .trim()
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return new Intl.NumberFormat("it-IT").format(value);
}

function formatDecimal(value, digits = 2) {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return Number(value).toFixed(digits);
}

function formatPercent(value) {
  if (value === null || value === undefined || Number.isNaN(value)) return "-";
  return `${value}%`;
}

function getProfileLabel(profile) {
  if (profile === "jury_heavy") return "Forte per la giuria";
  if (profile === "televote_heavy") return "Forte per il pubblico";
  return "Equilibrato";
}

function getProfileText(profile) {
  if (profile === "jury_heavy") return "Il modello pensa che possa piacere più a giurie e addetti ai lavori che al pubblico generale.";
  if (profile === "televote_heavy") return "Il modello vede segnali più forti da pubblico, streaming, YouTube e interesse popolare.";
  return "Il modello vede un equilibrio abbastanza buono tra pubblico e giuria.";
}

function getProfileClass(profile) {
  if (profile === "jury_heavy") return "chip chip--jury";
  if (profile === "televote_heavy") return "chip chip--tele";
  return "chip chip--balanced";
}

function getValueClass(label) {
  if (label === "value alta") return "value-badge value-badge--high";
  if (label === "value media") return "value-badge value-badge--medium";
  if (label === "value leggera") return "value-badge value-badge--light";
  if (label === "neutra") return "value-badge value-badge--neutral";
  return "value-badge value-badge--negative";
}

function getScoreClass(value) {
  if (value >= 55) return "score-pill score-pill--high";
  if (value >= 35) return "score-pill score-pill--mid";
  return "score-pill score-pill--low";
}

function getAdjustedPunteggio(composite) {
  return composite?.adjustedPunteggioScore ?? composite?.compositeScore ?? null;
}

function getRawPunteggio(composite) {
  return composite?.rawPunteggioScore ?? composite?.compositeScore ?? null;
}

function getConfidenceLabel(score, band) {
  if (score === null || score === undefined) return "-";
  return band ? `${score}/100 · ${band}` : `${score}/100`;
}

function Metric({ label, value, sub, icon: Icon }) {
  return (
    <div className="metric">
      <div className="metric__icon">{Icon ? <Icon size={16} /> : null}</div>
      <div>
        <span>{label}</span>
        <strong>{value}</strong>
        {sub ? <small>{sub}</small> : null}
      </div>
    </div>
  );
}

function MiniRow({ label, value, strong = false }) {
  return (
    <div className="mini-row">
      <span>{label}</span>
      <strong className={strong ? "mini-row__strong" : ""}>{value}</strong>
    </div>
  );
}

function Bar({ label, value, tone = "default" }) {
  const safeValue = Math.max(0, Math.min(100, Number(value) || 0));

  return (
    <div className="bar-block">
      <div className="bar-block__top">
        <span>{label}</span>
        <strong>{formatDecimal(value, 2)}</strong>
      </div>
      <div className="bar-track">
        <div className={`bar-fill bar-fill--${tone}`} style={{ width: `${safeValue}%` }} />
      </div>
    </div>
  );
}

function LegendPage({ onBack }) {
  const legendGroups = [
    {
      title: "Classifica e punteggi",
      items: [
        {
          term: "Punteggio finale",
          old: "Punteggio / adjusted",
          simple: "È il voto complessivo dell'app. Mescola segnali da pubblico e giuria.",
          example: "Esempio: Francia 62,9 significa che per il modello è molto competitiva."
        },
        {
          term: "Punteggio pubblico",
          old: "Punteggio pubblico",
          simple: "Misura quanto una canzone sembra forte lato pubblico: YouTube, Spotify, crescita e coinvolgimento.",
          example: "Una canzone con tante views, buona crescita e Spotify alto sale qui."
        },
        {
          term: "Punteggio giuria",
          old: "Punteggio giuria",
          simple: "Misura quanto una canzone sembra forte lato giurie: quote specifiche, casa discografica, segnali tecnici e valutazioni disponibili.",
          example: "Una ballad elegante o una favorita dei bookmaker può salire qui anche se online non esplode."
        },
        {
          term: "Punteggio grezzo",
          old: "Raw",
          simple: "È il punteggio prima di applicare la prudenza sui dati incompleti o deboli.",
          example: "Se un paese ha pochi dati YouTube recenti, il punteggio finale può essere abbassato."
        }
      ]
    },
    {
      title: "Affidabilità dei dati",
      items: [
        {
          term: "Affidabilità alta",
          old: "Confidence alta",
          simple: "I dati sono abbastanza solidi: ci sono più aggiornamenti, YouTube e Spotify sono presenti, e il modello si fida di più.",
          example: "Un paese monitorato da più giorni con molte misurazioni ha affidabilità alta."
        },
        {
          term: "Affidabilità debole",
          old: "Confidence debole",
          simple: "Il dato esiste, ma è ancora fragile. L'app lo mostra, però lo pesa con più prudenza.",
          example: "Se una canzone ha solo 1-2 snapshot YouTube, il modello evita di spingerla troppo."
        },
        {
          term: "Watchlist",
          old: "Watchlist sorprese",
          simple: "Sono paesi da tenere d'occhio perché potrebbero rendere meglio di quanto dice la classifica principale.",
          example: "Un paese fuori dalla top 10 ma con segnali forti di pubblico può entrare in watchlist."
        }
      ]
    },
    {
      title: "Sorprese e segnali nascosti",
      items: [
        {
          term: "Possibile sorpresa",
          old: "Surprise Score",
          simple: "Non vuol dire che vincerà. Vuol dire che il modello vede qualcosa di interessante sotto la superficie.",
          example: "Israele o Serbia possono non essere altissime nel punteggio finale, ma avere segnali popolari forti."
        },
        {
          term: "Pubblico nascosto",
          old: "Televoto nascosto sopra il composite",
          simple: "Il lato pubblico è più forte del punteggio finale. Quindi la canzone potrebbe essere sottovalutata dalla classifica generale.",
          example: "Se il pubblico è 58 ma il punteggio finale è 36, c'è un possibile segnale nascosto."
        },
        {
          term: "Zona sorpresa",
          old: "Zona ideale da sorpresa",
          simple: "È la fascia media della classifica: non favoritissima, ma abbastanza vicina da poter salire.",
          example: "Un paese intorno alla posizione 10-18 può essere più interessante di uno già primo o ultimissimo."
        }
      ]
    },
    {
      title: "Quote e value",
      items: [
        {
          term: "Probabilità implicita",
          old: "Implicita",
          simple: "È la probabilità nascosta dentro la quota del bookmaker.",
          example: "Quota 4,00 significa circa 25% implicito, perché 1 diviso 4 fa 0,25."
        },
        {
          term: "Probabilità modello",
          old: "Model probability",
          simple: "È la stima prudente dell'app, non una certezza.",
          example: "Se l'app dà 60% Top 5, sta dicendo che per i suoi dati quel piazzamento sembra plausibile."
        },
        {
          term: "Differenza utile",
          old: "Edge",
          simple: "È la differenza tra probabilità del modello e probabilità implicita della quota.",
          example: "Se la quota implica 22% ma il modello stima 61%, l'app segnala una possibile occasione matematica."
        },
        {
          term: "Value alta / media / leggera",
          old: "Value",
          simple: "È solo un'etichetta per dire quanto è grande quella differenza. Non è un consiglio di scommessa.",
          example: "Value alta = grande differenza matematica. Value leggera = differenza piccola."
        }
      ]
    },
    {
      title: "Rischio",
      items: [
        {
          term: "Rischio / attenzione",
          old: "Risk flag",
          simple: "Serve a ricordare che un segnale può essere interessante ma fragile.",
          example: "Una value con dati deboli è meno affidabile di una value con dati forti."
        },
        {
          term: "Non backtestato",
          old: "Modello non calibrato",
          simple: "Il modello non è ancora stato provato sugli anni passati. Quindi è utile per ragionare, non per fidarsi ciecamente.",
          example: "Prima di prenderlo sul serio al 100%, andrebbe confrontato con risultati Eurovision vecchi."
        }
      ]
    }
  ];

  return (
    <section className="legend-page">
      <div className="legend-hero">
        <button className="legend-back" onClick={onBack}>← Torna alla dashboard</button>
        <div className="eyebrow">
          <Sparkles size={16} />
          Legenda guidata
        </div>
        <h1>Come leggere EuroVisionLab</h1>
        <p>
          Questa pagina traduce i termini tecnici dell'app in parole semplici. Ogni blocco spiega
          cosa significa il dato, perché esiste e come interpretarlo senza confondersi.
        </p>
      </div>

      <div className="legend-grid">
        {legendGroups.map((group) => (
          <article className="legend-card" key={group.title}>
            <h2>{group.title}</h2>

            <div className="legend-items">
              {group.items.map((item) => (
                <details className="legend-item" key={item.term}>
                  <summary>
                    <span>{item.term}</span>
                    <em>{item.old}</em>
                  </summary>

                  <div className="legend-item__body">
                    <p>{item.simple}</p>
                    <div className="legend-example">
                      <strong>Esempio pratico</strong>
                      <span>{item.example}</span>
                    </div>
                  </div>
                </details>
              ))}
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

export default function App() {
  const [songs, setSongs] = useState([]);
  const [youtubeLatest, setYoutubeLatest] = useState([]);
  const [youtubeTrends, setYoutubeTrends] = useState([]);
  const [youtubeScores, setYoutubeScores] = useState([]);
  const [spotifyLatest, setSpotifyLatest] = useState([]);
  const [spotifyScores, setSpotifyScores] = useState([]);
  const [labelScores, setLabelScores] = useState([]);
  const [televoteSignals, setTelevoteSignals] = useState([]);
  const [jurySignals, setJurySignals] = useState([]);
  const [compositeScores, setPunteggioScores] = useState([]);
  const [probabilities, setProbabilities] = useState([]);
  const [valueBets, setValueBets] = useState(null);
  const [coverageReport, setCoverageReport] = useState(null);
  const [surpriseScores, setSurpriseScores] = useState([]);
  const [performanceScores, setPerformanceScores] = useState([]);
  const [dataConfidenceScores, setDataConfidenceScores] = useState([]);

  const [sortMode, setSortMode] = useState("composite");
  const [search, setSearch] = useState("");
  const [error, setError] = useState(null);
  const [page, setPage] = useState("dashboard");

  useEffect(() => {
    Promise.all([
      fetch("/data/model.base.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare model.base.json");
        return r.json();
      }),
      fetch("/data/youtube.latest.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare youtube.latest.json");
        return r.json();
      }),
      fetch("/data/youtube.trends.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare youtube.trends.json");
        return r.json();
      }),
      fetch("/data/youtube.score.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare youtube.score.json");
        return r.json();
      }),
      fetch("/data/spotify.latest.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare spotify.latest.json");
        return r.json();
      }),
      fetch("/data/spotify.score.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare spotify.score.json");
        return r.json();
      }),
      fetch("/data/label.score.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare label.score.json");
        return r.json();
      }),
      fetch("/data/televote.signal.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare televote.signal.json");
        return r.json();
      }),
      fetch("/data/jury.signal.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare jury.signal.json");
        return r.json();
      }),
      fetch("/data/composite.score.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare composite.score.json");
        return r.json();
      }),
      fetch("/data/model.probabilities.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare model.probabilities.json");
        return r.json();
      }),
      fetch("/data/value.bets.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare value.bets.json");
        return r.json();
      }),
      fetch("/data/coverage.report.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare coverage.report.json");
        return r.json();
      }),
      fetch("/data/surprise.score.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare surprise.score.json");
        return r.json();
      }),
      fetch("/data/data-confidence.score.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare data-confidence.score.json");
        return r.json();
      }),
      fetch("/data/performance.score.json").then((r) => {
        if (!r.ok) throw new Error("Impossibile caricare performance.score.json");
        return r.json();
      }),
    ])
      .then(
        ([
          modelData,
          ytLatest,
          ytTrends,
          ytScores,
          spLatest,
          spScores,
          labels,
          televote,
          jury,
          composite,
          probs,
          values,
          coverage,
          surprise,
          confidence,
          performance,
        ]) => {
          setSongs(modelData.filter((song) => song.country));
          setYoutubeLatest(ytLatest);
          setYoutubeTrends(ytTrends);
          setYoutubeScores(ytScores);
          setSpotifyLatest(spLatest);
          setSpotifyScores(spScores);
          setLabelScores(labels);
          setTelevoteSignals(televote);
          setJurySignals(jury);
          setPunteggioScores(composite);
          setProbabilities(probs);
          setValueBets(values);
          setCoverageReport(coverage);
          setSurpriseScores(surprise);
          setDataConfidenceScores(confidence);
          setPerformanceScores(performance);
        }
      )
      .catch((err) => setError(err.message));
  }, []);

  function makeMap(list) {
    const map = new Map();
    for (const item of list || []) {
      map.set(normalizeCountry(item.country), item);
    }
    return map;
  }

  const maps = useMemo(
    () => ({
      youtube: makeMap(youtubeLatest),
      trend: makeMap(youtubeTrends),
      youtubeScore: makeMap(youtubeScores),
      spotify: makeMap(spotifyLatest),
      spotifyScore: makeMap(spotifyScores),
      label: makeMap(labelScores),
      televote: makeMap(televoteSignals),
      jury: makeMap(jurySignals),
      composite: makeMap(compositeScores),
      probability: makeMap(probabilities),
      surprise: makeMap(surpriseScores),
      confidence: makeMap(dataConfidenceScores),
      performance: makeMap(performanceScores),
    }),
    [
      youtubeLatest,
      youtubeTrends,
      youtubeScores,
      spotifyLatest,
      spotifyScores,
      labelScores,
      televoteSignals,
      jurySignals,
      compositeScores,
      probabilities,
      dataConfidenceScores,
    ]
  );

  const mergedSongs = useMemo(() => {
    return songs.map((song) => {
      const key = normalizeCountry(song.country);

      return {
        ...song,
        youtube: maps.youtube.get(key),
        trend: maps.trend.get(key),
        youtubeScore: maps.youtubeScore.get(key),
        spotify: maps.spotify.get(key),
        spotifyScore: maps.spotifyScore.get(key),
        labelScore: maps.label.get(key),
        televoteSignal: maps.televote.get(key),
        jurySignal: maps.jury.get(key),
        composite: maps.composite.get(key),
        probability: maps.probability.get(key),
        surprise: maps.surprise.get(key),
        dataConfidence: maps.confidence.get(key),
        performance: maps.performance.get(key),
      };
    });
  }, [songs, maps]);

  const filteredSongs = useMemo(() => {
    const q = normalizeCountry(search);

    const list = mergedSongs.filter((song) => {
      if (!q) return true;

      return (
        normalizeCountry(song.country).includes(q) ||
        normalizeCountry(song.artist).includes(q) ||
        normalizeCountry(song.song).includes(q)
      );
    });

    const getScore = (song) => {
      if (sortMode === "composite") return getAdjustedPunteggio(song.composite) ?? -1;
      if (sortMode === "televote") return song.televoteSignal?.televoteSignalScore ?? -1;
      if (sortMode === "jury") return song.jurySignal?.jurySignalScore ?? -1;
      if (sortMode === "top3") return song.probability?.top3ProbabilityPercent ?? -1;
      if (sortMode === "top5") return song.probability?.top5ProbabilityPercent ?? -1;
      if (sortMode === "youtube") return song.youtubeScore?.youtubeScore ?? -1;
      if (sortMode === "spotify") return song.spotifyScore?.spotifyScore ?? -1;
      if (sortMode === "surprise") return song.surprise?.surpriseScore ?? -1;
      if (sortMode === "views") return song.youtube?.viewCount ?? -1;
      if (sortMode === "growth") return song.trend?.viewsGrowthPercent ?? -1;
      return -(song.finalRankWithJury ?? 999);
    };

    return list.sort((a, b) => getScore(b) - getScore(a));
  }, [mergedSongs, search, sortMode]);

  const topPunteggio = useMemo(() => {
    return [...mergedSongs]
      .filter((song) => getAdjustedPunteggio(song.composite) !== null)
      .sort((a, b) => getAdjustedPunteggio(b.composite) - getAdjustedPunteggio(a.composite))
      .slice(0, 5);
  }, [mergedSongs]);

  const bestTelevote = useMemo(() => {
    return [...mergedSongs]
      .filter((song) => song.televoteSignal?.televoteSignalScore !== undefined)
      .sort((a, b) => b.televoteSignal.televoteSignalScore - a.televoteSignal.televoteSignalScore)
      .slice(0, 3);
  }, [mergedSongs]);

  const bestJury = useMemo(() => {
    return [...mergedSongs]
      .filter((song) => song.jurySignal?.jurySignalScore !== undefined)
      .sort((a, b) => b.jurySignal.jurySignalScore - a.jurySignal.jurySignalScore)
      .slice(0, 3);
  }, [mergedSongs]);

  const topValues = useMemo(() => {
    return (valueBets?.flatMarkets || [])
      .filter((item) => item.valueLabel === "value alta" || item.valueLabel === "value media")
      .slice(0, 8);
  }, [valueBets]);

  const topSurprises = useMemo(() => {
    return [...mergedSongs]
      .filter((song) => song.surprise?.surpriseScore !== undefined)
      .sort((a, b) => b.surprise.surpriseScore - a.surprise.surpriseScore)
      .slice(0, 8);
  }, [mergedSongs]);

  const heroWinner = topPunteggio[0];
  const heroSecond = topPunteggio[1];
  const heroThird = topPunteggio[2];

  if (page === "legend") {
    return (
      <main className="app-shell">
        <div className="page-glow page-glow--one" />
        <div className="page-glow page-glow--two" />
        <LegendPage onBack={() => setPage("dashboard")} />
      </main>
    );
  }

  return (
    <main className="app-shell">
      <div className="page-glow page-glow--one" />
      <div className="page-glow page-glow--two" />

      <motion.section
        className="hero"
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.45 }}
      >
        <div className="hero__content">
          <div className="eyebrow">
            <Sparkles size={16} />
            EuroVisionLab · modello locale
          </div>

          <h1>Dashboard pronostico Eurovision</h1>

          <p>
            Lettura separata tra pubblico e giuria, con punteggio finale, probabilità base e value
            matematiche. Le probabilità sono prudenziali e non ancora validate da backtest.
          </p>

          <div className="hero__actions">
            <div className="status-pill status-pill--ok">
              <Activity size={16} />
              Pipeline aggiornata
            </div>
            <div className="status-pill status-pill--warn">
              <AlertTriangle size={16} />
              Non backtestato
            </div>

            <button className="legend-open-button" onClick={() => setPage("legend")}>
              Apri legenda
            </button>
          </div>
        </div>

        <div className="hero__podium">
          {heroSecond && (
            <div className="podium-card podium-card--side">
              <span>#2</span>
              <strong>{heroSecond.country}</strong>
              <small>{formatDecimal(getAdjustedPunteggio(heroSecond.composite))}</small>
            </div>
          )}

          {heroWinner && (
            <div className="podium-card podium-card--winner">
              <Crown size={28} />
              <span>#1</span>
              <strong>{heroWinner.country}</strong>
              <small>Punteggio {formatDecimal(getAdjustedPunteggio(heroWinner.composite))}</small>
              <em>{getProfileLabel(heroWinner.composite?.profile)}</em>
            </div>
          )}

          {heroThird && (
            <div className="podium-card podium-card--side">
              <span>#3</span>
              <strong>{heroThird.country}</strong>
              <small>{formatDecimal(getAdjustedPunteggio(heroThird.composite))}</small>
            </div>
          )}
        </div>
      </motion.section>

      {error && (
        <section className="error-box">
          <AlertTriangle size={18} />
          <span>{error}</span>
        </section>
      )}

      {coverageReport?.status === "MODELLO_PARZIALE" && (
        <motion.section
          className="coverage-warning"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <div className="coverage-warning__icon">
            <AlertTriangle size={22} />
          </div>

          <div className="coverage-warning__body">
            <div className="coverage-warning__top">
              <span>Attenzione modello parziale</span>
              <strong>
                {coverageReport.counts?.activeModelCountries ?? "-"} /{" "}
                {coverageReport.counts?.modelBaseTotalCountries ?? "-"} paesi attivi
              </strong>
            </div>

            <p>
              La dashboard sta calcolando probabilità e value bet solo sui paesi monitorati.
              Nel dataset totale ci sono{" "}
              <strong>{coverageReport.counts?.excludedCountries ?? "-"}</strong> paesi esclusi:
              le percentuali possono quindi essere sovrastimate rispetto al mercato reale completo.
            </p>

            {coverageReport.missing?.excludedFromActiveModel?.length > 0 && (
              <details className="coverage-warning__details">
                <summary>Mostra paesi esclusi</summary>
                <div>
                  {coverageReport.missing.excludedFromActiveModel.map((country) => (
                    <span key={country}>{country}</span>
                  ))}
                </div>
              </details>
            )}
          </div>
        </motion.section>
      )}

      <section className="insight-grid">
        <motion.div className="insight-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}>
          <div className="card-title">
            <Trophy size={18} />
            <h2>Classifica stimata</h2>
          </div>

          {topPunteggio.slice(0, 5).map((song) => (
            <div className="ranking-row" key={song.country}>
              <span>#{song.composite?.modelRank}</span>
              <div>
                <strong>{song.country}</strong>
                <small>{getProfileLabel(song.composite?.profile)}</small>
              </div>
              <em>{formatDecimal(getAdjustedPunteggio(song.composite))}</em>
            </div>
          ))}
        </motion.div>

        <motion.div className="insight-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }}>
          <div className="card-title">
            <Vote size={18} />
            <h2>Pubblico</h2>
          </div>

          {bestTelevote.map((song, index) => (
            <div className="ranking-row" key={song.country}>
              <span>#{index + 1}</span>
              <div>
                <strong>{song.country}</strong>
                <small>Punteggio pubblico</small>
              </div>
              <em>{formatDecimal(song.televoteSignal?.televoteSignalScore)}</em>
            </div>
          ))}
        </motion.div>

        <motion.div className="insight-card" initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
          <div className="card-title">
            <Users size={18} />
            <h2>Giuria</h2>
          </div>

          {bestJury.map((song, index) => (
            <div className="ranking-row" key={song.country}>
              <span>#{index + 1}</span>
              <div>
                <strong>{song.country}</strong>
                <small>Punteggio giuria</small>
              </div>
              <em>{formatDecimal(song.jurySignal?.jurySignalScore)}</em>
            </div>
          ))}
        </motion.div>
      </section>

      <section className="value-panel">
        <div className="section-head">
          <div>
            <div className="eyebrow">
              <Gauge size={16} />
              Occasioni matematiche
            </div>
            <h2>Possibili occasioni, non validate</h2>
            <p>
              Confronto tra probabilità prudenziale del modello e probabilità implicita Sisal. Non è
              un consiglio di scommessa.
            </p>
          </div>
        </div>

        <div className="value-grid">
          {topValues.map((item, index) => (
            <motion.article
              className="value-card"
              key={`${item.country}-${item.market}-${index}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.025 }}
            >
              <div className="value-card__top">
                <span>{item.market}</span>
                <strong>{item.country}</strong>
                <em className={getValueClass(item.valueLabel)}>{item.valueLabel}</em>
              </div>

              <div className="value-card__numbers">
                <MiniRow label="Quota" value={item.odds} />
                <MiniRow label="Sisal implicita" value={`${item.impliedProbabilityPercent}%`} />
                <MiniRow label="Modello" value={`${item.modelProbabilityPercent}%`} />
                <MiniRow label="Edge" value={`${item.edgePercent}%`} strong />
                <MiniRow
                  label="Confidence"
                  value={item.dataConfidenceScore ? `${item.dataConfidenceScore}/100` : "-"}
                />
                <MiniRow label="Rischio" value={item.riskFlag ?? "-"} />
              </div>
            </motion.article>
          ))}
        </div>
      </section>

      <section className="surprise-panel">
        <div className="section-head">
          <div>
            <div className="eyebrow">
              <Sparkles size={16} />
              Possibili sorprese
            </div>
            <h2>Seconda fascia da monitorare</h2>
            <p>
              Questo ranking cerca paesi non necessariamente in cima al modello principale, ma con
              segnali nascosti interessanti: televoto sopra il composite, Spotify buono, edge positivo
              o posizione ideale da outsider.
            </p>
          </div>
        </div>

        <div className="surprise-grid">
          {topSurprises.map((song, index) => (
            <motion.article
              className="surprise-card"
              key={song.country}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.025 }}
            >
              <div className="surprise-card__top">
                <span>#{song.surprise?.surpriseRank}</span>
                <strong>{song.country}</strong>
                <em>{song.surprise?.surpriseBand}</em>
              </div>

              <div className="surprise-score">
                {formatDecimal(song.surprise?.surpriseScore)}
              </div>

              <div className="surprise-card__meta">
                <MiniRow label="Rank modello" value={song.surprise?.modelRank ?? "-"} />
                <MiniRow label="Confidence" value={song.surprise?.dataConfidenceScore ?? "-"} />
              </div>

              {song.surprise?.reasons?.length > 0 && (
                <div className="surprise-reasons">
                  {song.surprise.reasons.slice(0, 3).map((reason) => (
                    <span key={reason}>{reason}</span>
                  ))}
                </div>
              )}
            </motion.article>
          ))}
        </div>
      </section>

      <section className="toolbar">
        <div className="toolbar__search">
          <Search size={18} />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Cerca paese, artista o canzone..."
          />
        </div>

        <div className="toolbar__buttons">
          {[
            ["composite", "Punteggio"],
            ["televote", "Televoto"],
            ["jury", "Giuria"],
            ["top3", "Top 3"],
            ["top5", "Top 5"],
            ["youtube", "YouTube"],
            ["spotify", "Spotify"],
            ["surprise", "Sorprese"],
            ["growth", "Crescita"],
            ["views", "Views"],
            ["sheet", "Foglio"],
          ].map(([value, label]) => (
            <button
              key={value}
              className={sortMode === value ? "is-active" : ""}
              onClick={() => setSortMode(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      <section className="song-list">
        {filteredSongs.map((song, index) => {
          const composite = song.composite;
          const televote = song.televoteSignal;
          const jury = song.jurySignal;
          const probability = song.probability;
          const surprise = song.surprise;

          return (
            <motion.article
              className="song-card"
              key={song.country}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(index * 0.015, 0.25) }}
            >
              <div className="song-card__main">
                <div className="song-rank">#{composite?.modelRank ?? "-"}</div>

                <div className="song-info">
                  <div className="song-info__top">
                    <h2>{song.country}</h2>
                    <span className={getProfileClass(composite?.profile)}>
                      {getProfileLabel(composite?.profile)}
                    </span>
                  </div>

                  <p>{song.artist}</p>
                  <small>{song.song}</small>
                  <em>{getProfileText(composite?.profile)}</em>
                </div>

                <div className="song-score">
                  <span>Punteggio adjusted</span>
                  <strong className={getScoreClass(getAdjustedPunteggio(composite))}>
                    {formatDecimal(getAdjustedPunteggio(composite))}
                  </strong>
                  {getRawPunteggio(composite) !== getAdjustedPunteggio(composite) ? (
                    <small>Raw {formatDecimal(getRawPunteggio(composite))}</small>
                  ) : null}
                </div>
              </div>

              <div className="song-card__bars">
                <Bar label="Televoto" value={televote?.televoteSignalScore} tone="tele" />
                <Bar label="Giuria" value={jury?.jurySignalScore} tone="jury" />
                <Bar label="YouTube" value={song.youtubeScore?.youtubeScore} tone="youtube" />
                <Bar label="Spotify" value={song.spotifyScore?.spotifyScore} tone="spotify" />
              </div>

              <div className="song-card__metrics">
                <Metric
                  label="Top 3 stimata"
                  value={probability ? `${probability.top3ProbabilityPercent}%` : "-"}
                  sub="prudente"
                  icon={Trophy}
                />
                <Metric
                  label="Top 5 stimata"
                  value={probability ? `${probability.top5ProbabilityPercent}%` : "-"}
                  sub="prudente"
                  icon={BarChart3}
                />
                <Metric
                  label="Top 10 stimata"
                  value={probability ? `${probability.top10ProbabilityPercent}%` : "-"}
                  sub="prudente"
                  icon={LineChart}
                />
                <Metric
                  label="Score grezzo"
                  value={formatDecimal(getRawPunteggio(composite))}
                  sub="prima confidence"
                  icon={Gauge}
                />
                <Metric
                  label="Data confidence"
                  value={getConfidenceLabel(
                    composite?.dataConfidenceScore ?? song.dataConfidence?.dataConfidenceScore,
                    composite?.confidenceBand ?? song.dataConfidence?.confidenceBand
                  )}
                  sub={
                    composite?.warnings?.length
                      ? composite.warnings.join(" · ")
                      : song.dataConfidence?.warnings?.length
                        ? `${song.dataConfidence.warnings.length} warning`
                        : "ok"
                  }
                  icon={AlertTriangle}
                />
                  <Metric
                    label="Storico"
                    value={
                      composite?.historyScore !== undefined && composite?.historyScore !== null
                        ? formatDecimal(composite.historyScore)
                        : "-"
                    }
                    sub={
                      composite?.historyBand
                        ? composite.historyBand.replaceAll("_", " ")
                        : "-"
                    }
                    icon={LineChart}
                  />
                  <Metric
                    label="Performance"
                    value={
                      song.performance
                        ? formatDecimal(song.performance.performanceScore)
                        : "-"
                    }
                    sub={
                      song.performance?.dataStatus === "da_valutare"
                        ? "da valutare"
                        : song.performance?.confidenceBand ?? "-"
                    }
                    icon={Gauge}
                  />
                <Metric
                  label="Surprise"
                  value={surprise ? formatDecimal(surprise.surpriseScore) : "-"}
                  sub={surprise?.surpriseBand ?? "-"}
                  icon={Sparkles}
                />
                <Metric
                  label="Views YouTube"
                  value={formatNumber(song.youtube?.viewCount)}
                  sub={`+${formatNumber(song.trend?.viewsGained)} views`}
                  icon={Activity}
                />
                <Metric
                  label="Spotify"
                  value={song.spotify?.popularity ?? "-"}
                  sub={`Score ${formatDecimal(song.spotifyScore?.spotifyScore)}`}
                  icon={Music2}
                />
                <Metric
                  label="Giuria Sisal"
                  value={jury?.juryWinnerOdds ?? "-"}
                  sub={jury?.juryWinnerImpliedPercent ? `${jury.juryWinnerImpliedPercent}% implicita` : "-"}
                  icon={Users}
                />
              </div>

              {composite?.historyReasons?.length > 0 && (
                <div className="song-card__surprise">
                  <strong>Storico recente</strong>
                  <ul>
                    {composite.historyReasons.slice(0, 4).map((reason) => (
                      <li key={reason}>{reason}</li>
                    ))}
                  </ul>
                </div>
              )}

              {surprise?.reasons?.length > 0 && (
                <div className="song-card__surprise">
                  <strong>Perché può sorprendere</strong>
                  <div>
                    {surprise.reasons.slice(0, 4).map((reason) => (
                      <span key={reason}>{reason}</span>
                    ))}
                  </div>
                </div>
              )}
            </motion.article>
          );
        })}
      </section>
    </main>
  );
}