# 412 TW / XPO — POM FY29–33 Build Workspace

A full-stack POM (Program Objective Memorandum) build tool for the 412th Test
Wing Plans & Programs office. **All data is notional** — this is a process
demonstration and training aid. Do not load actual budget figures on
unaccredited systems.

## Architecture

    React frontend (pom-build-412tw.jsx)
        │  in production: HTTP to the API layer
        ▼
    FastAPI service (api.py) ── role-based access (viewer/submitter/approver)
        │
        ▼
    Object model (pom_models.py) ── ALL funding changes flow through here
        │
        ▼
    SQLite (pom_db.py → pom29.db) ── units, PEs, FYDP, UFRs, capabilities,
                                     marks_log audit trail
        ▲
        │
    Excel round-trip (import_marks.py ⇄ rapids_push_sheet_pom29.xlsx)

The object model is the single enforcement point for business rules
(fences block cuts, funding floor at zero, tiered UFR rollup), so the API,
the importer, and the artifact generators can never disagree about validity.

## Files

| File | Purpose |
|---|---|
| `pom_models.py` | Class architecture: `ProgramElement` (+ `WeaponSystemPE`, `InfrastructurePE`), `Squadron`, `UFR`, `Capability` (with 2026 NDS line-of-effort), `Disconnect` (zero-sum offsets), `WingPortfolio`, scenario `snapshot`/`diff_snapshots`, polymorphic exercises (`apply_atb_cut`, `apply_civpay_bill`, `apply_fuel_adjustment`), `extend_fydp` escalation |
| `pom_db.py` | SQLite schema + object↔DB round-trip (`save_portfolio` / `load_portfolio`) |
| `generate_artifacts.py` | Seeds the database and produces the push sheet, FYDP dump, and UFR tracker |
| `import_marks.py` | Reads Mark columns from the push sheet and reconciles them into the DB through the validated model |
| `api.py` | FastAPI layer: `/pes`, `/balance`, `/marks`, `/offsets`, `/ufrs/rollup`, `/ufrs/{unit}/{pri}/fund`, `/marks/log`, `/scenarios(+/diff)` |
| `test_pom.py` | 14 pytest cases: fence semantics, funding floor, rollup ordering, zero-sum offsets, polymorphic exercises, snapshot diff, escalation |
| `pom-build-412tw.jsx` | React UI: balance strip, PE table w/ expandable mark history, mark / offset / drill / exercise panels, tiered UFR rollup, NDS-aligned capabilities, analytics (buyback curve, FY34 wedge, rollups), scenario diff, AI assistant, CSV mark import, activity log |
| `pom29.db` | Seeded SQLite database |
| `rapids_push_sheet_pom29.xlsx` | Baseline/Mark/Revised per FY with live formulas and control deltas |
| `ufr_tracker_pom29.xlsx` | Wing rollup + per-squadron top-5 UFRs and NDS-aligned capabilities |
| `fydp_data_dump_pom29.csv` | Long-format FYDP extract for Power BI / pandas |

## Quick start

    pip install openpyxl pandas fastapi "uvicorn[standard]" pytest httpx

    python3 generate_artifacts.py          # seed pom29.db + build artifacts
    python3 -m pytest test_pom.py -v       # verify business rules (14 tests)
    uvicorn api:app --reload               # API at http://127.0.0.1:8000/docs

    # Round-trip: enter marks in the push sheet's blue Mark cells, then
    python3 import_marks.py rapids_push_sheet_pom29.xlsx pom29.db

## Roles (demo auth via X-Role header — swap for CAC/SSO in production)

- **viewer** — board member: read-only
- **submitter** — squadron AO: save scenarios, submit for own unit
- **approver** — XPO: apply marks, execute offsets/drills, fund UFRs

## Key business rules (enforced in `pom_models.py`, tested in `test_pom.py`)

1. **Fences block cuts, not increases** — a fenced PE can still receive UFR
   buybacks and offsets-in.
2. **Funding floor** — no mark may drive any PE/FY below zero.
3. **Zero-sum offsets** — the bill-payer take must validate (fence + solvency)
   before the give is accepted; wing totals are unchanged.
4. **Tiered UFR rollup** — every unit's #1 outranks any unit's #2; larger
   dollar first within a tier.
5. **Polymorphic exercises** — ATB skips fenced PEs, civ pay bills hit 3400
   O&M only, fuel adjustments touch flying (weapon-type) PEs only.

## NDS alignment

Capabilities are tagged to the four lines of effort distilled from the 2026
National Defense Strategy (Jan 2026, implementing the 2025 NSS): Homeland
Defense & Deterring Strategic Attack; Deterring China / Indo-Pacific Denial;
Allied Burden-Sharing & Interoperability; Defense Industrial Base &
Modernization.

## AI assistant note

The frontend's AI tab is demo-wired to the Claude API (justification writer +
RAG-lite Q&A over five notional guidance excerpts). In a real deployment,
point it at your accredited RAG stack (Azure OpenAI / Bedrock) over actual
wing guidance, AFI 65-601, and the PPBE handbook.
