"""
api.py — FastAPI layer between the React frontend and the SQLite database,
so the frontend stops carrying its own copy of the seed data.

Run: uvicorn api:app --reload
Docs: http://127.0.0.1:8000/docs

Roles (demo auth via X-Role header; swap for CAC/SSO in production):
  viewer    — read-only board member: GET endpoints only
  submitter — squadron AO: may submit UFRs/marks for own unit (X-Unit header)
  approver  — XPO: may apply marks, execute offsets/drills, fund UFRs
"""
from fastapi import FastAPI, Header, HTTPException, Depends
from pydantic import BaseModel, Field
from pom_models import (Disconnect, PomError, snapshot, diff_snapshots,
                        FYDP_YEARS)
import pom_db

DB_PATH = "pom29.db"
CYCLE = "POM29"
CONTROLS = {"FY29": 420.0, "FY30": 455.0, "FY31": 460.0,
            "FY32": 452.0, "FY33": 456.0}
ROLES = {"viewer": 0, "submitter": 1, "approver": 2}
_scenarios: dict[str, dict] = {}      # in-memory; move to a table for prod

app = FastAPI(title="412 TW POM29 API", version="1.0",
              description="Notional data — process demonstration only.")


def get_portfolio():
    con = pom_db.connect(DB_PATH)
    try:
        yield con, pom_db.load_portfolio(con, CYCLE, CONTROLS)
    finally:
        con.close()


def require_role(minimum: str):
    def dep(x_role: str = Header(default="viewer")):
        if ROLES.get(x_role, -1) < ROLES[minimum]:
            raise HTTPException(403, f"Requires role >= {minimum}")
        return x_role
    return dep


class MarkIn(BaseModel):
    pec: str
    fy: str
    delta: float
    justification: str = ""


class OffsetIn(BaseModel):
    from_pec: str
    to_pec: str
    fy: str
    amount_m: float = Field(gt=0)
    justification: str = ""


class ScenarioIn(BaseModel):
    name: str


# ── Read endpoints (any role) ───────────────────────────────────────────────
@app.get("/pes")
def list_pes(ctx=Depends(get_portfolio)):
    _, wp = ctx
    return [{"pec": p.pec, "title": p.title, "approp": p.approp,
             "unit": p.unit, "fenced": p.fenced,
             "fydp": p.fydp_snapshot(), "total": p.total()}
            for p in wp.pes.values()]


@app.get("/balance")
def balance(ctx=Depends(get_portfolio)):
    _, wp = ctx
    return wp.balance_report()


@app.get("/ufrs/rollup")
def ufr_rollup(ctx=Depends(get_portfolio)):
    _, wp = ctx
    return [{"wing_priority": u.wing_priority, "unit": u.unit,
             "unit_priority": u.unit_priority, "title": u.title,
             "pec": u.pec, "fy": u.fiscal_year, "amount_m": u.amount_m,
             "funded": u.funded} for u in wp.wing_ufr_rollup()]


@app.get("/marks/log")
def marks_log(ctx=Depends(get_portfolio)):
    con, _ = ctx
    rows = con.execute("SELECT pec, fiscal_year, delta, justification, ts "
                       "FROM marks_log ORDER BY id DESC").fetchall()
    return [dict(zip(["pec", "fy", "delta", "justification", "ts"], r))
            for r in rows]


# ── Write endpoints (approver) ──────────────────────────────────────────────
@app.post("/marks", dependencies=[Depends(require_role("approver"))])
def apply_mark(m: MarkIn, ctx=Depends(get_portfolio)):
    con, wp = ctx
    pe = wp.pes.get(m.pec)
    if pe is None:
        raise HTTPException(404, f"Unknown PEC {m.pec}")
    try:
        msg = pe.apply_pom_mark(m.fy, m.delta, m.justification)
    except PomError as e:
        raise HTTPException(422, str(e))
    pom_db.save_portfolio(con, wp)
    return {"result": msg, "balance": wp.balance_report()}


@app.post("/offsets", dependencies=[Depends(require_role("approver"))])
def execute_offset(o: OffsetIn, ctx=Depends(get_portfolio)):
    con, wp = ctx
    try:
        msg = Disconnect(o.from_pec, o.to_pec, o.fy, o.amount_m,
                         o.justification).execute(wp)
    except PomError as e:
        raise HTTPException(422, str(e))
    pom_db.save_portfolio(con, wp)
    return {"result": msg, "balance": wp.balance_report()}


@app.post("/ufrs/{unit}/{unit_priority}/fund",
          dependencies=[Depends(require_role("approver"))])
def fund_ufr(unit: str, unit_priority: int, ctx=Depends(get_portfolio)):
    con, wp = ctx
    sq = wp.squadrons.get(unit)
    u = next((x for x in (sq.ufrs if sq else []) 
              if x.unit_priority == unit_priority), None)
    if u is None:
        raise HTTPException(404, "UFR not found")
    if u.funded:
        raise HTTPException(409, "Already funded")
    wp.pes[u.pec].apply_pom_mark(u.fiscal_year, u.amount_m,
                                 f"UFR buyback: {u.title}")
    u.funded = True
    pom_db.save_portfolio(con, wp)
    return {"funded": u.title, "amount_m": u.amount_m,
            "balance": wp.balance_report()}


# ── Scenarios ───────────────────────────────────────────────────────────────
@app.post("/scenarios", dependencies=[Depends(require_role("submitter"))])
def save_scenario(s: ScenarioIn, ctx=Depends(get_portfolio)):
    _, wp = ctx
    _scenarios[s.name] = snapshot(wp, s.name)
    return {"saved": s.name, "count": len(_scenarios)}


@app.get("/scenarios")
def list_scenarios():
    return list(_scenarios.keys())


@app.get("/scenarios/diff")
def scenario_diff(a: str, b: str):
    if a not in _scenarios or b not in _scenarios:
        raise HTTPException(404, "Scenario not found")
    return diff_snapshots(_scenarios[a], _scenarios[b])
