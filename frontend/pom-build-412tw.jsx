import React, { useState, useMemo } from "react";
import { Lock, Unlock, TrendingDown, ListChecks, ScrollText, AlertTriangle, CheckCircle2, XCircle, Plus, Zap, Shield, ArrowLeftRight, FlaskConical, BarChart3, GitCompare, Sparkles, Upload, ChevronDown, ChevronRight, Menu, X } from "lucide-react";

// ── Palette ────────────────────────────────────────────────────────────────
const C = {
  ink: "#101C33", paper: "#EEF1F5", panel: "#FFFFFF", line: "#D4DAE3",
  afBlue: "#00308F", action: "#1B4ED8", fenced: "#B45309", fencedBg: "#FEF3E2",
  ok: "#15803D", bad: "#B91C1C", mut: "#5A6678",
};
const APPROP = {
  "3600": { label: "3600 RDT&E", bg: "#EDE9FE", fg: "#5B21B6" },
  "3400": { label: "3400 O&M", bg: "#DCFCE7", fg: "#166534" },
  "3010": { label: "3010 APAF", bg: "#DBEAFE", fg: "#1E40AF" },
};
const ESCALATION = { "3600": 0.021, "3400": 0.024, "3010": 0.019 }; // matches pom_models.py
const YEARS = ["FY29", "FY30", "FY31", "FY32", "FY33"];

// Notional data only — mirrors pom_models.py / pom29.db seed exactly.
const SQUADRONS = [
  { des: "411 FLTS", group: "412 OG", mission: "F-22 developmental test" },
  { des: "416 FLTS", group: "412 OG", mission: "F-16 developmental test" },
  { des: "418 FLTS", group: "412 OG", mission: "Global Reach (mobility/tanker) test" },
  { des: "419 FLTS", group: "412 OG", mission: "Global Power (bomber) test" },
  { des: "461 FLTS", group: "412 OG", mission: "F-35 integrated test" },
  { des: "771 TS", group: "412 EWG", mission: "Electronic warfare ground test" },
];
const INITIAL_PES = [
  { pec: "0207138F", title: "F-22 Test Squadron Support", approp: "3400", unit: "411 FLTS", group: "412 OG", type: "weapon", fydp: { FY29: 58.2, FY30: 59.4, FY31: 60.7, FY32: 62.0, FY33: 63.3 }, fenced: false, marks: [] },
  { pec: "0207133F", title: "F-16 Test Squadron Support", approp: "3400", unit: "416 FLTS", group: "412 OG", type: "weapon", fydp: { FY29: 44.6, FY30: 45.5, FY31: 46.4, FY32: 47.4, FY33: 48.4 }, fenced: false, marks: [] },
  { pec: "0401119F", title: "Mobility Test Support", approp: "3400", unit: "418 FLTS", group: "412 OG", type: "base", fydp: { FY29: 31.8, FY30: 32.5, FY31: 33.2, FY32: 33.9, FY33: 34.6 }, fenced: false, marks: [] },
  { pec: "0101113F", title: "Bomber Test Support", approp: "3600", unit: "419 FLTS", group: "412 OG", type: "base", fydp: { FY29: 47.3, FY30: 52.1, FY31: 54.0, FY32: 50.6, FY33: 49.2 }, fenced: false, marks: [] },
  { pec: "0207142F", title: "F-35 Integrated Test Force Support", approp: "3600", unit: "461 FLTS", group: "412 OG", type: "weapon", fydp: { FY29: 88.4, FY30: 95.2, FY31: 97.8, FY32: 96.1, FY33: 98.0 }, fenced: true, marks: [] },
  { pec: "0604759F", title: "EW Test Infrastructure (BAF/IBAR)", approp: "3600", unit: "771 TS", group: "412 EWG", type: "infra", fydp: { FY29: 62.4, FY30: 71.0, FY31: 68.3, FY32: 64.9, FY33: 66.1 }, fenced: true, marks: [] },
  { pec: "0605807F", title: "Test & Evaluation Support (Wing)", approp: "3600", unit: "412 TW/XPO", group: "412 TW", type: "base", fydp: { FY29: 86.9, FY30: 98.6, FY31: 99.1, FY32: 96.4, FY33: 95.8 }, fenced: false, marks: [] },
];
const CONTROLS = { FY29: 420.0, FY30: 455.0, FY31: 460.0, FY32: 452.0, FY33: 456.0 };
const UNIT_PEC = { "411 FLTS": "0207138F", "416 FLTS": "0207133F", "418 FLTS": "0401119F", "419 FLTS": "0101113F", "461 FLTS": "0207142F", "771 TS": "0604759F" };

const UFR_SEED = {
  "411 FLTS": [["F-22 avionics regression rig refresh", 6.8], ["Additional instrumentation pallets", 4.2], ["Secure debrief facility upgrade", 3.5], ["Chase aircraft flight-hour plus-up", 2.9], ["Test data storage expansion", 1.6]],
  "416 FLTS": [["F-16 datalink test pod procurement", 5.9], ["Loads flight-test instrumentation", 4.7], ["Simulator concurrency update", 3.1], ["Weapons separation camera suite", 2.4], ["Maintenance backshop tooling", 1.2]],
  "418 FLTS": [["Aerial refueling test boom sensors", 7.4], ["Cargo airdrop test rigging sets", 3.8], ["Telemetry relay for extended sorties", 3.3], ["Loadmaster training devices", 2.1], ["Ramp test equipment recap", 1.4]],
  "419 FLTS": [["Bomber weapons bay instrumentation", 8.6], ["Long-duration sortie telemetry", 5.2], ["Egress test fixture modernization", 3.9], ["Mission planning cell hardware", 2.6], ["Spares for legacy test assets", 1.8]],
  "461 FLTS": [["F-35 mission systems lab expansion", 9.5], ["Coolant cart and support equipment", 4.9], ["Additional ITF data engineers (CME)", 4.1], ["Hot-pit refueling test mods", 2.7], ["Classified storage expansion", 1.9]],
  "771 TS": [["Threat emitter fidelity upgrade", 12.5], ["Anechoic chamber crane recap", 6.3], ["Open-air range RF instrumentation", 5.7], ["EW reprogramming lab licenses", 3.2], ["Chamber HVAC reliability mod", 2.2]],
};
const INITIAL_UFRS = Object.entries(UFR_SEED).flatMap(([unit, items]) =>
  items.map(([title, amt], i) => ({ id: unit + "-" + (i + 1), unit, unitPri: i + 1, title, pec: UNIT_PEC[unit], fy: "FY29", amt, funded: false }))
);

// 2026 NDS lines of effort (implements the 2025 NSS)
const NDS = {
  HD: { label: "LOE 1 · Homeland Defense & Deterring Strategic Attack", short: "Homeland", bg: "#FEE2E2", fg: "#991B1B" },
  PRC: { label: "LOE 2 · Deterring China / Indo-Pacific Denial", short: "China Deterrence", bg: "#DBEAFE", fg: "#1E40AF" },
  ALLY: { label: "LOE 3 · Allied Burden-Sharing & Interoperability", short: "Allied", bg: "#DCFCE7", fg: "#166534" },
  DIB: { label: "LOE 4 · Defense Industrial Base & Modernization", short: "DIB / Modernization", bg: "#FEF3C7", fg: "#92400E" },
};
const CAP_SEED = {
  "411 FLTS": [["F-22 OFP regression test", "PRC"], ["Envelope expansion sorties", "PRC"], ["Sensor fusion evaluation", "PRC"], ["Weapons integration test", "PRC"], ["Sustainment mod verification", "DIB"]],
  "416 FLTS": [["F-16 OFP & datalink test", "PRC"], ["Store separation test", "PRC"], ["Loads & flutter test", "DIB"], ["AGCAS/Auto-GCAS verification", "HD"], ["FMS configuration test", "ALLY"]],
  "418 FLTS": [["Aerial refueling certification", "PRC"], ["Airdrop test", "PRC"], ["Mobility avionics upgrades", "DIB"], ["Aeromedical config test", "HD"], ["Austere field operations test", "PRC"]],
  "419 FLTS": [["Bomber weapons certification", "PRC"], ["Long-range strike test", "PRC"], ["Defensive systems evaluation", "PRC"], ["Nuclear surety test support", "HD"], ["Comms/connectivity upgrades", "DIB"]],
  "461 FLTS": [["F-35 mission systems test", "PRC"], ["Block upgrade flight test", "DIB"], ["Weapons envelope clearance", "PRC"], ["Interoperability trials", "ALLY"], ["Reliability & maintainability data", "DIB"]],
  "771 TS": [["Installed-systems EW test (BAF)", "PRC"], ["RF threat simulation", "PRC"], ["EW reprogramming validation", "PRC"], ["Spectrum interference test", "HD"], ["Open-air EW range events", "PRC"]],
};

