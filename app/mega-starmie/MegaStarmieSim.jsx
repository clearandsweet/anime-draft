"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import {
  ZERO_RETREAT, NONZERO_RETREAT, BASIC_TYPES, OUTCOMES, OUTCOMES_FIRST,
  parseDeckList, validateDeck, SAMPLE_DECK, simulate,
} from "./simulation.mjs";

// ─────────────────────────────────────────────────
// STORAGE (v6: Froslass replaces Dunsparce, Either % added — v5 runs left under their old key)
// ─────────────────────────────────────────────────

const RUNS_KEY = "combo-sim-runs-v8"; // v8: going first plays Carmine turn 1 + Pokémon Catcher gust (v7 runs kept under their key)
async function loadRuns() {
  try {
    const value = window.storage?.get
      ? (await window.storage.get(RUNS_KEY))?.value
      : window.localStorage.getItem(RUNS_KEY);
    const runs = JSON.parse(value || "[]");
    return Array.isArray(runs) ? runs.filter(run => run && typeof run.name === "string" && Number.isFinite(run.iterations)) : [];
  } catch { return []; }
}
async function saveRuns(runs) {
  try {
    if (window.storage?.set) await window.storage.set(RUNS_KEY, JSON.stringify(runs));
    else window.localStorage.setItem(RUNS_KEY, JSON.stringify(runs));
    return true;
  } catch { return false; }
}

// ─────────────────────────────────────────────────
// UI
// ─────────────────────────────────────────────────

const ITERS = [10000, 50000, 100000, 500000];
const METHOD_LABELS = {
  direct: "Direct in hand",
  via_call_bell: "Call Bell (2nd, turn 1)",
  via_secret_box: "Secret Box",
  via_pokegear: "Pokégear 3.0",
  via_meowth: "Meowth ex from hand",
  via_scoop_meowth: "Scoop Up → replay Meowth",
  via_ultraball_meowth: "Ultra Ball → Meowth",
  via_tatsugiri: "Tatsugiri (active)",
  via_catcher: "Pokémon Catcher heads (no Boss needed)",
};
const SECOND_KEYS = Object.keys(METHOD_LABELS).filter(k => k !== "via_catcher");
const FIRST_KEYS = ["direct", "via_secret_box", "via_pokegear", "via_meowth", "via_scoop_meowth", "via_ultraball_meowth", "via_catcher"];
const CARMINE_LABELS = { direct: "Carmine in hand", via_pokegear: "Pokégear 3.0", via_meowth: "Meowth ex from hand",
  via_ultraball_meowth: "Ultra Ball → Meowth", via_secret_box: "Secret Box" };
// Overall good start = P(go 2nd) × P(a Mega attacks turn 1 going 2nd) + P(go 1st) × P(critical, attack or decent going 1st).
// "Strict" uses only the critical going-first start. p2 is a fraction (0–1).
const P2_KEY = "combo-sim-p2";
const CARMINE_KEY = "combo-sim-carmine";
function overallOf(R, p2) {
  const t = R.total, e = R.either_success / t, ok = (R.c1_ok || 0) / t, opt = R.c1_success / t;
  const okE = (R.c1_eff ?? R.c1_ok ?? 0) / t, optE = (R.c1_eff_crit ?? R.c1_success) / t;
  return { good: 100 * (p2 * e + (1 - p2) * ok), strict: 100 * (p2 * e + (1 - p2) * opt),
    eff: 100 * (p2 * e + (1 - p2) * okE), effStrict: 100 * (p2 * e + (1 - p2) * optE) };
}
const COL = { overall: "#e6edf3", c1: "#4fc3f7", c2a: "#66bb6a", c2b: "#ff9800", c3: "#4dd0e1", either: "#ffd54f", bad: "#ef5350" };
// Outcome donut colors: one ramp per group, darkest = most common / most important
//   blue = attacks from a normal start · teal = attacks after a Meowth start
//   gray = no attack, normal start      · coral = no attack, Meowth start · green = Budew backup
const OUT_COL = {
  v_both: "#185FA5", v_starmie: "#378ADD", v_froslass: "#85B7EB",
  v_stuck_balloon: "#0F6E56", v_stuck_scoop: "#1D9E75", v_stuck_either: "#5DCAA5", v_stuck_box: "#04342C", v_stuck_both: "#9FE1CB", v_stuck_other: "#085041",
  b_budew: "#7CB342", b_stuck_budew: "#AED581",
  n_setup: "#5F5E5A", n_salvatore: "#888780", n_energy: "#B4B2A9", n_prized: "#D3D1C7",
  n_stuck_blocked: "#993C1D", n_stuck_noescape: "#D85A30", n_stuck_norescue: "#F0997B",
};

export default function App() {
  const [deckText, setDeckText] = useState(SAMPLE_DECK);
  const [results, setResults] = useState(null);
  const [running, setRunning] = useState(false);
  const [completed, setCompleted] = useState(0);
  const [storageNote, setStorageNote] = useState("");
  const job = useRef(null);
  const highlight = useRef(null);
  const editor = useRef(null);
  const [iterations, setIterations] = useState(100000);
  const [parseInfo, setParseInfo] = useState(null);
  const [error, setError] = useState(null);
  const [runName, setRunName] = useState("");
  const [savedRuns, setSavedRuns] = useState([]);
  const [hlRun, setHlRun] = useState(null);
  const [p2Pct, setP2Pct] = useState(87.5);
  const p2 = Math.min(100, Math.max(0, isNaN(p2Pct) ? 87.5 : p2Pct)) / 100;
  const [carmineMode, setCarmineMode] = useState("smart");
  const changeCarmine = (v) => { setCarmineMode(v); try { window.localStorage.setItem(CARMINE_KEY, v); } catch {} };
  const changeP2 = (v) => { setP2Pct(v); try { if (!isNaN(v)) window.localStorage.setItem(P2_KEY, String(v)); } catch {} };

  useEffect(() => {
    let active = true;
    loadRuns().then(runs => {
      if (!active) return;
      setSavedRuns(runs);
      try {
        const pct = parseFloat(window.localStorage.getItem(P2_KEY));
        if (Number.isFinite(pct)) setP2Pct(Math.min(100, Math.max(0, pct)));
        const mode = window.localStorage.getItem(CARMINE_KEY);
        if (mode === "always" || mode === "smart") setCarmineMode(mode);
      } catch { /* The calculator also works without storage. */ }
    });
    return () => {
      active = false;
      job.current?.worker?.terminate();
      job.current = null;
      window.clearTimeout(highlight.current);
    };
  }, []);

  function resetOutput() {
    setResults(null);
    setParseInfo(null);
    setError(null);
  }

  function restoreRun(prior) {
    if (job.current) return;
    resetOutput();
    setDeckText(prior.deckText);
    setRunName(prior.name);
    if (ITERS.includes(prior.iterations)) setIterations(prior.iterations);
    changeCarmine(prior.carmineMode === "always" ? "always" : "smart");
    changeP2(Number(prior.p2 ?? 87.5));
    editor.current?.focus();
  }

  function cancel() {
    job.current?.worker?.terminate();
    job.current = null;
    setRunning(false);
    setCompleted(0);
  }

  function run() {
    if (job.current) return;
    resetOutput();
    let cards;
    try {
      cards = parseDeckList(deckText);
      validateDeck(cards);
    } catch (cause) {
      setError(cause.message);
      return;
    }
    const sm = Object.create(null);
    for (const c of cards) { if (!sm[c.name]) sm[c.name] = { count: 0, type: c.type, isBasic: c.isBasic }; sm[c.name].count++; }
    setParseInfo(sm);

    const any = (t) => cards.some(c => c.type === t);
    const flags = {
      boss: any("boss"),
      starmie: any("staryu") && any("starmie"),
      froslass: any("snorunt") && any("froslass"),
      water: any("water_energy") || any("bubbly_water_energy"),
      ignition: any("ignition_energy"),
    };
    const basicCount = cards.filter(c => c.isBasic).length;
    const w = [`✓ ${basicCount} basic Pokémon identified`];
    const assumed = [...new Set(cards.filter(c => c.type === "basic_pokemon").map(c => c.name))];
    if (assumed.length) w.push(`⚠ Assumed Basic (not a known card — check it isn't an evolution): ${assumed.join(", ")}`);
    if (!flags.boss && !any("pokemon_catcher")) w.push("ℹ No Boss's Orders or Pokémon Catcher — the going-first critical start can't happen");
    if (!any("carmine")) w.push("ℹ No Carmine — going first never draws a new hand on turn 1");
    if (!any("staryu")) w.push("⚠ No Staryu — Combo 2 disabled");
    if (!any("starmie")) w.push("⚠ No Mega Starmie ex — Combo 2 disabled");
    if (!any("snorunt")) w.push("⚠ No Snorunt — Combo 3 disabled");
    if (!any("froslass")) w.push("⚠ No Mega Froslass ex — Combo 3 disabled");
    if (!any("salvatore")) w.push("⚠ No Salvatore found");
    if (!flags.water) w.push("⚠ No Water Energy (Basic or Bubbly)");
    if (!flags.ignition) w.push("ℹ No Ignition Energy — Combo 2b disabled");

    const task = { worker: null };
    job.current = task;
    setCompleted(0);
    setRunning(true);
    function finish({ result, completed, error }) {
      if (job.current !== task) return;
      if (completed !== undefined) {
        setCompleted(completed);
        return;
      }
      task.worker?.terminate();
      job.current = null;
      if (error) setError(error);
      else setResults({ ...result, warnings: w, iterations, flags, carmineMode, deckText });
      setRunning(false);
    }

    async function runInBatches() {
      task.worker?.terminate();
      task.worker = null;
      try {
        const result = await simulate(cards, iterations, carmineMode, async (completed) => {
          finish({ completed });
          await new Promise(resolve => setTimeout(resolve, 0));
          if (job.current !== task) throw new Error("Cancelled");
        }, 200);
        finish({ result });
      } catch (cause) {
        finish({ error: cause.message });
      }
    }

    try {
      const worker = new Worker(new URL("./simulation.worker.mjs", import.meta.url), { type: "module" });
      task.worker = worker;
      worker.onmessage = ({ data }) => finish(data);
      worker.onerror = (event) => {
        event.preventDefault();
        if (task.worker === worker && job.current === task) void runInBatches();
      };
      worker.postMessage({ cards, iterations, carmineMode });
    } catch {
      // Some browsers block workers. Keep those tabs responsive as well.
      void runInBatches();
    }
  }

  const storeRuns = useCallback(async (runs) => {
    setSavedRuns(runs);
    const saved = await saveRuns(runs);
    setStorageNote(saved ? "" : "Browser storage is unavailable. Changes to run history will last only until you leave this page.");
  }, []);

  const saveRun = useCallback(async () => {
    if (!results) return;
    const p = (n, t) => ((n / t) * 100).toFixed(2);
    const t = results.total;
    const oc = results.outcome || {};
    const outcome = Object.fromEntries(OUTCOMES.map(o => [o.k, +((100 * (oc[o.k] || 0)) / t).toFixed(3)]));
    const mStart = OUTCOMES.filter(o => o.g[1] === "s").reduce((s, o) => s + (oc[o.k] || 0), 0);
    const mAtk = OUTCOMES.filter(o => o.g === "vs").reduce((s, o) => s + (oc[o.k] || 0), 0);
    const nr = {
      outcome, meowthAttack: mStart ? ((100 * mAtk) / mStart).toFixed(1) : "—",
      id: Date.now(), name: runName.trim() || `Run ${savedRuns.length + 1}`,
      timestamp: new Date().toLocaleString(), iterations: results.iterations || t,
      deckText: results.deckText,
      c1: p(results.c1_success, t), c1ok: p(results.c1_ok, t), c1atk: p(results.c1_attack, t),
      carmineMode: results.carmineMode || "smart",
      carmine: p(results.carmine, t), carmineAtk: results.carmine ? ((100 * results.carmine_attack) / results.carmine).toFixed(2) : "—",
      outcomeFirst: Object.fromEntries(OUTCOMES_FIRST.map(o => [o.k, +((100 * (results.outcomeFirst?.[o.k] || 0)) / t).toFixed(3)])),
      c2a: p(results.c2a_success, t), c2b: p(results.c2b_success, t), c3: p(results.c3_success, t),
      either: p(results.either_success, t),
      overall: overallOf(results, p2).good.toFixed(2), eff: overallOf(results, p2).eff.toFixed(2), p2: (p2 * 100).toFixed(1),
      meowthStuck: p(results.meowth_stuck, t),
      meowthNoRescue: p(results.meowth_no_rescue, t),
      avgMull: (results.mulligans / t).toFixed(3),
    };
    setResults(r => (r === results ? { ...r, savedId: nr.id } : r));
    setRunName("");
    setHlRun(nr.id);
    window.clearTimeout(highlight.current);
    highlight.current = window.setTimeout(() => setHlRun(null), 2000);
    await storeRuns([nr, ...savedRuns]);
  }, [results, runName, savedRuns, p2, storeRuns]);

  const delRun = (id) => storeRuns(savedRuns.filter(r => r.id !== id));
  function clearRuns() {
    if (window.confirm("Clear all saved runs from this browser?")) void storeRuns([]);
  }

  const pct = (n, t) => ((n / t) * 100).toFixed(2);
  const frac = (n, t) => `${n.toLocaleString()} / ${t.toLocaleString()}`;

  const tc = (type) => {
    if (type === "latias_ex") return "#b388ff";
    if (type === "tatsugiri") return "#80cbc4";
    if (type === "mew_ex") return "#f48fb1";
    if (type === "snorunt") return "#4dd0e1";
    if (BASIC_TYPES.has(type)) return "#4fc3f7";
    if (["carmine", "salvatore", "boss", "hilda", "lillies", "pokemon_catcher"].includes(type)) return "#ff8a65";
    if (["wally", "judge", "lucian"].includes(type)) return "#a1887f";
    if (type === "water_energy" || type === "bubbly_water_energy") return "#29b6f6";
    if (type === "ignition_energy") return "#ff7043";
    if (["pokegear", "pokepad", "poffin", "ultra_ball", "nest_ball", "energy_search", "call_bell", "secret_box"].includes(type)) return "#ce93d8";
    if (["switch_card", "air_balloon", "scoop_up", "surfing_beach"].includes(type)) return "#aed581";
    if (type === "starmie") return "#7986cb";
    if (type === "froslass") return "#80deea";
    if (type === "evolution_pokemon") return "#ffa726";
    return "#555";
  };

  const bestOf = (k, fn) => {
    const v = savedRuns.map(r => parseFloat(r[k])).filter(x => !isNaN(x));
    return v.length ? fn(...v) : null;
  };
  const bests = savedRuns.length > 1 ? {
    c1: bestOf("c1", Math.max), c1ok: bestOf("c1ok", Math.max), c1atk: bestOf("c1atk", Math.max), carmAtk: bestOf("carmineAtk", Math.max), c2a: bestOf("c2a", Math.max), c2b: bestOf("c2b", Math.max),
    c3: bestOf("c3", Math.max), either: bestOf("either", Math.max), overall: bestOf("overall", Math.max), eff: bestOf("eff", Math.max),
    ms: bestOf("meowthStuck", Math.min), ma: bestOf("meowthAttack", Math.max),
  } : null;

  const R = results;

  return (
    <div className="combo-sim" style={S.root}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Mono:wght@400;700&display=swap');
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes flash{0%{background:rgba(79,195,247,0.15)}100%{background:transparent}}
        *{box-sizing:border-box}
        ::-webkit-scrollbar{width:6px}
        ::-webkit-scrollbar-thumb{background:#30363d;border-radius:3px}
        .sim-grid{display:grid;grid-template-columns:370px 1fr;gap:20px;max-width:1280px;margin:0 auto}
        .combo-sim :focus-visible{outline:2px solid #79c0ff!important;outline-offset:3px}
        .combo-sim button:disabled{opacity:.65;cursor:default!important}
        .combo-sim .combo-setting>div{flex-shrink:0}
        .combo-sim .combo-setting input{flex-shrink:0}
        .combo-sim button:enabled:hover{filter:brightness(1.18)}
        @media (max-width:860px){.sim-grid{grid-template-columns:minmax(0,1fr)}}
        @media (max-width:500px){
          .combo-sim{padding:34px 12px 18px!important;overflow-wrap:anywhere}
          .combo-sim h1{font-size:clamp(17px,5.4vw,24px)!important}
          .combo-sim .sim-grid>div{padding:14px!important}
          .combo-sim button{min-height:40px;white-space:nowrap;overflow-wrap:normal}
          .combo-sim .combo-setting{flex-direction:column;align-items:flex-start!important}
          .combo-sim .combo-setting span{font-size:12px!important;line-height:1.5}
          .combo-sim .combo-setting button{min-width:90px;font-size:13px}
          .combo-sim input,.combo-sim textarea{font-size:16px!important}
          .combo-sim textarea{height:210px!important}
        }
        @media(prefers-reduced-motion:reduce){.combo-sim *{animation:none!important}}
      `}</style>

      <header style={S.hdr}>
        <div style={S.pb}><div style={S.pbc}/></div>
        <h1 style={S.ttl}>COMBO SIMULATOR</h1>
        <p style={S.stl}>Pokémon TCG · Opening Hand Monte Carlo</p>
      </header>

      <div className="sim-grid">
        <div style={S.left}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:12}}>
            <label htmlFor="combo-deck" style={S.l1}>DECK LIST</label>
            <button type="button" style={S.ib} disabled={running || deckText === SAMPLE_DECK} onClick={() => {
              resetOutput();
              setDeckText(SAMPLE_DECK);
              editor.current?.focus();
            }}>Example deck</button>
          </div>
          <p style={S.hint}>Paste the PTCGL export as-is (Limitless works too). Section headers (Pokémon:, Trainer:, Energy:) ensure correct basic detection.</p>
          <textarea ref={editor} id="combo-deck" style={S.ta} value={deckText} disabled={running} onChange={e => {
            resetOutput();
            setDeckText(e.target.value);
          }} spellCheck={false}/>

          <div style={{marginTop:10}}>
            <label htmlFor="combo-name" style={S.l2}>RUN NAME</label>
            <input id="combo-name" maxLength={80} style={S.ni} value={runName} onChange={e => setRunName(e.target.value)} placeholder="e.g. 3 Mew, 2 Beach…" spellCheck={false}/>
          </div>
          <div style={{marginTop:10}}>
            <label htmlFor="combo-p2" style={S.l2}>GOING SECOND % OF GAMES</label>
            <div className="combo-setting" style={{display:"flex",alignItems:"center",gap:8}}>
              <input id="combo-p2" type="number" min="0" max="100" step="0.5" style={{...S.ni,width:90}} value={isNaN(p2Pct) ? "" : p2Pct}
                onChange={e => changeP2(parseFloat(e.target.value))} onBlur={() => changeP2(Math.round(p2 * 1000) / 10)}/>
              <span style={{fontSize:10,color:"#94a3b4"}}>Weights the overall estimate. Default 87.5, for a deck that chooses to go second.</span>
            </div>
          </div>
          <div style={{marginTop:10}}>
            <label style={S.l2}>CARMINE GOING FIRST</label>
            <div className="combo-setting" style={{display:"flex",alignItems:"center",gap:8}}>
              <div style={{display:"flex",gap:3}}>
                {[["smart","Smart"],["always","Always"]].map(([k,l]) => (
                  <button key={k} style={{...S.ib,...(carmineMode===k?S.iba:{})}} disabled={running} aria-pressed={carmineMode===k} onClick={() => { if (k !== carmineMode) resetOutput(); changeCarmine(k); }}>{l}</button>))}
              </div>
              <span style={{fontSize:10,color:"#94a3b4"}}>Smart keeps the opening hand when it already sets up a turn-2 attack. Always plays Carmine whenever it can be reached.</span>
            </div>
          </div>

          <div style={S.cr}>
            <div>
              <label style={S.l2}>ITERATIONS</label>
              <div style={{display:"flex",gap:3,marginTop:3}}>
                {ITERS.map(n => <button key={n} style={{...S.ib,...(iterations===n?S.iba:{})}} disabled={running} aria-pressed={iterations===n} onClick={() => setIterations(n)}>{n>=1000?`${n/1000}K`:n}</button>)}
              </div>
            </div>
            <button style={{...S.rb,...(running?{background:"#953833"}:{})}} onClick={running ? cancel : run}>
              {running ? "Cancel" : "▶ RUN"}
            </button>
          </div>

          {running && (
            <div role="status" style={{marginTop:12,fontSize:12,color:"#b6deff"}}>
              <progress value={completed} max={iterations} aria-label="Simulation progress" style={{width:"100%",accentColor:"#4fc3f7"}}/>
              {completed.toLocaleString()} / {iterations.toLocaleString()} hands · {Math.floor(completed / iterations * 100)}%
            </div>
          )}
          {error && <div style={S.err} role="alert">{error}</div>}
          {storageNote && <div style={S.wrn} role="alert">{storageNote}</div>}

          {parseInfo && (
            <div style={S.pw}>
              <label style={S.l2}>PARSED ({Object.values(parseInfo).reduce((a,b) => a+b.count, 0)} cards · {Object.values(parseInfo).filter(x=>x.isBasic).reduce((a,b)=>a+b.count,0)} basics)</label>
              <div style={S.pl}>
                {Object.entries(parseInfo).map(([name, info]) => (
                  <div key={name} style={{...S.pr, borderLeft:`3px solid ${tc(info.type)}`}}>
                    <span style={S.pc}>{info.count}×</span>
                    <span style={S.pn}>{name}</span>
                    {info.isBasic && <span style={{...S.pt, color:"#4fc3f7"}}>
                      {ZERO_RETREAT.has(info.type)?"BASIC·0RC":NONZERO_RETREAT.has(info.type)?"BASIC·RC":"BASIC?"}
                    </span>}
                    {(info.type==="starmie"||info.type==="froslass") && <span style={{...S.pt,color:"#80deea"}}>MEGA·TARGET</span>}
                    {info.type==="evolution_pokemon" && <span style={{...S.pt,color:"#ffa726"}}>EVOL</span>}
                    {(info.type==="water_energy"||info.type==="bubbly_water_energy") && <span style={{...S.pt,color:"#29b6f6"}}>{"{W}"}</span>}
                    {info.type==="ignition_energy" && <span style={{...S.pt,color:"#ff7043"}}>{"{C}/{C}{C}{C}"}</span>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div style={S.right}>
          {!results && !running && (
            <div style={S.emp}>
              <div style={{fontSize:48,opacity:.25}}>⚡</div>
              <p style={S.ept}>Paste your deck list and hit Run</p>
              <div style={{display:"flex",flexDirection:"column",gap:8,width:"100%",maxWidth:500,marginTop:6}}>
                <CB c={COL.c1} t="COMBO 1 — Going First (your turn 2)" d="Turn 1: Carmine (set up the board, then a new hand of 5), unless your hand already sets up a turn-2 attack (Smart, the default) — or every time (Always). Critical: a Mega attacks on turn 2 with energy + a gust (Boss's Orders, or Pokémon Catcher heads so Hilda / Salvatore can be the Supporter). Also counted: a Mega attacks with no gust, and Boss or Hilda for turn 2."/>
                <CB c={COL.c2a} t="COMBO 2a — Water → Mega Starmie ex (2nd)" d="Staryu + Basic or Bubbly {W} + Salvatore → Jet Blow. Starmie not all prized."/>
                <CB c={COL.c2b} t="COMBO 2b — Ignition → Mega Starmie ex (2nd)" d="Ignition on the Evolution = {C}{C}{C} → Nebula Beam."/>
                <CB c={COL.c3} t="COMBO 3 — Water → Mega Froslass ex (2nd)" d="Snorunt + Basic or Bubbly {W} + Salvatore → Resentful Refrain. Ignition can't pay {W}."/>
                <CB c={COL.either} t="EITHER — Starmie or Froslass attacks T1 (2nd)" d="The same game succeeds at Combo 2 (Water or Ignition) or Combo 3 — not the sum, overlap counted once."/>
                <CB c={COL.bad} t="DIAGNOSTIC: Forced Start Meowth" d="All basics in the opening hand are Meowth ex (1 or 2+), so Meowth starts Active. 'No rescue' = no other Basic in hand and no Nest Ball / Poffin / Ultra Ball / Poké Pad that can bench one this turn, so Meowth has nothing to switch or retreat to."/>
              </div>
              <div style={{marginTop:12,padding:"10px 12px",background:"#0d1117",borderRadius:8,border:"1px solid #21262d",maxWidth:500,width:"100%"}}>
                <label style={S.l2}>KEY MECHANICS</label>
                <p style={{fontSize:11,color:"#8b949e",margin:"4px 0 0",lineHeight:1.6}}>
                  <strong style={{color:"#4fc3f7"}}>Moving Active:</strong> Switch, Scoop Up Cyclone, one Surfing Beach swap (Water → Water), plus one free retreat (Mew ex or Budew 0RC, Air Balloon, Latias ex).<br/>
                  <strong style={{color:"#29b6f6"}}>Water:</strong> Basic or Bubbly {"{W}"} in hand, or Energy Search → Basic {"{W}"} (can’t fetch Bubbly).<br/>
                  <strong style={{color:"#f48fb1"}}>Mew ex:</strong> 0RC pivot. Memory Helix copying isn’t a separate route — it never adds a T1 line Mew’s free retreat doesn’t already give.<br/>
                  <strong style={{color:"#ce93d8"}}>Resources:</strong> Each search card, Switch, Scoop and Balloon is spent once per plan.<br/>
                  <strong style={{color:"#ce93d8"}}>Discards:</strong> Ultra Ball (2) and Secret Box (3) are paid only with cards that turn’s combo doesn’t use.<br/>
                  <strong style={{color:"#e6edf3"}}>Overall:</strong> going-second share × (a Mega attacks turn 1 going second) + going-first share × (good start going first: critical, Mega attacks, or decent).<br/>
                  <strong style={{color:"#e6edf3"}}>Effective (headline):</strong> the overall rate, but a forced Meowth ex start counts only if Meowth gets out of the Active Spot and a Mega still attacks at the first chance (turn 1 going second; turn 2 going first, with the switch or retreat on turn 1 or 2). Going second this changes nothing, since attacking turn 1 already means Meowth got out; going first, a Meowth start that only reaches Boss / Hilda / Salvatore for turn 2 no longer counts.<br/>
                  <strong style={{color:"#4fc3f7"}}>Going first:</strong> turn 1 = items, abilities, bench, 1 attachment, 1 retreat; turn 2 = Supporter, 2nd attachment, evolve, attack. A spare attachment can pay a 1-energy retreat. Ignition is discarded at the end of its turn, so it only powers turn 2 as the turn-2 attachment.<br/>
                  <strong style={{color:"#ff8a65"}}>Carmine:</strong> Smart (default) skips it when the opening hand, without the turn-2 draw, already sets up a Mega attack on turn 2; otherwise (and always under Always) it is played turn 1 going first if it can be reached (hand, Pokégear, Meowth ex, Ultra Ball → Meowth, Secret Box). Before it: bench basics, search to the Bench, the turn-1 attachment, Air Balloon, Stadium. Then the hand is discarded (a Boss or Mega in it is lost) and 5 new cards can still be used on turn 1.<br/>
                  <strong style={{color:"#ff8a65"}}>Pokémon Catcher:</strong> an Item, so the Supporter stays free. Played turn 2 before choosing the Supporter, one at a time until heads (50% each).<br/>
                  <strong style={{color:"#ce93d8"}}>Scoop Up:</strong> also rescues a stranded Active Meowth ex — Scoop it, promote, replay it for Last-Ditch Catch.<br/>
                  <strong style={{color:"#ef5350"}}>Prizing:</strong> The Mega must be in the deck (not prized, not in hand) for Salvatore.
                </p>
              </div>
            </div>
          )}

          {running && (
            <div style={S.emp}>
              <div style={{width:32,height:32,border:"3px solid #30363d",borderTop:"3px solid #4fc3f7",borderRadius:"50%",animation:"spin .8s linear infinite"}}/>
              <p style={S.ept}>Running {(iterations/1000).toFixed(0)}K simulations…</p>
            </div>
          )}

          {results && !running && (
            <div style={{display:"flex",flexDirection:"column",gap:16}}>
              {results.warnings?.length > 0 && (
                <div style={S.wrn}>{results.warnings.map((w,i) => <div key={i}>{w}</div>)}</div>
              )}

              <div style={S.saveBar}>
                <div style={{fontSize:11,color:"#8b949e",flex:1}}>{runName.trim()?`"${runName.trim()}" · `:""}{(R.iterations/1000).toFixed(0)}K hands</div>
                <button style={S.saveBtn} onClick={saveRun}>{R.savedId && savedRuns.some(r => r.id === R.savedId) ? "Save a copy" : "Save run"}</button>
              </div>

              {(() => {
                const o = overallOf(R, p2), lo = overallOf(R, 0.85).eff, hi = overallOf(R, 0.90).eff;
                const hasEff = R.c1_eff != null;
                return <ST l={`Effective success · ${(p2 * 100).toFixed(1)}% going second · Meowth-adjusted`} v={`${(hasEff ? o.eff : o.good).toFixed(2)}%`}
                  s={hasEff ? `before the Meowth adjustment: ${o.good.toFixed(2)}% · at 85%: ${lo.toFixed(2)}% · at 90%: ${hi.toFixed(2)}% · strict (1st critical only): ${o.effStrict.toFixed(2)}%`
                    : `at 85%: ${overallOf(R, 0.85).good.toFixed(2)}% · at 90%: ${overallOf(R, 0.90).good.toFixed(2)}%`} c={COL.overall} big/>;
              })()}
              <ST l="Either: Starmie or Froslass attacks T1 (2nd)" v={`${pct(R.either_success,R.total)}%`} s={frac(R.either_success, R.total)} c={COL.either}/>

              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:10}}>
                <ST l="Combo 2a: Water → Mega Starmie (2nd)" v={`${pct(R.c2a_success,R.total)}%`} s={frac(R.c2a_success, R.total)} c={COL.c2a}/>
                <ST l="Combo 2b: Ignition → Mega Starmie (2nd)" v={`${pct(R.c2b_success,R.total)}%`} s={frac(R.c2b_success, R.total)} c={COL.c2b}/>
                <ST l="Combo 3: Water → Mega Froslass (2nd)" v={`${pct(R.c3_success,R.total)}%`} s={frac(R.c3_success, R.total)} c={COL.c3}/>
                <ST l="Combo 1: critical turn 2 (1st)" v={`${pct(R.c1_success,R.total)}%`} s={`Mega + energy + gust · ${pct(R.c1_attack,R.total)}% a Mega attacks · ${pct(R.c1_ok,R.total)}% good start`} c={COL.c1}/>
              </div>

              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(200px,1fr))",gap:10}}>
                <ST l={`Carmine on turn 1 (1st) · ${R.carmineMode === "always" ? "always" : "smart"}`} v={`${pct(R.carmine,R.total)}%`} s={R.carmineMode === "always" ? `${frac(R.carmine, R.total)} going-first games` : `kept the hand instead in ${pct(R.carmine_skip || 0,R.total)}% (attack already set up)`} c="#ff8a65"/>
                <ST l="After Carmine: a Mega attacks turn 2" v={R.carmine ? `${pct(R.carmine_attack,R.carmine)}%` : "—"} s={R.carmine ? `of Carmine games · ${frac(R.carmine_attack, R.carmine)}` : "Carmine never reached"} c="#ff8a65"/>
                <ST l="After Carmine: critical turn 2" v={R.carmine ? `${pct(R.carmine_crit,R.carmine)}%` : "—"} s={R.carmine ? `of Carmine games · ${frac(R.carmine_crit, R.carmine)}` : "Carmine never reached"} c="#ff8a65"/>
              </div>

              <OutcomeBreakdown R={R} prev={savedRuns.find(r => r.outcome && r.id !== R.savedId)}/>
              <OutcomeFirst R={R} prev={savedRuns.find(r => r.outcomeFirst && r.id !== R.savedId)}/>

              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(140px,1fr))",gap:10}}>
                <ST l="Forced Start Meowth" v={`${pct(R.meowth_stuck,R.total)}%`} s={R.stuck_excused2 != null ? `still a success: ${pct(R.stuck_excused2,R.total)}% going 2nd · ${pct(R.stuck_excused1,R.total)}% going 1st` : `${R.meowth_stuck.toLocaleString()} games`} c={COL.bad} dg/>
                <ST l="Stuck (No Rescue)" v={`${pct(R.meowth_no_rescue,R.total)}%`} s="Forced Meowth start with no other Basic in hand and no search card that can bench one on turn 1." c={COL.bad} dg/>
                <ST l="Starmie Prized" v={`${pct(R.starmie_prized,R.total)}%`} s={`${R.starmie_prized.toLocaleString()}`} c="#7986cb" dg/>
                <ST l="Froslass Prized" v={`${pct(R.froslass_prized,R.total)}%`} s={`${R.froslass_prized.toLocaleString()}`} c="#80deea" dg/>
                <ST l="Avg Mulligans" v={(R.mulligans/R.total).toFixed(3)} s={`${R.mulligans.toLocaleString()} total`} c="#ffa726"/>
              </div>

              <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(240px,100%),1fr))",gap:10}}>
                <BD t="Combo 2a Paths" d={R.c2a} tot={R.c2a_success} st={R.total} c={COL.c2a}/>
                <BD t="Combo 2b Paths" d={R.c2b} tot={R.c2b_success} st={R.total} c={COL.c2b}/>
                <BD t="Combo 3 Paths" d={R.c3} tot={R.c3_success} st={R.total} c={COL.c3}/>
                <BD t="Combo 1 critical · how the gust was found" d={R.c1} tot={R.c1_success} st={R.total} c={COL.c1} keys={FIRST_KEYS}/>
                <BD t="Carmine on turn 1 · how it was found" d={R.carmineRoute} tot={R.carmine} st={R.total} c="#ff8a65" labels={CARMINE_LABELS}/>
              </div>

              <div style={{padding:12,background:"#0d1117",borderRadius:8,border:"1px solid #21262d"}}>
                <label style={S.l2}>SEARCH CHAINS MODELED</label>
                <div style={{display:"flex",flexDirection:"column",gap:5,marginTop:4}}>
                  <CH i="🎁" f="Secret Box (ACE SPEC)" t="Discard 3 → Salvatore + Balloon + best Item"/>
                  <CH i="🃏" f="Carmine (going first)" t="Turn 1: set up, then discard hand → draw 5"/>
                  <CH i="🪝" f="Pokémon Catcher" t="Turn 2 Item: heads → gust, Supporter still free"/>
                  <CH i="🔔" f="Call Bell" t="Going second, turn 1 only → any Supporter (Combos 2/3)"/>
                  <CH i="📋" f="Pokégear 3.0" t="Top 7 → Supporter (extra copies see a reshuffled deck)"/>
                  <CH i="🐱" f="Meowth ex" t="Played from hand to Bench → Supporter"/>
                  <CH i="🌀" f="Scoop Up → Meowth" t="Scoop the Active Meowth, promote, replay it → Supporter"/>
                  <CH i="🔗" f="Ultra Ball → Meowth" t="Hand → Bench → Supporter"/>
                  <CH i="🔵" f="Ultra Ball (-2)" t="Any Pokémon → hand"/>
                  <CH i="🍪" f="Poffin" t="Up to 2 Basics ≤70 HP → Bench (Staryu, Snorunt)"/>
                  <CH i="⚡" f="Energy Search" t="Basic {W} → hand (not Bubbly / Ignition)"/>
                  <CH i="🔄" f="Switch / Scoop Up Cyclone" t="Swap Active (not a retreat)"/>
                  <CH i="🏖️" f="Surfing Beach" t="Once: Active Water ↔ Benched Water"/>
                  <CH i="🏃" f="0 Retreat (Mew ex)" t="Free retreat if it's Active"/>
                  <CH i="🎯" f="Prize gate" t="Mega must be in deck, not prized / in hand"/>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {savedRuns.length > 0 && (
        <div style={S.histSec}>
          <div style={S.histHdr}>
            <div>
              <label style={S.l1}>RUN HISTORY</label>
              <p style={{fontSize:11,color:"#94a3b4",margin:"2px 0 0"}}>{savedRuns.length} saved · best values highlighted</p>
            </div>
            <button style={S.clrBtn} onClick={clearRuns}>CLEAR ALL</button>
          </div>
          <div style={S.tblWrap}>
            <table style={S.tbl}>
              <thead><tr>
                <th style={{...S.th,minWidth:140,textAlign:"left"}}>Name</th>
                <th style={{...S.th,minWidth:50}}>Iters</th>
                <th style={{...S.th,minWidth:70,color:COL.overall}}>Effective<br/><span style={S.thSub}>Meowth-adj.</span></th>
                <th style={{...S.th,minWidth:70,color:COL.overall}}>Overall<br/><span style={S.thSub}>good start</span></th>
                <th style={{...S.th,minWidth:70,color:COL.either}}>Either<br/><span style={S.thSub}>Star/Fros</span></th>
                <th style={{...S.th,minWidth:70,color:COL.c2a}}>C2a<br/><span style={S.thSub}>Water</span></th>
                <th style={{...S.th,minWidth:70,color:COL.c2b}}>C2b<br/><span style={S.thSub}>Ignition</span></th>
                <th style={{...S.th,minWidth:70,color:COL.c3}}>C3<br/><span style={S.thSub}>Froslass</span></th>
                <th style={{...S.th,minWidth:60,color:COL.c1}}>1st<br/><span style={S.thSub}>critical</span></th>
                <th style={{...S.th,minWidth:60,color:COL.c1}}>1st<br/><span style={S.thSub}>Mega atk</span></th>
                <th style={{...S.th,minWidth:60,color:COL.c1}}>1st<br/><span style={S.thSub}>good</span></th>
                <th style={{...S.th,minWidth:60,color:"#ff8a65"}}>Carm<br/><span style={S.thSub}>T1 / atk</span></th>
                <th style={{...S.th,minWidth:60,color:COL.bad}}>Forced<br/><span style={S.thSub}>Meowth</span></th>
                <th style={{...S.th,minWidth:60,color:"#1D9E75"}}>M→Atk<br/><span style={S.thSub}>of M starts</span></th>
                <th style={{...S.th,minWidth:50}}>Mull</th>
                <th style={{...S.th,width:32}}></th>
              </tr></thead>
              <tbody>
                {savedRuns.map(r => {
                  const hl = r.id === hlRun;
                  return (
                    <tr key={r.id} style={{background:hl?"rgba(79,195,247,0.08)":"transparent",animation:hl?"flash 2s ease":"none"}}>
                      <td style={{...S.td,textAlign:"left"}}>
                        <div style={{fontWeight:600,color:"#e6edf3",fontSize:11}}>{r.name}{r.carmineMode === "always" ? <span style={{color:"#ff8a65",fontWeight:400}}> · Carmine always</span> : null}</div>
                        <div style={{fontSize:10,color:"#8b949e",marginTop:1}}>{r.timestamp}</div>
                        {r.deckText && <button type="button" style={{...S.ib,marginTop:5}} disabled={running}
                          aria-label={`Load deck and settings for ${r.name}`} onClick={() => restoreRun(r)}>Load deck</button>}
                      </td>
                      <td style={S.td}>{(r.iterations/1000).toFixed(0)}K</td>
                      <TDC v={r.eff} best={bests?.eff} color={COL.overall}/>
                      <TDC v={r.overall} best={bests?.overall} color={COL.overall}/>
                      <TDC v={r.either} best={bests?.either} color={COL.either}/>
                      <TDC v={r.c2a} best={bests?.c2a} color={COL.c2a}/>
                      <TDC v={r.c2b} best={bests?.c2b} color={COL.c2b}/>
                      <TDC v={r.c3} best={bests?.c3} color={COL.c3}/>
                      <TDC v={r.c1} best={bests?.c1} color={COL.c1}/>
                      <TDC v={r.c1atk} best={bests?.c1atk} color={COL.c1}/>
                      <TDC v={r.c1ok} best={bests?.c1ok} color={COL.c1}/>
                      <td style={{...S.td,color:"#ff8a65",fontWeight:700,fontSize:11}}>{r.carmine ?? "—"}% / {r.carmineAtk}{r.carmineAtk === "—" ? "" : "%"}</td>
                      <TDC v={r.meowthStuck} best={bests?.ms} color={COL.bad}/>
                      <TDC v={r.meowthAttack} best={bests?.ma} color="#1D9E75"/>
                      <td style={S.td}>{r.avgMull}</td>
                      <td style={{...S.td,padding:"6px 2px"}}><button style={S.delBtn} onClick={() => delRun(r.id)} aria-label={`Delete ${r.name}`} title="Delete">✕</button></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {savedRuns.length >= 2 && (
            <div style={S.deltaBox}>
              <label style={S.l2}>LATEST vs PREVIOUS</label>
              <div style={{display:"flex",gap:14,flexWrap:"wrap",marginTop:4}}>
                <DC label="Effective" a={savedRuns[0].eff} b={savedRuns[1].eff} higher/>
                <DC label="Overall" a={savedRuns[0].overall} b={savedRuns[1].overall} higher/>
                <DC label="Either" a={savedRuns[0].either} b={savedRuns[1].either} higher/>
                <DC label="1st crit" a={savedRuns[0].c1} b={savedRuns[1].c1} higher/>
                <DC label="1st atk" a={savedRuns[0].c1atk} b={savedRuns[1].c1atk} higher/>
                <DC label="1st ok" a={savedRuns[0].c1ok} b={savedRuns[1].c1ok} higher/>
                <DC label="C2a" a={savedRuns[0].c2a} b={savedRuns[1].c2a} higher/>
                <DC label="C2b" a={savedRuns[0].c2b} b={savedRuns[1].c2b} higher/>
                <DC label="C3" a={savedRuns[0].c3} b={savedRuns[1].c3} higher/>
                <DC label="Forced Meowth" a={savedRuns[0].meowthStuck} b={savedRuns[1].meowthStuck} higher={false}/>
                <DC label="M→Atk" a={savedRuns[0].meowthAttack} b={savedRuns[1].meowthAttack} higher/>
              </div>
              <div style={{fontSize:10,color:"#94a3b4",marginTop:6}}>“{savedRuns[0].name}” vs “{savedRuns[1].name}”</div>
            </div>
          )}
        </div>
      )}

      <footer style={{textAlign:"center",fontSize:9,color:"#30363d",marginTop:20,letterSpacing:".04em"}}>
        Monte Carlo · PTCGL-format parsing · mulligan → prizes → draw → resource-aware plan search (one retreat/turn, each card spent once)
      </footer>
    </div>
  );
}

// ── Outcome donuts ──
function arcPath(r0, r1, a0, a1) {
  const g = Math.min(0.009, (a1 - a0) / 4); a0 += g; a1 -= g;           // small surface gap between slices
  const P = (r, a) => `${(150 + r * Math.sin(a)).toFixed(2)},${(150 - r * Math.cos(a)).toFixed(2)}`;
  const L = a1 - a0 > Math.PI ? 1 : 0;
  return `M${P(r1, a0)}A${r1},${r1} 0 ${L} 1 ${P(r1, a1)}L${P(r0, a1)}A${r0},${r0} 0 ${L} 0 ${P(r0, a0)}Z`;
}
function Delta({ d, goodUp, size = 9.5 }) {
  if (d == null || isNaN(d)) return null;
  const r = Math.round(d * 100) / 100;
  const col = r === 0 ? "#6e7681" : (r > 0) === goodUp ? "#66bb6a" : "#ef5350";
  return <span style={{fontSize:size,color:col,fontVariantNumeric:"tabular-nums",marginLeft:6,whiteSpace:"nowrap"}}>{r > 0 ? "+" : r < 0 ? "−" : "±"}{Math.abs(r).toFixed(2)}</span>;
}
function Donut({ rings, center, sub, fmt, delta, maxW = 280 }) {
  const [hov, setHov] = useState(null);
  const dr = delta == null ? null : Math.round(delta.d * 100) / 100;
  return (
    <div>
      <svg viewBox="0 0 300 300" style={{width:"100%",maxWidth:maxW,display:"block",margin:"0 auto"}} role="img" aria-label={`${center} ${sub}`}>
        {rings.map((rg, ri) => {
          const live = rg.items.filter(x => x.n > 0);
          let a = 0;
          return live.map(it => {
            const a1 = a + 2 * Math.PI * it.n / rg.total;
            const d = live.length === 1 ? arcPath(rg.r0, rg.r1, 0, 2 * Math.PI - 0.0001) : arcPath(rg.r0, rg.r1, a, a1);
            a = a1;
            const msg = `${it.label}: ${fmt(it.n, rg.total)}`;
            return <path key={`${ri}-${it.k}`} d={d} fill={it.color} style={{cursor:"pointer"}} onMouseEnter={() => setHov(msg)} onClick={() => setHov(msg)}><title>{msg}</title></path>;
          });
        })}
        <text x="150" y={dr == null ? 150 : 143} textAnchor="middle" fontSize="28" fontWeight="700" fill="#e6edf3">{center}</text>
        <text x="150" y={dr == null ? 171 : 163} textAnchor="middle" fontSize="12" fill="#8b949e">{sub}</text>
        {dr != null && <text x="150" y="183" textAnchor="middle" fontSize="12" fontWeight="700"
          fill={dr === 0 ? "#6e7681" : (dr > 0) === delta.goodUp ? "#66bb6a" : "#ef5350"}>
          {dr > 0 ? "+" : dr < 0 ? "−" : "±"}{Math.abs(dr).toFixed(2)} vs saved</text>}
      </svg>
      <div style={{textAlign:"center",fontSize:10.5,color:hov?"#c9d1d9":"#484f58",minHeight:16,margin:"4px 0 8px"}}>{hov || "Hover or tap a slice"}</div>
    </div>
  );
}
function OutLegend({ groups, fmt }) {
  return (
    <div style={{fontSize:10.5}}>
      {groups.map(({ title, d, goodUp, items }) => (
        <div key={title} style={{marginBottom:6}}>
          <div style={{color:"#c9d1d9",fontWeight:700,margin:"6px 0 3px"}}>{title}<Delta d={d} goodUp={goodUp} size={10}/></div>
          {items.filter(x => x.n > 0 || (x.d != null && Math.abs(x.d) >= 0.005)).map(it => (
            <div key={it.k} style={{display:"flex",alignItems:"center",gap:7,padding:"2px 0",color:"#8b949e"}}>
              <span style={{width:9,height:9,borderRadius:2,background:it.color,flex:"none"}}/>
              <span style={{flex:1}}>{it.label}</span>
              <span style={{color:"#c9d1d9",fontVariantNumeric:"tabular-nums"}}>{fmt(it.n)}</span>
              <Delta d={it.d} goodUp={it.goodUp ?? it.g[0] === "v"}/>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
// prev = an earlier saved run (with outcome %s). Deltas are percentage points; for the Meowth donut they're
// points of "share of Meowth starts". Green = better for you (more attacks / fewer failures), red = worse.
function OutcomeBreakdown({ R, prev }) {
  const N = R.total;
  const P = prev?.outcome || null;
  const items = OUTCOMES.map(o => ({ ...o, n: R.outcome?.[o.k] || 0, color: OUT_COL[o.k], goodUp: o.g[0] !== "n" }));
  const sumOf = (xs) => xs.reduce((s, x) => s + x.n, 0);
  const sumPrev = (pred) => P ? OUTCOMES.filter(pred).reduce((s, o) => s + (P[o.k] || 0), 0) : null;
  const vAll = sumOf(items.filter(x => x.g[0] === "v"));
  const bAll = sumOf(items.filter(x => x.g[0] === "b"));
  const stuck = items.filter(x => x.g[1] === "s");
  const MS = sumOf(stuck), sv = sumOf(stuck.filter(x => x.g[0] === "v")), sb = sumOf(stuck.filter(x => x.g[0] === "b"));
  const pAll = (n) => `${(100 * n / N).toFixed(2)}%`;
  const pS = (n) => MS ? `${(100 * n / MS).toFixed(1)}%` : "—";

  // deltas
  const prevV = sumPrev(o => o.g[0] === "v"), prevS = sumPrev(o => o.g[1] === "s"), prevSV = sumPrev(o => o.g === "vs");
  for (const it of items) it.d = P ? 100 * it.n / N - (P[it.k] || 0) : null;
  const stuckRel = stuck.map(it => ({ ...it, d: P && prevS > 0 && MS > 0 ? 100 * it.n / MS - 100 * (P[it.k] || 0) / prevS : null }));
  const dV = P ? 100 * vAll / N - prevV : null;
  const dSV = P && prevS > 0 && MS > 0 ? 100 * sv / MS - 100 * prevSV / prevS : null;
  const noiseAll = P ? 100 / Math.sqrt(Math.min(N, prev.iterations || N)) : null;
  const noiseS = P && MS > 0 ? 100 / Math.sqrt(Math.min(MS, ((prevS || 0) / 100) * (prev.iterations || N)) || 1) : null;

  const card = {padding:12,background:"#0d1117",borderRadius:8,border:"1px solid #21262d"};
  return (
    <div style={card}>
      <label style={S.l2}>OUTCOME BREAKDOWN · GOING SECOND (TURN 2)</label>
      <div style={{fontSize:10,color:P?"#8b949e":"#484f58",margin:"-2px 0 10px",lineHeight:1.5}}>
        {P ? <>Changes vs saved run <span style={{color:"#c9d1d9"}}>“{prev.name}”</span>, in percentage points. Moves under about ±{noiseAll.toFixed(2)} are noise at this run size.</>
           : <>Tip: save a run, change your list, run again — every slice then shows how much it moved.</>}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(260px,100%),1fr))",gap:18}}>
        <div>
          <div style={{fontSize:11,color:"#c9d1d9",fontWeight:700}}>All games</div>
          <div style={{fontSize:10,color:"#94a3b4",marginBottom:4}}>Inner ring: attack or not · outer ring: why</div>
          <Donut
            rings={[
              { r0: 62, r1: 84, total: N, items: [
                { k: "att", label: "Attacks on turn 2", n: vAll, color: "#0C447C" },
                { k: "bud", label: "Backup: Budew Active", n: bAll, color: "#7CB342" },
                { k: "no", label: "No attack", n: N - vAll - bAll, color: "#444441" } ] },
              { r0: 90, r1: 140, total: N, items },
            ]}
            center={pAll(vAll)} sub="attack turn 2" fmt={(n) => pAll(n)}
            delta={dV == null ? null : { d: dV, goodUp: true }}/>
          <OutLegend fmt={pAll} groups={[
            { title: `Attacks on turn 2 · ${pAll(vAll)}`, d: dV, goodUp: true, items: items.filter(x => x.g[0] === "v") },
            ...(bAll > 0 ? [{ title: `Backup: Budew Active · ${pAll(bAll)}`, d: null, goodUp: true, items: items.filter(x => x.g[0] === "b") }] : []),
            { title: `No attack · ${pAll(N - vAll - bAll)}`, d: null, goodUp: false, items: items.filter(x => x.g[0] === "n") },
          ]}/>
        </div>
        <div>
          <div style={{fontSize:11,color:"#c9d1d9",fontWeight:700}}>Forced Meowth ex starts</div>
          <div style={{fontSize:10,color:"#94a3b4",marginBottom:4}}>
            100% = Meowth ex is your only basic ({pAll(MS)} of games{P && prevS != null ? <>, was {prevS.toFixed(2)}%</> : null})
            {noiseS != null && <> · noise ±{noiseS.toFixed(1)}</>}
          </div>
          {MS > 0 ? (<>
            <Donut maxW={240} rings={[{ r0: 80, r1: 135, total: MS, items: stuck }]}
              center={pS(sv)} sub="still attack" fmt={(n) => `${pS(n)} of Meowth starts · ${pAll(n)} of all`}
              delta={dSV == null ? null : { d: dSV, goodUp: true }}/>
            <OutLegend fmt={pS} groups={[
              { title: `Still attack · ${pS(sv)}`, d: dSV, goodUp: true, items: stuckRel.filter(x => x.g[0] === "v") },
              ...(sb > 0 ? [{ title: `Backup: Budew Active · ${pS(sb)}`, d: null, goodUp: true, items: stuckRel.filter(x => x.g[0] === "b") }] : []),
              { title: `No attack · ${pS(MS - sv - sb)}`, d: null, goodUp: false, items: stuckRel.filter(x => x.g[0] === "n") },
            ]}/>
          </>) : <div style={{fontSize:11,color:"#94a3b4",padding:"30px 0",textAlign:"center"}}>No forced Meowth ex starts in this run</div>}
        </div>
      </div>
    </div>
  );
}

// Going-first donut colors: blue = optimal, teal = decent, gray/coral = failures
const OUT_FIRST_COL = {
  o_boss: "#185FA5", o_catcher: "#378ADD",
  a_hand: "#3C3489", a_hilda: "#534AB7", a_salvatore: "#AFA9EC",
  d_salvo_new: "#085041", d_boss_hilda: "#0F6E56", d_salvatore: "#1D9E75", d_lillies: "#5DCAA5",
  f_meowth: "#993C1D", f_energy: "#D85A30", f_wally: "#F0997B", f_none: "#5F5E5A", f_other: "#888780",
};
function OutcomeFirst({ R, prev }) {
  if (!R.outcomeFirst) return null;
  const N = R.total;
  const P = prev?.outcomeFirst || null;
  const items = OUTCOMES_FIRST.map(o => ({ ...o, n: R.outcomeFirst[o.k] || 0, color: OUT_FIRST_COL[o.k], goodUp: o.g !== "f",
    d: P ? (100 * (R.outcomeFirst[o.k] || 0)) / N - (P[o.k] || 0) : null }));
  const sumG = (g) => items.filter(x => x.g === g).reduce((s, x) => s + x.n, 0);
  const sumP = (g) => P ? OUTCOMES_FIRST.filter(o => o.g === g).reduce((s, o) => s + (P[o.k] || 0), 0) : null;
  const nO = sumG("o"), nA = sumG("a"), nD = sumG("d"), nF = sumG("f");
  const p = (n) => `${(100 * n / N).toFixed(2)}%`;
  const dd = (n, g) => P ? (100 * n) / N - sumP(g) : null;
  return (
    <div style={{padding:12,background:"#0d1117",borderRadius:8,border:"1px solid #21262d"}}>
      <label style={S.l2}>OUTCOME BREAKDOWN · GOING FIRST (YOUR TURN 2)</label>
      <div style={{fontSize:10,color:"#94a3b4",margin:"-2px 0 10px",lineHeight:1.5}}>
        {R.carmineMode === "always" ? <>Carmine is played on turn 1 whenever it can be reached ({p(R.carmine || 0)} of games).</>
          : <>Carmine is played on turn 1 ({p(R.carmine || 0)} of games) unless the opening hand already sets up a turn-2 attack ({p(R.carmine_skip || 0)} kept the hand).</>} Critical = a Mega attacks on turn 2 with energy
        and a gust: Boss’s Orders, or Pokémon Catcher heads with Hilda / Salvatore / the Mega already in hand. Each game counts once, in the order listed.{P ? <> Changes vs saved run <span style={{color:"#c9d1d9"}}>“{prev.name}”</span>, in points.</> : null}
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(260px,100%),1fr))",gap:18,alignItems:"start"}}>
        <Donut rings={[
            { r0: 62, r1: 84, total: N, items: [
              { k: "o", label: "Critical", n: nO, color: "#0C447C" },
              { k: "a", label: "Mega attacks, no gust", n: nA, color: "#26215C" },
              { k: "d", label: "Decent", n: nD, color: "#085041" },
              { k: "f", label: "Failure", n: nF, color: "#444441" } ] },
            { r0: 90, r1: 140, total: N, items },
          ]}
          center={p(nO)} sub="critical start" fmt={(n) => p(n)}
          delta={P ? { d: dd(nO, "o"), goodUp: true } : null}/>
        <OutLegend fmt={p} groups={[
          { title: `Critical · ${p(nO)}`, d: dd(nO, "o"), goodUp: true, items: items.filter(x => x.g === "o") },
          { title: `Mega attacks, no gust · ${p(nA)}`, d: dd(nA, "a"), goodUp: true, items: items.filter(x => x.g === "a") },
          { title: `Decent · ${p(nD)}`, d: dd(nD, "d"), goodUp: true, items: items.filter(x => x.g === "d") },
          { title: `Failure · ${p(nF)}`, d: dd(nF, "f"), goodUp: false, items: items.filter(x => x.g === "f") },
        ]}/>
      </div>
    </div>
  );
}

function TDC({v,best,color}){ const n=parseFloat(v); const is=best!=null&&!isNaN(n)&&n===best; return <td style={{...S.td,color,fontWeight:700,background:is?"rgba(255,255,255,0.06)":undefined}}>{v==null?"—":isNaN(n)?v:`${v}%`}</td>; }
function DC({label,a,b,higher}){ const na=parseFloat(a), nb=parseFloat(b); if(isNaN(na)||isNaN(nb)) return(<div style={{display:"flex",alignItems:"center",gap:6,fontSize:11}}><span style={{color:"#8b949e",minWidth:40}}>{label}</span><span style={{color:"#99a5b4"}}>—</span></div>); const n=+(na-nb).toFixed(2); const g=higher?n>0:n<0; return(<div style={{display:"flex",alignItems:"center",gap:6,fontSize:11}}><span style={{color:"#8b949e",minWidth:40}}>{label}</span><span style={{fontWeight:700,color:n===0?"#6e7681":g?"#66bb6a":"#ef5350",fontSize:12}}>{n>0?"+":""}{n.toFixed(2)}%</span>{n!==0&&<span style={{fontSize:10,color:g?"#66bb6a":"#ef5350"}}>{g?"▲":"▼"}</span>}</div>); }
function ST({l,v,s,c,dg,big}){ return(<div style={{padding:14,borderRadius:10,border:"1px solid #30363d",borderTop:`3px solid ${c}`,background:dg?"rgba(239,83,80,0.06)":"rgba(255,255,255,0.02)"}}><div style={{fontSize:9,color:"#8b949e",fontWeight:600,letterSpacing:".06em",marginBottom:6,textTransform:"uppercase"}}>{l}</div><div style={{fontSize:big?36:28,fontWeight:700,lineHeight:1,marginBottom:5,color:c}}>{v}</div><div style={{fontSize:10,color:"#94a3b4"}}>{s}</div></div>); }
function BD({t,d,tot,st,c,keys,labels=METHOD_LABELS}){ return(<div style={{padding:12,background:"#0d1117",borderRadius:8,border:"1px solid #21262d",borderTop:`2px solid ${c}`}}><div style={{fontSize:10,fontWeight:700,color:"#c9d1d9",letterSpacing:".06em",marginBottom:10,textTransform:"uppercase"}}>{t}</div>{(keys||(labels===METHOD_LABELS?SECOND_KEYS:Object.keys(labels))).map(k=>{ const label=labels[k]; const n=d[k]||0; const w=tot>0?(n/tot)*100:0; return(<div key={k} style={{marginBottom:8}}><div style={{display:"flex",justifyContent:"space-between",fontSize:10,color:"#8b949e",marginBottom:3}}><span>{label}</span><span style={{color:"#99a5b4"}}>{n.toLocaleString()} ({st>0?((n/st)*100).toFixed(2):"0"}%)</span></div><div style={{height:5,background:"#21262d",borderRadius:3,overflow:"hidden"}}><div style={{height:"100%",borderRadius:3,width:`${w}%`,background:c,transition:"width .3s",minWidth:n>0?1:0}}/></div></div>);})}</div>); }
function CB({c,t,d}){ return(<div style={{padding:"8px 12px",background:"#0d1117",borderRadius:8,border:"1px solid #30363d",borderLeft:`3px solid ${c}`}}><div style={{fontSize:10,fontWeight:700,color:c,letterSpacing:".08em",marginBottom:3}}>{t}</div><p style={{fontSize:11,color:"#8b949e",margin:0,lineHeight:1.5}}>{d}</p></div>); }
function CH({i,f,t}){ return(<div style={{display:"flex",alignItems:"center",gap:8,fontSize:11,flexWrap:"wrap"}}><span style={{width:18,textAlign:"center"}}>{i}</span><span style={{color:"#c9d1d9",fontWeight:600,minWidth:175}}>{f}</span><span style={{color:"#94a3b4"}}>→</span><span style={{color:"#8b949e"}}>{t}</span></div>); }

const S={
  root:{fontFamily:"'Space Mono',monospace",background:"#0d1117",color:"#c9d1d9",minHeight:"100vh",padding:20},
  hdr:{textAlign:"center",marginBottom:28},
  pb:{width:44,height:44,borderRadius:"50%",background:"linear-gradient(180deg,#ef5350 50%,#fafafa 50%)",border:"3px solid #444",margin:"0 auto 10px",position:"relative",boxShadow:"0 0 24px rgba(239,83,80,0.25)"},
  pbc:{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%)",width:12,height:12,borderRadius:"50%",background:"#fafafa",border:"3px solid #444"},
  ttl:{fontSize:26,fontWeight:700,letterSpacing:".15em",color:"#e6edf3",margin:0},
  stl:{fontSize:11,color:"#99a5b4",letterSpacing:".2em",marginTop:4,textTransform:"uppercase"},
  left:{background:"#161b22",borderRadius:12,padding:18,border:"1px solid #30363d",minWidth:0},
  right:{background:"#161b22",borderRadius:12,padding:22,border:"1px solid #30363d",minHeight:420,minWidth:0},
  l1:{fontSize:11,fontWeight:700,letterSpacing:".12em",color:"#8b949e",textTransform:"uppercase",display:"block",marginBottom:3},
  l2:{fontSize:10,fontWeight:700,letterSpacing:".12em",color:"#99a5b4",textTransform:"uppercase",display:"block",marginBottom:6},
  hint:{fontSize:11,color:"#94a3b4",margin:"0 0 6px",lineHeight:1.4},
  ta:{width:"100%",height:280,background:"#0d1117",border:"1px solid #30363d",borderRadius:8,color:"#c9d1d9",fontFamily:"inherit",fontSize:12,padding:10,resize:"vertical",outline:"none",lineHeight:1.7,boxSizing:"border-box"},
  ni:{width:"100%",background:"#0d1117",border:"1px solid #30363d",borderRadius:6,color:"#e6edf3",fontFamily:"inherit",fontSize:12,padding:"7px 10px",outline:"none",boxSizing:"border-box"},
  cr:{display:"flex",justifyContent:"space-between",alignItems:"flex-end",marginTop:10,gap:10,flexWrap:"wrap"},
  ib:{background:"#21262d",border:"1px solid #30363d",color:"#8b949e",padding:"3px 9px",borderRadius:5,fontSize:10,cursor:"pointer",fontFamily:"inherit"},
  iba:{background:"#1f6feb",border:"1px solid #1f6feb",color:"#fff"},
  rb:{background:"linear-gradient(135deg,#1f6feb,#388bfd)",border:"none",color:"#fff",padding:"9px 18px",borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer",letterSpacing:".06em",fontFamily:"inherit",whiteSpace:"nowrap"},
  err:{background:"rgba(239,83,80,0.08)",border:"1px solid #ef5350",borderRadius:8,padding:10,marginTop:10,fontSize:11,color:"#ef5350"},
  wrn:{background:"rgba(255,167,38,0.08)",border:"1px solid rgba(255,167,38,0.25)",borderRadius:8,padding:10,fontSize:11,color:"#ffa726",lineHeight:1.5},
  pw:{marginTop:14,padding:10,background:"#0d1117",borderRadius:8,border:"1px solid #21262d"},
  pl:{display:"flex",flexDirection:"column",gap:2,maxHeight:220,overflowY:"auto"},
  pr:{display:"flex",alignItems:"center",gap:6,padding:"2px 7px",fontSize:10.5,background:"#161b22",borderRadius:4},
  pc:{color:"#8b949e",minWidth:22,fontWeight:700},
  pn:{flex:1,color:"#c9d1d9"},
  pt:{fontSize:8,fontWeight:700,letterSpacing:".1em"},
  emp:{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",height:"100%",minHeight:350,gap:14},
  ept:{fontSize:12,color:"#94a3b4",textAlign:"center"},
  saveBar:{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"8px 12px",background:"#0d1117",borderRadius:8,border:"1px solid #21262d",gap:12},
  saveBtn:{background:"#238636",border:"1px solid #2ea043",color:"#fff",padding:"6px 14px",borderRadius:6,fontSize:10,fontWeight:700,cursor:"pointer",fontFamily:"inherit",letterSpacing:".06em",whiteSpace:"nowrap"},
  histSec:{maxWidth:1280,margin:"24px auto 0",background:"#161b22",borderRadius:12,padding:20,border:"1px solid #30363d"},
  histHdr:{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14},
  clrBtn:{background:"transparent",border:"1px solid #30363d",color:"#99a5b4",padding:"4px 10px",borderRadius:5,fontSize:9,fontWeight:700,cursor:"pointer",fontFamily:"inherit",letterSpacing:".08em"},
  tblWrap:{overflowX:"auto",borderRadius:8,border:"1px solid #21262d"},
  tbl:{width:"100%",borderCollapse:"collapse",fontSize:11},
  th:{padding:"10px 8px",textAlign:"center",color:"#8b949e",fontSize:9,fontWeight:700,letterSpacing:".08em",textTransform:"uppercase",borderBottom:"1px solid #21262d",background:"#0d1117",whiteSpace:"nowrap"},
  thSub:{fontWeight:400,fontSize:8},
  td:{padding:"10px 8px",textAlign:"center",borderBottom:"1px solid #161b22",fontSize:12,whiteSpace:"nowrap"},
  delBtn:{background:"transparent",border:"none",color:"#94a3b4",fontSize:12,cursor:"pointer",padding:"2px 6px",borderRadius:4,lineHeight:1},
  deltaBox:{marginTop:14,padding:12,background:"#0d1117",borderRadius:8,border:"1px solid #21262d"},
};