// Notional PPBE guidance excerpts for the RAG-lite assistant (NOT real policy)
const GUIDANCE = [
  { ref: "Wing POM29 Guidance Memo, para 2.3", text: "Fenced program elements identified by the wing corporate structure are protected from reductions during the build; increases via UFR buyback or offset remain authorized." },
  { ref: "Wing POM29 Guidance Memo, para 3.1", text: "All initiatives (gives) must identify a bill-payer of equal value within the wing portfolio in the same fiscal year. Zero-sum discipline applies until HAF issues final control adjustments." },
  { ref: "Wing POM29 Guidance Memo, para 3.2", text: "Realignments between appropriations (e.g., 3400 O&M to 3600 RDT&E) are not executable at wing level; they must be submitted as disconnects for MAJCOM adjudication with a corporate-board-approved narrative." },
  { ref: "Wing POM29 Guidance Memo, para 4.4", text: "Unfunded requirements are submitted top-5 per squadron. The wing rollup uses tiered priority: every unit's #1 outranks any unit's #2; ties within a tier break to larger dollar value." },
  { ref: "Wing POM29 Guidance Memo, para 5.1", text: "UFR narratives must state the capability affected, its NDS line-of-effort alignment, the first-year impact if unfunded, and the fiscal year and amount required to restore." },
];

function wingRollup(ufrs) {
  const ranked = [];
  for (let tier = 1; tier <= 5; tier++) ranked.push(...ufrs.filter((u) => u.unitPri === tier).sort((a, b) => b.amt - a.amt));
  return ranked.map((u, i) => ({ ...u, wingPri: i + 1 }));
}
const fmt = (n) => (n < 0 ? "−" : "") + "$" + Math.abs(n).toFixed(1) + "M";
const mono = { fontFamily: "'IBM Plex Mono', ui-monospace, monospace" };
const deepCopyFydp = (pes) => Object.fromEntries(pes.map((p) => [p.pec, { ...p.fydp }]));

export default function PomBuild() {
  const [pes, setPes] = useState(INITIAL_PES);
  const [ufrs, setUfrs] = useState(INITIAL_UFRS);
  const [log, setLog] = useState([{ t: "Cycle opened", d: "POM FY29–33 wing build initialized from FY28 PB position. Baseline scenario 'PB Position' saved automatically.", kind: "ok" }]);
  const [tab, setTab] = useState("mark");
  const [menuOpen, setMenuOpen] = useState(false);
  const [ufrUnit, setUfrUnit] = useState("All");
  const [capUnit, setCapUnit] = useState("411 FLTS");
  const [expandedPe, setExpandedPe] = useState(null);

  // scenarios — PB position captured at load
  const [scenarios, setScenarios] = useState([{ name: "PB Position", ts: "cycle open", fydp: deepCopyFydp(INITIAL_PES) }]);
  const [scnName, setScnName] = useState("");
  const [diffA, setDiffA] = useState("PB Position");
  const [diffB, setDiffB] = useState("__current__");

  // forms
  const [mkPe, setMkPe] = useState(INITIAL_PES[0].pec);
  const [mkFy, setMkFy] = useState("FY29");
  const [mkDelta, setMkDelta] = useState("");
  const [mkJust, setMkJust] = useState("");
  const [mkMsg, setMkMsg] = useState(null);

  const [ofFrom, setOfFrom] = useState("0605807F");
  const [ofTo, setOfTo] = useState("0401119F");
  const [ofFy, setOfFy] = useState("FY29");
  const [ofAmt, setOfAmt] = useState("");
  const [ofJust, setOfJust] = useState("");
  const [ofMsg, setOfMsg] = useState(null);

  const [drFy, setDrFy] = useState("FY29");
  const [drCut, setDrCut] = useState("");
  const [drPreview, setDrPreview] = useState(null);

  const [exAtb, setExAtb] = useState("5");
  const [exCiv, setExCiv] = useState("2.1");
  const [exFuel, setExFuel] = useState("3");
  const [exFuelFy, setExFuelFy] = useState("FY29");
  const [exMsg, setExMsg] = useState(null);

  const [supp, setSupp] = useState("50");
  const [impText, setImpText] = useState("");
  const [impResult, setImpResult] = useState(null);

  // AI
  const [aiUfr, setAiUfr] = useState(INITIAL_UFRS[0].id);
  const [aiDraft, setAiDraft] = useState(null);
  const [aiQ, setAiQ] = useState("");
  const [aiAns, setAiAns] = useState(null);
  const [aiBusy, setAiBusy] = useState(false);

  const addLog = (t, d, kind) => setLog((l) => [{ t, d, kind }, ...l].slice(0, 60));

  const totalsByYear = useMemo(() => {
    const out = {};
    YEARS.forEach((y) => { out[y] = pes.reduce((s, p) => s + p.fydp[y], 0); });
    return out;
  }, [pes]);
  const rollup = useMemo(() => wingRollup(ufrs), [ufrs]);
  const rollupShown = ufrUnit === "All" ? rollup : rollup.filter((u) => u.unit === ufrUnit);
  const unfundedTotal = rollup.filter((u) => !u.funded).reduce((s, u) => s + u.amt, 0);
  const peTotal = (p) => YEARS.reduce((s, y) => s + p.fydp[y], 0);

  // ── Core mutation helper: all funding changes flow through here ─────────
  // Fence semantics match pom_models.py: fences block CUTS, not increases.
  const tryMark = (peList, pec, fy, delta, just) => {
    const p = peList.find((x) => x.pec === pec);
    if (!p) return { err: `Unknown PEC ${pec}` };
    if (p.fenced && delta < 0) return { err: `${pec} is fenced; cuts rejected.` };
    if (p.fydp[fy] === undefined) return { err: `${fy} not in FYDP window.` };
    if (p.fydp[fy] + delta < 0) return { err: `${pec} ${fy}: mark drives funding below zero.` };
    return { next: peList.map((x) => x.pec === pec ? { ...x, fydp: { ...x.fydp, [fy]: +(x.fydp[fy] + delta).toFixed(1) }, marks: [{ fy, delta, just, ts: new Date().toLocaleTimeString() }, ...x.marks] } : x) };
  };

  const applyMark = () => {
    const delta = parseFloat(mkDelta);
    if (isNaN(delta) || delta === 0) { setMkMsg({ ok: false, txt: "Enter a non-zero adjustment in $M." }); return; }
    const r = tryMark(pes, mkPe, mkFy, delta, mkJust || "POM mark");
    if (r.err) { setMkMsg({ ok: false, txt: "Rejected — " + r.err }); addLog("Mark rejected", `${mkPe} ${mkFy} ${fmt(delta)} — ${r.err}`, "bad"); return; }
    setPes(r.next);
    setMkMsg({ ok: true, txt: `${mkPe} ${mkFy} adjusted ${fmt(delta)}.` });
    addLog("Mark applied", `${mkPe} ${mkFy} ${fmt(delta)}${mkJust ? " — " + mkJust : ""}`, "ok");
    setMkDelta(""); setMkJust("");
  };

  const executeOffset = () => {
    const amt = parseFloat(ofAmt);
    if (isNaN(amt) || amt <= 0) { setOfMsg({ ok: false, txt: "Offset amount must be positive." }); return; }
    if (ofFrom === ofTo) { setOfMsg({ ok: false, txt: "Bill-payer and receiver must differ." }); return; }
    // Take side validates first (fence + solvency); give only if take is accepted.
    const take = tryMark(pes, ofFrom, ofFy, -amt, `Bill-payer to ${ofTo}: ${ofJust}`);
    if (take.err) { setOfMsg({ ok: false, txt: "Rejected — " + take.err + " Identify a valid bill-payer." }); addLog("Offset rejected", `${ofFrom} → ${ofTo} ${ofFy} ${fmt(amt)} — ${take.err}`, "bad"); return; }
    const give = tryMark(take.next, ofTo, ofFy, amt, `Funded by ${ofFrom}: ${ofJust}`);
    if (give.err) { setOfMsg({ ok: false, txt: "Rejected — " + give.err }); return; }
    setPes(give.next);
    setOfMsg({ ok: true, txt: `Zero-sum offset executed: ${ofFrom} → ${ofTo}, ${fmt(amt)} in ${ofFy}. Wing total unchanged.` });
    addLog("Offset executed", `${ofFrom} → ${ofTo} ${fmt(amt)} ${ofFy}${ofJust ? " — " + ofJust : ""} (zero-sum)`, "ok");
    setOfAmt(""); setOfJust("");
  };

  const previewDrill = () => {
    const cut = parseFloat(drCut);
    if (isNaN(cut) || cut <= 0) { setDrPreview({ err: "Enter a positive cut amount in $M." }); return; }
    const eligible = pes.filter((p) => !p.fenced && p.fydp[drFy] > 0);
    const pool = eligible.reduce((s, p) => s + p.fydp[drFy], 0);
    if (cut > pool) { setDrPreview({ err: `Cut exceeds unfenced ${drFy} funding (${fmt(pool)}).` }); return; }
    setDrPreview({ cut, fy: drFy, rows: eligible.map((p) => { const share = +((p.fydp[drFy] / pool) * cut).toFixed(1); return { pec: p.pec, unit: p.unit, before: p.fydp[drFy], take: share, after: +(p.fydp[drFy] - share).toFixed(1) }; }) });
  };
  const executeDrill = () => {
    if (!drPreview?.rows) return;
    let next = pes;
    drPreview.rows.forEach((r) => { const res = tryMark(next, r.pec, drPreview.fy, -r.take, `Delta drill ${drPreview.fy}`); if (res.next) next = res.next; });
    setPes(next);
    addLog("Delta drill executed", `${fmt(drPreview.cut)} spread across ${drPreview.rows.length} unfenced PEs in ${drPreview.fy}`, "warn");
    setDrPreview(null); setDrCut("");
  };

  // ── Exercises — mirror the polymorphic methods in pom_models.py ─────────
  const runAtb = () => {
    const pct = parseFloat(exAtb) / 100;
    if (isNaN(pct) || pct <= 0) return;
    let next = pes, n = 0;
    pes.filter((p) => !p.fenced).forEach((p) => YEARS.forEach((fy) => {
      const d = -+(p.fydp[fy] * pct).toFixed(1);
      if (d) { const r = tryMark(next, p.pec, fy, d, `ATB ${exAtb}% cut`); if (r.next) { next = r.next; n++; } }
    }));
    setPes(next);
    setExMsg({ ok: true, txt: `ATB ${exAtb}% cut applied — ${n} marks across unfenced PEs. Fenced PEs exempt.` });
    addLog("Exercise: ATB cut", `${exAtb}% across-the-board, all years, unfenced only (${n} marks)`, "warn");
  };
  const runCivPay = () => {
    const pct = parseFloat(exCiv) / 100;
    if (isNaN(pct) || pct <= 0) return;
    let next = pes, n = 0;
    pes.filter((p) => p.approp === "3400").forEach((p) => YEARS.forEach((fy) => {
      const d = +(p.fydp[fy] * pct).toFixed(1);
      if (d) { const r = tryMark(next, p.pec, fy, d, `Civ pay bill +${exCiv}%`); if (r.next) { next = r.next; n++; } }
    }));
    setPes(next);
    setExMsg({ ok: true, txt: `Civilian pay bill +${exCiv}% applied to 3400 O&M PEs only (${n} marks). Polymorphic: RDT&E/APAF unaffected. The wing is now over control — find offsets.` });
    addLog("Exercise: civ pay bill", `+${exCiv}% on 3400 O&M, all years (${n} marks) — must-pay bill`, "warn");
  };
  const runFuel = () => {
    const pct = parseFloat(exFuel) / 100;
    if (isNaN(pct)) return;
    let next = pes, n = 0;
    pes.filter((p) => p.type === "weapon").forEach((p) => {
      const d = +(p.fydp[exFuelFy] * pct).toFixed(1);
      if (d) { const r = tryMark(next, p.pec, exFuelFy, d, `Fuel adjustment ${pct > 0 ? "+" : ""}${exFuel}% ${exFuelFy}`); if (r.next) { next = r.next; n++; } }
    });
    setPes(next);
    setExMsg({ ok: true, txt: `Fuel adjustment ${pct > 0 ? "+" : ""}${exFuel}% in ${exFuelFy} — flying (weapon-type) PEs only (${n} marks). Polymorphic: base/infra PEs feel no fuel signal.` });
    addLog("Exercise: fuel adjustment", `${pct > 0 ? "+" : ""}${exFuel}% ${exFuelFy} on weapon-type PEs (${n} marks)`, "warn");
  };

  const fundUfr = (id) => {
    const u = ufrs.find((x) => x.id === id);
    const w = rollup.find((x) => x.id === id);
    const r = tryMark(pes, u.pec, u.fy, u.amt, `UFR buyback: ${u.title}`);
    if (r.err) { addLog("UFR buyback failed", r.err, "bad"); return; }
    setPes(r.next);
    setUfrs((us) => us.map((x) => (x.id === id ? { ...x, funded: true } : x)));
    addLog("UFR funded", `Wing #${w.wingPri} (${u.unit} #${u.unitPri}) ${u.title} — ${fmt(u.amt)} restored to ${u.pec} ${u.fy}`, "ok");
  };

  // ── Scenarios ────────────────────────────────────────────────────────────
  const saveScenario = () => {
    const name = scnName.trim() || `Position ${scenarios.length + 1}`;
    setScenarios((s) => [...s.filter((x) => x.name !== name), { name, ts: new Date().toLocaleTimeString(), fydp: deepCopyFydp(pes) }]);
    addLog("Scenario saved", `"${name}" — portfolio position frozen for comparison`, "ok");
    setScnName("");
  };
  const getFydp = (key) => key === "__current__" ? deepCopyFydp(pes) : scenarios.find((s) => s.name === key)?.fydp || {};
  const diffRows = useMemo(() => {
    const a = getFydp(diffA), b = getFydp(diffB), rows = [];
    pes.forEach((p) => YEARS.forEach((fy) => {
      const va = a[p.pec]?.[fy] ?? 0, vb = b[p.pec]?.[fy] ?? 0, d = +(vb - va).toFixed(1);
      if (d) rows.push({ pec: p.pec, unit: p.unit, fy, a: va, b: vb, d });
    }));
    return rows;
  }, [diffA, diffB, pes, scenarios]);

  // ── CSV import (mirrors import_marks.py) ─────────────────────────────────
  const runImport = () => {
    const lines = impText.split("\n").map((l) => l.trim()).filter(Boolean);
    let next = pes; const applied = [], rejected = [];
    lines.forEach((line) => {
      const [pec, fy, deltaS, ...justParts] = line.split(",").map((x) => x.trim());
      const delta = parseFloat(deltaS);
      if (!pec || !YEARS.includes(fy) || isNaN(delta)) { rejected.push({ line, reason: "parse error — expected PEC,FY,delta[,justification]" }); return; }
      const r = tryMark(next, pec, fy, delta, justParts.join(",") || "Imported from push sheet");
      if (r.err) rejected.push({ line, reason: r.reason || r.err });
      else { next = r.next; applied.push(`${pec} ${fy} ${fmt(delta)}`); }
    });
    setPes(next);
    setImpResult({ applied, rejected });
    if (applied.length) addLog("Marks imported", `${applied.length} applied, ${rejected.length} rejected — spreadsheet reconciled through the same validation as in-app marks`, applied.length ? "ok" : "bad");
  };

  // ── AI (Claude API — in production this is your Azure OpenAI/Bedrock RAG stack) ──
  const callClaude = async (prompt) => {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ model: "claude-sonnet-4-6", max_tokens: 1000, messages: [{ role: "user", content: prompt }] }),
    });
    const data = await res.json();
    return (data.content || []).filter((b) => b.type === "text").map((b) => b.text).join("\n");
  };
  const draftJustification = async () => {
    const u = ufrs.find((x) => x.id === aiUfr);
    const w = rollup.find((x) => x.id === aiUfr);
    const caps = CAP_SEED[u.unit].map(([t, l]) => `${t} (${NDS[l].short})`).join("; ");
    setAiBusy(true); setAiDraft(null);
    try {
      const text = await callClaude(
        `You are drafting a UFR justification for an Air Force wing corporate board. All data is NOTIONAL for a training exercise. Write 3-4 sentences of tight corporate-board prose (no headers, no bullets) covering: capability affected, NDS line-of-effort alignment, first-year impact if unfunded, and amount/FY to restore.\n\nUFR: "${u.title}" — ${u.unit}, unit priority #${u.unitPri}, wing priority #${w.wingPri}, $${u.amt}M in ${u.fy}, parent PE ${u.pec}.\nUnit capabilities and NDS alignment: ${caps}.\nGuidance requirement: ${GUIDANCE[4].text}`);
      setAiDraft(text);
    } catch (e) { setAiDraft("Error reaching the model — try again."); }
    setAiBusy(false);
  };
  const askGuidance = async () => {
    if (!aiQ.trim()) return;
    setAiBusy(true); setAiAns(null);
    try {
      const ctx = GUIDANCE.map((g) => `[${g.ref}] ${g.text}`).join("\n");
      const text = await callClaude(
        `You are a PPBE guidance assistant for a wing POM build. Answer ONLY from the notional guidance excerpts below, citing paragraph references in brackets. If the excerpts don't cover the question, say so and recommend the action officer consult XPO. Keep it to 2-4 sentences.\n\nGUIDANCE EXCERPTS (notional):\n${ctx}\n\nQUESTION: ${aiQ}`);
      setAiAns(text);
    } catch (e) { setAiAns("Error reaching the model — try again."); }
    setAiBusy(false);
  };

  // ── Analytics data ───────────────────────────────────────────────────────
  const fy34 = pes.map((p) => ({ pec: p.pec, unit: p.unit, approp: p.approp, val: +(p.fydp.FY33 * (1 + ESCALATION[p.approp])).toFixed(1) }));
  const fy34Total = +fy34.reduce((s, x) => s + x.val, 0).toFixed(1);
  const appropRollup = Object.keys(APPROP).map((a) => ({ a, tot: +pes.filter((p) => p.approp === a).reduce((s, p) => s + peTotal(p), 0).toFixed(1) }));
  const grpRollup = [...new Set(pes.map((p) => p.group))].map((g) => ({ g, tot: +pes.filter((p) => p.group === g).reduce((s, p) => s + peTotal(p), 0).toFixed(1) }));
  const wingFydpTotal = pes.reduce((s, p) => s + peTotal(p), 0);
  const buyback = useMemo(() => { let c = 0; return rollup.map((u) => { c = +(c + u.amt).toFixed(1); return { pri: u.wingPri, cum: c, title: u.title, unit: u.unit }; }); }, [rollup]);
  const suppVal = parseFloat(supp) || 0;
  const buysCount = buyback.filter((b) => b.cum <= suppVal).length;

  // ── UI helpers ───────────────────────────────────────────────────────────
  const inputStyle = { ...mono, fontSize: 13, border: `1px solid ${C.line}`, borderRadius: 6, padding: "7px 10px", background: "#FAFBFC", color: C.ink, width: "100%" };
  const labelStyle = { fontSize: 11, fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: C.mut, display: "block", marginBottom: 4 };
  const h2 = { fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: 17, textTransform: "uppercase", marginBottom: 12 };
  const btnPrimary = { width: "100%", background: C.action, color: "#fff", border: "none", borderRadius: 8, padding: "10px 0", fontWeight: 700, fontSize: 13.5, cursor: "pointer" };
  const Msg = ({ m }) => m ? (
    <div style={{ marginTop: 10, display: "flex", gap: 7, alignItems: "flex-start", fontSize: 12.5, color: m.ok ? C.ok : C.bad, fontWeight: 500 }}>
      {m.ok ? <CheckCircle2 size={15} style={{ flexShrink: 0, marginTop: 1 }} /> : <XCircle size={15} style={{ flexShrink: 0, marginTop: 1 }} />}{m.txt}
    </div>) : null;

  return (
    <div style={{ background: C.paper, minHeight: "100vh", color: C.ink, fontFamily: "'Barlow', system-ui, sans-serif" }}>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Barlow:wght@400;500;600;700&family=Barlow+Condensed:wght@600;700&family=IBM+Plex+Mono:wght@400;500;600&display=swap');
        button:focus-visible, input:focus-visible, select:focus-visible, textarea:focus-visible { outline: 2px solid ${C.action}; outline-offset: 1px; }
        @media (prefers-reduced-motion: reduce) { * { transition: none !important; } }`}</style>

      <header style={{ background: C.afBlue, color: "#fff", padding: "18px 28px", display: "flex", alignItems: "baseline", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <div>
          <div style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: 26, letterSpacing: "0.04em", textTransform: "uppercase" }}>412 TW / XPO · POM FY29–33 Wing Build</div>
          <div style={{ fontSize: 12.5, opacity: 0.85, marginTop: 2 }}>Program build workspace · Notional data · UNCLASSIFIED training aid</div>
        </div>
        <div style={{ ...mono, fontSize: 12, opacity: 0.9 }}>Cycle: POM29 · Position: Wing Corporate · {scenarios.length} scenario(s)</div>
      </header>

      {/* Balance strip */}
      <section style={{ background: C.panel, borderBottom: `1px solid ${C.line}`, padding: "14px 28px" }}>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: C.mut, marginBottom: 8 }}>Portfolio vs. TOA control ($M)</div>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${YEARS.length}, 1fr)`, gap: 12 }}>
          {YEARS.map((y) => {
            const tot = totalsByYear[y], ctl = CONTROLS[y], delta = +(tot - ctl).toFixed(1);
            const over = delta > 0.05, under = delta < -0.05;
            return (
              <div key={y}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: 16 }}>{y}</span>
                  <span style={{ ...mono, fontSize: 12 }}>{tot.toFixed(1)} / {ctl.toFixed(0)}</span>
                </div>
                <div style={{ height: 8, background: "#E3E8EF", borderRadius: 4, marginTop: 5, overflow: "hidden" }}>
                  <div style={{ width: Math.min(100, (tot / ctl) * 100) + "%", height: "100%", background: over ? C.bad : C.afBlue, transition: "width 240ms ease" }} />
                </div>
                <div style={{ ...mono, fontSize: 11.5, marginTop: 4, color: over ? C.bad : under ? C.fenced : C.ok, fontWeight: 600 }}>
                  {over ? `+${delta.toFixed(1)} over control` : under ? `${delta.toFixed(1)} under control` : "balanced"}
                </div>
              </div>);
          })}
        </div>
      </section>

      <main style={{ padding: "20px 28px", display: "grid", gridTemplateColumns: "minmax(0, 1.65fr) minmax(340px, 1fr)", gap: 18, alignItems: "start" }}>
        {/* PE table with expandable mark history */}
        <section style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 10, overflow: "hidden" }}>
          <div style={{ padding: "12px 16px", borderBottom: `1px solid ${C.line}`, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <span style={{ fontFamily: "'Barlow Condensed', sans-serif", fontWeight: 700, fontSize: 18, textTransform: "uppercase", letterSpacing: "0.03em" }}>Program Elements by Owning Unit</span>
            <span style={{ fontSize: 12, color: C.mut }}>{pes.filter((p) => p.fenced).length} fenced · click a row for mark history</span>
          </div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12.5 }}>
              <thead>
                <tr style={{ background: "#F6F8FA", color: C.mut, textAlign: "right" }}>
                  <th style={{ padding: "8px 10px", textAlign: "left", fontWeight: 600 }}>PE / Title</th>
                  <th style={{ padding: "8px 6px", textAlign: "left", fontWeight: 600 }}>Unit</th>
                  <th style={{ padding: "8px 6px", textAlign: "left", fontWeight: 600 }}>Approp</th>
                  {YEARS.map((y) => <th key={y} style={{ padding: "8px 8px", fontWeight: 600 }}>{y}</th>)}
                  <th style={{ padding: "8px 8px", fontWeight: 600 }}>FYDP</th>
                  <th style={{ padding: "8px 10px", fontWeight: 600, textAlign: "center" }}>Fence</th>
                </tr>
              </thead>
              <tbody>
                {pes.map((p) => (
                  <React.Fragment key={p.pec}>
                    <tr onClick={() => setExpandedPe(expandedPe === p.pec ? null : p.pec)}
                      style={{ borderTop: `1px solid ${C.line}`, background: p.fenced ? C.fencedBg : "transparent", cursor: "pointer" }}>
                      <td style={{ padding: "9px 10px" }}>
                        <div style={{ ...mono, fontWeight: 600, fontSize: 12, display: "flex", alignItems: "center", gap: 4 }}>
                          {expandedPe === p.pec ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                          {p.pec}{p.type !== "base" && <span style={{ color: C.mut, fontWeight: 400 }}>· {p.type}</span>}
                          {p.marks.length > 0 && <span style={{ background: "#E3E8EF", borderRadius: 99, fontSize: 10, padding: "0 6px", color: C.mut }}>{p.marks.length}</span>}
                        </div>
                        <div style={{ fontWeight: 500, marginLeft: 16 }}>{p.title}</div>
                      </td>
                      <td style={{ ...mono, padding: "9px 6px", fontSize: 11.5, whiteSpace: "nowrap" }}>{p.unit}</td>
                      <td style={{ padding: "9px 6px" }}>
                        <span style={{ background: APPROP[p.approp].bg, color: APPROP[p.approp].fg, fontSize: 11, fontWeight: 600, padding: "2px 7px", borderRadius: 99, whiteSpace: "nowrap" }}>{APPROP[p.approp].label}</span>
                      </td>
                      {YEARS.map((y) => <td key={y} style={{ ...mono, padding: "9px 8px", textAlign: "right", fontSize: 12 }}>{p.fydp[y].toFixed(1)}</td>)}
                      <td style={{ ...mono, padding: "9px 8px", textAlign: "right", fontWeight: 600, fontSize: 12 }}>{peTotal(p).toFixed(1)}</td>
                      <td style={{ padding: "9px 10px", textAlign: "center" }} onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => toggleFenceLocal(p.pec)} aria-label={p.fenced ? "Remove fence" : "Apply fence"}
                          style={{ border: `1px solid ${p.fenced ? C.fenced : C.line}`, background: p.fenced ? C.fenced : "#fff", color: p.fenced ? "#fff" : C.mut, borderRadius: 6, padding: "4px 6px", cursor: "pointer" }}>
                          {p.fenced ? <Lock size={14} /> : <Unlock size={14} />}
                        </button>
                      </td>
                    </tr>
                    {expandedPe === p.pec && (
                      <tr style={{ background: "#F9FAFC" }}>
                        <td colSpan={11} style={{ padding: "8px 16px 12px 32px" }}>
                          <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: C.mut, marginBottom: 5 }}>Mark history (audit trail — marks_log)</div>
                          {p.marks.length === 0 ? <div style={{ fontSize: 12, color: C.mut }}>No marks this cycle — position unchanged from baseline.</div> :
                            p.marks.map((m, i) => (
                              <div key={i} style={{ ...mono, fontSize: 11.5, padding: "3px 0", borderTop: i ? `1px solid ${C.line}` : "none", display: "flex", gap: 14 }}>
                                <span style={{ color: C.mut }}>{m.ts}</span>
                                <span>{m.fy}</span>
                                <span style={{ color: m.delta < 0 ? C.bad : C.ok, fontWeight: 600, minWidth: 60 }}>{fmt(m.delta)}</span>
                                <span style={{ fontFamily: "'Barlow', sans-serif", color: C.mut }}>{m.just}</span>
                              </div>))}
                        </td>
                      </tr>)}
                  </React.Fragment>
                ))}
                <tr style={{ borderTop: `2px solid ${C.ink}`, fontWeight: 700, background: "#F6F8FA" }}>
                  <td style={{ padding: "9px 10px" }} colSpan={3}>Wing portfolio total</td>
                  {YEARS.map((y) => <td key={y} style={{ ...mono, padding: "9px 8px", textAlign: "right", fontSize: 12 }}>{totalsByYear[y].toFixed(1)}</td>)}
                  <td style={{ ...mono, padding: "9px 8px", textAlign: "right", fontSize: 12 }}>{wingFydpTotal.toFixed(1)}</td>
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Right rail */}
        <section style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          {(() => {
            const PRIMARY = [["mark", "Mark", Plus], ["offset", "Offset", ArrowLeftRight], ["drill", "Drill", TrendingDown], ["ufr", "UFRs", ListChecks]];
            const MORE = [["exercise", "Exercises", FlaskConical], ["caps", "Capabilities", Shield], ["analytics", "Analytics", BarChart3], ["scenarios", "Scenarios", GitCompare], ["ai", "AI Assistant", Sparkles], ["import", "Import Marks", Upload], ["log", "Activity Log", ScrollText]];
            const moreActive = MORE.find(([id]) => id === tab);
            return (
              <div style={{ position: "relative" }}>
                <div style={{ display: "flex", gap: 5 }}>
                  {PRIMARY.map(([id, lbl, Icon]) => (
                    <button key={id} onClick={() => { setTab(id); setMenuOpen(false); }}
                      style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center", gap: 4, padding: "8px 2px", fontSize: 12, fontWeight: 600, borderRadius: 8, cursor: "pointer", whiteSpace: "nowrap",
                        border: `1px solid ${tab === id ? C.afBlue : C.line}`, background: tab === id ? C.afBlue : C.panel, color: tab === id ? "#fff" : C.ink }}>
                      <Icon size={12} /> {lbl}
                    </button>))}
                  <button onClick={() => setMenuOpen((o) => !o)} aria-label="More pages" aria-expanded={menuOpen}
                    style={{ flex: moreActive ? 1.4 : 0.6, display: "flex", alignItems: "center", justifyContent: "center", gap: 5, padding: "8px 6px", fontSize: 12, fontWeight: 600, borderRadius: 8, cursor: "pointer", whiteSpace: "nowrap",
                      border: `1px solid ${moreActive ? C.afBlue : C.line}`, background: moreActive ? C.afBlue : C.panel, color: moreActive ? "#fff" : C.ink }}>
                    {menuOpen ? <X size={15} /> : <Menu size={15} />}
                    {moreActive && !menuOpen && moreActive[1]}
                  </button>
                </div>
                {menuOpen && (
                  <div style={{ position: "absolute", top: "calc(100% + 6px)", right: 0, zIndex: 20, background: C.panel, border: `1px solid ${C.line}`, borderRadius: 10, boxShadow: "0 8px 24px rgba(16,28,51,0.14)", padding: 6, minWidth: 200 }}>
                    <div style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: C.mut, padding: "6px 10px 4px" }}>More pages</div>
                    {MORE.map(([id, lbl, Icon]) => (
                      <button key={id} onClick={() => { setTab(id); setMenuOpen(false); }}
                        style={{ display: "flex", alignItems: "center", gap: 9, width: "100%", textAlign: "left", padding: "8px 10px", fontSize: 13, fontWeight: 600, borderRadius: 7, cursor: "pointer", border: "none",
                          background: tab === id ? C.afBlue : "transparent", color: tab === id ? "#fff" : C.ink }}
                        onMouseEnter={(e) => { if (tab !== id) e.currentTarget.style.background = "#EEF1F5"; }}
                        onMouseLeave={(e) => { if (tab !== id) e.currentTarget.style.background = "transparent"; }}>
                        <Icon size={14} style={{ flexShrink: 0, color: tab === id ? "#fff" : C.afBlue }} /> {lbl}
                      </button>))}
                  </div>)}
              </div>
            );
          })()}

          <div style={{ background: C.panel, border: `1px solid ${C.line}`, borderRadius: 10, padding: 16 }}>
            {tab === "mark" && (
              <div>
                <div style={h2}>Apply POM mark</div>
                <label style={labelStyle}>Program element</label>
                <select value={mkPe} onChange={(e) => setMkPe(e.target.value)} style={{ ...inputStyle, marginBottom: 10 }}>
                  {pes.map((p) => <option key={p.pec} value={p.pec}>{p.pec} — {p.unit} — {p.title}{p.fenced ? " (fenced)" : ""}</option>)}
                </select>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                  <div><label style={labelStyle}>Fiscal year</label>
                    <select value={mkFy} onChange={(e) => setMkFy(e.target.value)} style={inputStyle}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select></div>
                  <div><label style={labelStyle}>Delta ($M, ±)</label>
                    <input value={mkDelta} onChange={(e) => setMkDelta(e.target.value)} placeholder="-15.0" style={inputStyle} /></div>
                </div>
                <label style={labelStyle}>Justification</label>
                <input value={mkJust} onChange={(e) => setMkJust(e.target.value)} placeholder="Corporate board decision, EXORD ref…" style={{ ...inputStyle, marginBottom: 12 }} />
                <button onClick={applyMark} style={btnPrimary}>Apply mark</button>
                <Msg m={mkMsg} />
                <p style={{ fontSize: 11, color: C.mut, marginTop: 10, marginBottom: 0 }}>Fences block cuts only — increases (buybacks, offsets-in) are always accepted.</p>
              </div>)}

            {tab === "offset" && (
              <div>
                <div style={h2}>Disconnect / initiative (zero-sum)</div>
                <p style={{ fontSize: 12, color: C.mut, marginTop: -6, marginBottom: 12 }}>The give is only accepted after the bill-payer take validates (fence + solvency). Wing total is unchanged.</p>
                <label style={labelStyle}>Bill-payer (take)</label>
                <select value={ofFrom} onChange={(e) => setOfFrom(e.target.value)} style={{ ...inputStyle, marginBottom: 10 }}>
                  {pes.map((p) => <option key={p.pec} value={p.pec}>{p.pec} — {p.unit}{p.fenced ? " (fenced — invalid payer)" : ""}</option>)}
                </select>
                <label style={labelStyle}>Receiver (give)</label>
                <select value={ofTo} onChange={(e) => setOfTo(e.target.value)} style={{ ...inputStyle, marginBottom: 10 }}>
                  {pes.map((p) => <option key={p.pec} value={p.pec}>{p.pec} — {p.unit}</option>)}
                </select>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                  <div><label style={labelStyle}>Fiscal year</label>
                    <select value={ofFy} onChange={(e) => setOfFy(e.target.value)} style={inputStyle}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select></div>
                  <div><label style={labelStyle}>Amount ($M)</label>
                    <input value={ofAmt} onChange={(e) => setOfAmt(e.target.value)} placeholder="5.0" style={inputStyle} /></div>
                </div>
                <label style={labelStyle}>Initiative narrative</label>
                <input value={ofJust} onChange={(e) => setOfJust(e.target.value)} placeholder="Range mod acceleration, board item 12…" style={{ ...inputStyle, marginBottom: 12 }} />
                <button onClick={executeOffset} style={btnPrimary}>Execute zero-sum offset</button>
                <Msg m={ofMsg} />
              </div>)}

            {tab === "drill" && (
              <div>
                <div style={h2}>Delta drill simulator</div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                  <div><label style={labelStyle}>Fiscal year</label>
                    <select value={drFy} onChange={(e) => { setDrFy(e.target.value); setDrPreview(null); }} style={inputStyle}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select></div>
                  <div><label style={labelStyle}>Cut amount ($M)</label>
                    <input value={drCut} onChange={(e) => { setDrCut(e.target.value); setDrPreview(null); }} placeholder="25.0" style={inputStyle} /></div>
                </div>
                <button onClick={previewDrill} style={{ ...btnPrimary, background: C.panel, color: C.action, border: `1.5px solid ${C.action}` }}>
                  <Zap size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />Preview drill</button>
                {drPreview?.err && <div style={{ marginTop: 10, display: "flex", gap: 7, fontSize: 12.5, color: C.bad, fontWeight: 500 }}><AlertTriangle size={15} style={{ flexShrink: 0, marginTop: 1 }} />{drPreview.err}</div>}
                {drPreview?.rows && (
                  <div style={{ marginTop: 12 }}>
                    <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
                      <thead><tr style={{ color: C.mut, textAlign: "right" }}>
                        <th style={{ textAlign: "left", padding: "4px", fontWeight: 600 }}>PE / Unit</th><th style={{ padding: "4px", fontWeight: 600 }}>Before</th><th style={{ padding: "4px", fontWeight: 600 }}>Take</th><th style={{ padding: "4px", fontWeight: 600 }}>After</th></tr></thead>
                      <tbody>{drPreview.rows.map((r) => (
                        <tr key={r.pec} style={{ borderTop: `1px solid ${C.line}` }}>
                          <td style={{ ...mono, padding: "5px 4px", fontSize: 11 }}>{r.pec}<br /><span style={{ color: C.mut }}>{r.unit}</span></td>
                          <td style={{ ...mono, padding: "5px 4px", textAlign: "right" }}>{r.before.toFixed(1)}</td>
                          <td style={{ ...mono, padding: "5px 4px", textAlign: "right", color: C.bad, fontWeight: 600 }}>−{r.take.toFixed(1)}</td>
                          <td style={{ ...mono, padding: "5px 4px", textAlign: "right" }}>{r.after.toFixed(1)}</td>
                        </tr>))}</tbody>
                    </table>
                    <button onClick={executeDrill} style={{ ...btnPrimary, marginTop: 10, background: C.bad }}>Execute {fmt(drPreview.cut)} cut in {drPreview.fy}</button>
                  </div>)}
              </div>)}

            {tab === "exercise" && (
              <div>
                <div style={h2}>Exercise mode — common drills</div>
                <p style={{ fontSize: 12, color: C.mut, marginTop: -6, marginBottom: 12 }}>Each drill is polymorphic: the effect depends on the PE class and appropriation, mirroring apply_atb_cut / apply_civpay_bill / apply_fuel_adjustment in pom_models.py.</p>
                <div style={{ border: `1px solid ${C.line}`, borderRadius: 8, padding: 12, marginBottom: 10 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>Across-the-board cut</div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <input value={exAtb} onChange={(e) => setExAtb(e.target.value)} style={{ ...inputStyle, width: 70 }} /><span style={{ fontSize: 12.5 }}>% off every FY · fenced PEs exempt</span>
                    <button onClick={runAtb} style={{ marginLeft: "auto", background: C.bad, color: "#fff", border: "none", borderRadius: 6, padding: "6px 14px", fontWeight: 600, fontSize: 12, cursor: "pointer" }}>Run</button>
                  </div>
                </div>
                <div style={{ border: `1px solid ${C.line}`, borderRadius: 8, padding: 12, marginBottom: 10 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>Civilian pay bill (must-pay)</div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                    <input value={exCiv} onChange={(e) => setExCiv(e.target.value)} style={{ ...inputStyle, width: 70 }} /><span style={{ fontSize: 12.5 }}>% added to 3400 O&M only</span>
                    <button onClick={runCivPay} style={{ marginLeft: "auto", background: C.fenced, color: "#fff", border: "none", borderRadius: 6, padding: "6px 14px", fontWeight: 600, fontSize: 12, cursor: "pointer" }}>Run</button>
                  </div>
                </div>
                <div style={{ border: `1px solid ${C.line}`, borderRadius: 8, padding: 12 }}>
                  <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 6 }}>Fuel price adjustment</div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    <input value={exFuel} onChange={(e) => setExFuel(e.target.value)} style={{ ...inputStyle, width: 70 }} /><span style={{ fontSize: 12.5 }}>% in</span>
                    <select value={exFuelFy} onChange={(e) => setExFuelFy(e.target.value)} style={{ ...inputStyle, width: 90 }}>{YEARS.map((y) => <option key={y}>{y}</option>)}</select>
                    <span style={{ fontSize: 12.5 }}>· flying units only</span>
                    <button onClick={runFuel} style={{ marginLeft: "auto", background: C.fenced, color: "#fff", border: "none", borderRadius: 6, padding: "6px 14px", fontWeight: 600, fontSize: 12, cursor: "pointer" }}>Run</button>
                  </div>
                </div>
                <Msg m={exMsg} />
              </div>)}

            {tab === "ufr" && (
              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 4 }}>
                  <div style={{ ...h2, marginBottom: 0 }}>Wing UFR rollup</div>
                  <select value={ufrUnit} onChange={(e) => setUfrUnit(e.target.value)} style={{ ...inputStyle, width: "auto", padding: "4px 8px", fontSize: 12 }}>
                    <option>All</option>{SQUADRONS.map((s) => <option key={s.des}>{s.des}</option>)}
                  </select>
                </div>
                <p style={{ fontSize: 12, color: C.mut, marginTop: 4, marginBottom: 10 }}>
                  Tiered: every unit's #1 outranks any #2. Unfunded balance: <b style={{ ...mono, color: C.ink }}>{fmt(unfundedTotal)}</b>
                </p>
                <div style={{ maxHeight: 440, overflowY: "auto", paddingRight: 4 }}>
                  {rollupShown.map((u) => (
                    <div key={u.id} style={{ border: `1px solid ${C.line}`, borderRadius: 8, padding: "9px 11px", marginBottom: 8, opacity: u.funded ? 0.55 : 1 }}>
                      <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "flex-start" }}>
                        <div style={{ fontWeight: 600, fontSize: 12.5 }}>
                          <span style={{ ...mono, background: C.afBlue, color: "#fff", borderRadius: 4, padding: "1px 5px", fontSize: 10.5, marginRight: 6 }}>W-{u.wingPri}</span>{u.title}
                        </div>
                        <div style={{ ...mono, fontWeight: 600, fontSize: 12, whiteSpace: "nowrap" }}>{fmt(u.amt)}</div>
                      </div>
                      <div style={{ ...mono, fontSize: 11, color: C.mut, marginTop: 3 }}>{u.unit} #{u.unitPri} · {u.pec} · {u.fy}</div>
                      {u.funded ? <div style={{ marginTop: 6, fontSize: 11.5, color: C.ok, fontWeight: 600, display: "flex", alignItems: "center", gap: 5 }}><CheckCircle2 size={13} /> Funded — restored to parent PE</div>
                        : <button onClick={() => fundUfr(u.id)} style={{ marginTop: 7, background: C.ok, color: "#fff", border: "none", borderRadius: 6, padding: "5px 11px", fontWeight: 600, fontSize: 11.5, cursor: "pointer" }}>Fund UFR</button>}
                    </div>))}
                </div>
              </div>)}

            {tab === "caps" && (
              <div>
                <div style={{ ...h2, marginBottom: 4 }}>Unit capabilities · NDS alignment</div>
                <p style={{ fontSize: 11.5, color: C.mut, marginTop: 0, marginBottom: 10 }}>Aligned to the 2026 National Defense Strategy lines of effort (implements the 2025 NSS).</p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 5, marginBottom: 12 }}>
                  {Object.entries(NDS).map(([k, l]) => {
                    const n = Object.values(CAP_SEED).flat().filter(([, loe]) => loe === k).length;
                    return <span key={k} title={l.label} style={{ background: l.bg, color: l.fg, fontSize: 10.5, fontWeight: 600, padding: "2px 8px", borderRadius: 99 }}>{l.short}: {n}/30</span>;
                  })}
                </div>
                <label style={labelStyle}>Unit</label>
                <select value={capUnit} onChange={(e) => setCapUnit(e.target.value)} style={{ ...inputStyle, marginBottom: 6 }}>
                  {SQUADRONS.map((s) => <option key={s.des}>{s.des}</option>)}
                </select>
                <div style={{ fontSize: 12, color: C.mut, marginBottom: 12 }}>
                  {SQUADRONS.find((s) => s.des === capUnit)?.group} · {SQUADRONS.find((s) => s.des === capUnit)?.mission} · Parent PE <span style={mono}>{UNIT_PEC[capUnit]}</span>
                </div>
                {CAP_SEED[capUnit].map(([title, loe], i) => (
                  <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start", borderTop: `1px solid ${C.line}`, padding: "9px 2px" }}>
                    <span style={{ ...mono, fontWeight: 600, fontSize: 12, color: C.afBlue, minWidth: 18 }}>{i + 1}</span>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13, display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap" }}>
                        {title}<span title={NDS[loe].label} style={{ background: NDS[loe].bg, color: NDS[loe].fg, fontSize: 10, fontWeight: 600, padding: "1px 7px", borderRadius: 99, whiteSpace: "nowrap" }}>{NDS[loe].short}</span>
                      </div>
                      <div style={{ fontSize: 11, color: C.mut, marginTop: 2 }}>{NDS[loe].label}</div>
                      <div style={{ fontSize: 11.5, color: C.mut, marginTop: 2 }}>Risk if unfunded: {i < 2 ? "schedule slip and reduced test point throughput" : "deferred capability; workaround with legacy assets"}</div>
                    </div>
                  </div>))}
              </div>)}

            {tab === "analytics" && (
              <div>
                <div style={h2}>Portfolio analytics</div>

                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: C.mut, marginBottom: 6 }}>UFR buyback curve — what does a supplemental buy?</div>
                <div style={{ display: "flex", gap: 8, alignItems: "center", marginBottom: 8 }}>
                  <span style={{ fontSize: 12.5 }}>Supplemental $</span>
                  <input value={supp} onChange={(e) => setSupp(e.target.value)} style={{ ...inputStyle, width: 80 }} />
                  <span style={{ fontSize: 12.5 }}>M → buys the top <b style={mono}>{buysCount}</b> of 30 UFRs</span>
                </div>
                <svg viewBox="0 0 320 130" style={{ width: "100%", border: `1px solid ${C.line}`, borderRadius: 8, background: "#FAFBFC" }} role="img" aria-label="Cumulative UFR dollars by wing priority">
                  {[0, 40, 80, 120].map((v) => {
                    const y = 115 - (v / 130) * 105;
                    return <g key={v}><line x1="30" x2="310" y1={y} y2={y} stroke={C.line} strokeWidth="0.6" /><text x="26" y={y + 3} textAnchor="end" fontSize="7" fill={C.mut} fontFamily="IBM Plex Mono">{v}</text></g>;
                  })}
                  {suppVal > 0 && suppVal <= 130 && <line x1="30" x2="310" y1={115 - (suppVal / 130) * 105} y2={115 - (suppVal / 130) * 105} stroke={C.fenced} strokeWidth="1.2" strokeDasharray="4 3" />}
                  <polyline fill="none" stroke={C.afBlue} strokeWidth="1.8"
                    points={buyback.map((b) => `${30 + (b.pri / 30) * 280},${115 - (b.cum / 130) * 105}`).join(" ")} />
                  {buyback.map((b) => (
                    <circle key={b.pri} cx={30 + (b.pri / 30) * 280} cy={115 - (b.cum / 130) * 105} r="2.2"
                      fill={b.cum <= suppVal ? C.ok : C.afBlue}><title>{`W-${b.pri} ${b.unit}: cumulative $${b.cum}M`}</title></circle>))}
                  <text x="170" y="127" textAnchor="middle" fontSize="7.5" fill={C.mut} fontFamily="Barlow">Wing priority (1–30) · cumulative $M · amber line = supplemental</text>
                </svg>

                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: C.mut, margin: "14px 0 6px" }}>FY34 escalation wedge (extends the FYDP)</div>
                <p style={{ fontSize: 11.5, color: C.mut, marginTop: 0, marginBottom: 6 }}>FY34 = FY33 × appropriation escalation index (3600: 2.1%, 3400: 2.4%, 3010: 1.9%) — the polymorphic calculate_inflation() method.</p>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
                  <tbody>
                    {fy34.map((x) => (
                      <tr key={x.pec} style={{ borderTop: `1px solid ${C.line}` }}>
                        <td style={{ ...mono, padding: "4px 2px" }}>{x.pec}</td>
                        <td style={{ padding: "4px 2px", color: C.mut }}>{x.unit}</td>
                        <td style={{ ...mono, padding: "4px 2px", textAlign: "right" }}>{x.val.toFixed(1)}</td>
                      </tr>))}
                    <tr style={{ borderTop: `2px solid ${C.ink}`, fontWeight: 700 }}>
                      <td colSpan={2} style={{ padding: "4px 2px" }}>Wing FY34 projection</td>
                      <td style={{ ...mono, padding: "4px 2px", textAlign: "right" }}>{fy34Total.toFixed(1)}</td>
                    </tr>
                  </tbody>
                </table>

                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: C.mut, margin: "14px 0 6px" }}>FYDP rollups</div>
                {appropRollup.map(({ a, tot }) => (
                  <div key={a} style={{ marginBottom: 6 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
                      <span style={{ fontWeight: 600 }}>{APPROP[a].label}</span><span style={mono}>{tot.toFixed(1)} ({((tot / wingFydpTotal) * 100).toFixed(0)}%)</span>
                    </div>
                    <div style={{ height: 7, background: "#E3E8EF", borderRadius: 4, marginTop: 2 }}>
                      <div style={{ width: (tot / wingFydpTotal) * 100 + "%", height: "100%", borderRadius: 4, background: APPROP[a].fg }} />
                    </div>
                  </div>))}
                <div style={{ height: 8 }} />
                {grpRollup.map(({ g, tot }) => (
                  <div key={g} style={{ marginBottom: 6 }}>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11.5 }}>
                      <span style={{ fontWeight: 600 }}>{g}</span><span style={mono}>{tot.toFixed(1)} ({((tot / wingFydpTotal) * 100).toFixed(0)}%)</span>
                    </div>
                    <div style={{ height: 7, background: "#E3E8EF", borderRadius: 4, marginTop: 2 }}>
                      <div style={{ width: (tot / wingFydpTotal) * 100 + "%", height: "100%", borderRadius: 4, background: C.afBlue }} />
                    </div>
                  </div>))}
              </div>)}

            {tab === "scenarios" && (
              <div>
                <div style={h2}>Scenario snapshots & diff</div>
                <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                  <input value={scnName} onChange={(e) => setScnName(e.target.value)} placeholder="Wing Recommended" style={inputStyle} />
                  <button onClick={saveScenario} style={{ background: C.action, color: "#fff", border: "none", borderRadius: 8, padding: "0 16px", fontWeight: 700, fontSize: 12.5, cursor: "pointer", whiteSpace: "nowrap" }}>Save position</button>
                </div>
                <div style={{ fontSize: 11.5, color: C.mut, marginBottom: 10 }}>
                  Saved: {scenarios.map((s) => s.name).join(" · ")}
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12 }}>
                  <div><label style={labelStyle}>Position A (from)</label>
                    <select value={diffA} onChange={(e) => setDiffA(e.target.value)} style={inputStyle}>
                      {scenarios.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}<option value="__current__">— Current —</option>
                    </select></div>
                  <div><label style={labelStyle}>Position B (to)</label>
                    <select value={diffB} onChange={(e) => setDiffB(e.target.value)} style={inputStyle}>
                      <option value="__current__">— Current —</option>{scenarios.map((s) => <option key={s.name} value={s.name}>{s.name}</option>)}
                    </select></div>
                </div>
                {diffRows.length === 0 ? <div style={{ fontSize: 12.5, color: C.mut }}>No differences — the two positions are identical.</div> : (
                  <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5 }}>
                    <thead><tr style={{ color: C.mut, textAlign: "right" }}>
                      <th style={{ textAlign: "left", padding: "4px 2px", fontWeight: 600 }}>PE</th><th style={{ padding: "4px 2px", fontWeight: 600 }}>FY</th><th style={{ padding: "4px 2px", fontWeight: 600 }}>A</th><th style={{ padding: "4px 2px", fontWeight: 600 }}>B</th><th style={{ padding: "4px 2px", fontWeight: 600 }}>Δ</th></tr></thead>
                    <tbody>{diffRows.map((r, i) => (
                      <tr key={i} style={{ borderTop: `1px solid ${C.line}` }}>
                        <td style={{ ...mono, padding: "4px 2px" }}>{r.pec}<br /><span style={{ color: C.mut, fontSize: 10.5 }}>{r.unit}</span></td>
                        <td style={{ ...mono, padding: "4px 2px", textAlign: "right" }}>{r.fy}</td>
                        <td style={{ ...mono, padding: "4px 2px", textAlign: "right" }}>{r.a.toFixed(1)}</td>
                        <td style={{ ...mono, padding: "4px 2px", textAlign: "right" }}>{r.b.toFixed(1)}</td>
                        <td style={{ ...mono, padding: "4px 2px", textAlign: "right", fontWeight: 700, color: r.d < 0 ? C.bad : C.ok }}>{fmt(r.d)}</td>
                      </tr>))}</tbody>
                  </table>)}
              </div>)}

            {tab === "ai" && (
              <div>
                <div style={h2}>AI assistant</div>
                <p style={{ fontSize: 11.5, color: C.mut, marginTop: -6, marginBottom: 12 }}>Demo wiring uses the Claude API; in a real deployment this is your Azure OpenAI / Bedrock RAG stack over accredited guidance documents. All content notional.</p>

                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: C.mut, marginBottom: 6 }}>UFR justification writer</div>
                <select value={aiUfr} onChange={(e) => setAiUfr(e.target.value)} style={{ ...inputStyle, marginBottom: 8 }}>
                  {rollup.map((u) => <option key={u.id} value={u.id}>W-{u.wingPri} · {u.unit} — {u.title}</option>)}
                </select>
                <button onClick={draftJustification} disabled={aiBusy} style={{ ...btnPrimary, opacity: aiBusy ? 0.6 : 1 }}>
                  <Sparkles size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />{aiBusy ? "Drafting…" : "Draft corporate-board justification"}</button>
                {aiDraft && <div style={{ marginTop: 10, fontSize: 12.5, background: "#F9FAFC", border: `1px solid ${C.line}`, borderRadius: 8, padding: "10px 12px", whiteSpace: "pre-wrap" }}>{aiDraft}</div>}

                <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.06em", textTransform: "uppercase", color: C.mut, margin: "16px 0 6px" }}>PPBE guidance Q&A (RAG over wing memo)</div>
                <textarea value={aiQ} onChange={(e) => setAiQ(e.target.value)} rows={2} placeholder="Can I move 3400 into 3600 at wing level?" style={{ ...inputStyle, resize: "vertical", fontFamily: "'Barlow', sans-serif", marginBottom: 8 }} />
                <button onClick={askGuidance} disabled={aiBusy} style={{ ...btnPrimary, background: C.panel, color: C.action, border: `1.5px solid ${C.action}`, opacity: aiBusy ? 0.6 : 1 }}>{aiBusy ? "Searching guidance…" : "Ask (answers cite memo paragraphs)"}</button>
                {aiAns && <div style={{ marginTop: 10, fontSize: 12.5, background: "#F9FAFC", border: `1px solid ${C.line}`, borderRadius: 8, padding: "10px 12px", whiteSpace: "pre-wrap" }}>{aiAns}</div>}
                <details style={{ marginTop: 12, fontSize: 11.5, color: C.mut }}>
                  <summary style={{ cursor: "pointer", fontWeight: 600 }}>Notional guidance corpus ({GUIDANCE.length} excerpts)</summary>
                  {GUIDANCE.map((g) => <p key={g.ref} style={{ margin: "6px 0" }}><b>[{g.ref}]</b> {g.text}</p>)}
                </details>
              </div>)}

            {tab === "import" && (
              <div>
                <div style={h2}>Import marks (round-trip)</div>
                <p style={{ fontSize: 12, color: C.mut, marginTop: -6, marginBottom: 10 }}>
                  Paste mark rows from a push sheet as <span style={mono}>PEC,FY,delta,justification</span> — one per line. Every row runs through the same fence and floor validation as in-app marks; rejects are reported, never silently dropped. (For the xlsx file itself, run <span style={mono}>import_marks.py</span> against the database.)
                </p>
                <textarea value={impText} onChange={(e) => setImpText(e.target.value)} rows={5}
                  placeholder={"0605807F,FY29,-5.0,Board mark item 4\n0401119F,FY30,2.5,Range initiative"} style={{ ...inputStyle, resize: "vertical", marginBottom: 10 }} />
                <button onClick={runImport} style={btnPrimary}><Upload size={13} style={{ verticalAlign: "-2px", marginRight: 5 }} />Reconcile marks</button>
                {impResult && (
                  <div style={{ marginTop: 10, fontSize: 12 }}>
                    {impResult.applied.map((a, i) => <div key={i} style={{ color: C.ok, ...mono, padding: "2px 0" }}>APPLIED — {a}</div>)}
                    {impResult.rejected.map((r, i) => <div key={i} style={{ color: C.bad, padding: "2px 0" }}><b>REJECTED</b> <span style={mono}>{r.line}</span> — {r.reason}</div>)}
                  </div>)}
              </div>)}

            {tab === "log" && (
              <div>
                <div style={h2}>Activity log</div>
                {log.map((e, i) => (
                  <div key={i} style={{ borderLeft: `3px solid ${e.kind === "bad" ? C.bad : e.kind === "warn" ? C.fenced : C.ok}`, padding: "6px 10px", marginBottom: 8 }}>
                    <div style={{ fontWeight: 600, fontSize: 12.5 }}>{e.t}</div>
                    <div style={{ fontSize: 12, color: C.mut }}>{e.d}</div>
                  </div>))}
              </div>)}
          </div>
        </section>
      </main>

      <footer style={{ padding: "10px 28px 22px", fontSize: 11.5, color: C.mut }}>
        Notional data mirroring pom29.db seed. Not for use with actual budget figures on unaccredited systems.
      </footer>
    </div>
  );

  function toggleFenceLocal(pec) {
    setPes((ps) => ps.map((p) => (p.pec === pec ? { ...p, fenced: !p.fenced } : p)));
    const p = pes.find((x) => x.pec === pec);
    addLog(p.fenced ? "Fence removed" : "Fence applied", `${pec} — ${p.title} (${p.unit})`, "warn");
  }
}
