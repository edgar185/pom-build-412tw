"""
pom_db.py — SQLite integration for the 412 TW POM FY29-33 build.

Schema mirrors the class architecture 1:1 so objects round-trip cleanly:
  units            <- Squadron
  program_elements <- ProgramElement (+ subclass discriminator)
  fydp_funding     <- encapsulated FYDP dict (one row per PE per FY)
  ufrs             <- UFR
  capabilities     <- Capability
  marks_log        <- ProgramElement.marks audit trail
"""
from __future__ import annotations
import sqlite3
from pom_models import (ProgramElement, WeaponSystemPE, InfrastructurePE,
                        Squadron, UFR, Capability, WingPortfolio, FYDP_YEARS)

SCHEMA = """
CREATE TABLE IF NOT EXISTS units (
    designation TEXT PRIMARY KEY,
    grp         TEXT NOT NULL,
    mission     TEXT
);
CREATE TABLE IF NOT EXISTS program_elements (
    pec      TEXT PRIMARY KEY,
    title    TEXT NOT NULL,
    approp   TEXT NOT NULL CHECK (approp IN ('3600','3400','3010')),
    unit     TEXT NOT NULL REFERENCES units(designation),
    pe_type  TEXT NOT NULL DEFAULT 'base',   -- base|weapon|infra
    fenced   INTEGER NOT NULL DEFAULT 0,
    extra    TEXT                            -- tail_count or facility
);
CREATE TABLE IF NOT EXISTS fydp_funding (
    pec        TEXT NOT NULL REFERENCES program_elements(pec),
    fiscal_year TEXT NOT NULL,
    amount_m   REAL NOT NULL CHECK (amount_m >= 0),
    PRIMARY KEY (pec, fiscal_year)
);
CREATE TABLE IF NOT EXISTS ufrs (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    unit          TEXT NOT NULL REFERENCES units(designation),
    unit_priority INTEGER NOT NULL CHECK (unit_priority BETWEEN 1 AND 5),
    wing_priority INTEGER,
    title         TEXT NOT NULL,
    pec           TEXT NOT NULL REFERENCES program_elements(pec),
    fiscal_year   TEXT NOT NULL,
    amount_m      REAL NOT NULL,
    justification TEXT,
    funded        INTEGER NOT NULL DEFAULT 0,
    UNIQUE (unit, unit_priority)
);
CREATE TABLE IF NOT EXISTS capabilities (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    unit       TEXT NOT NULL REFERENCES units(designation),
    rank       INTEGER NOT NULL CHECK (rank BETWEEN 1 AND 5),
    title      TEXT NOT NULL,
    linked_pec TEXT REFERENCES program_elements(pec),
    risk_if_unfunded TEXT,
    nds_loe    TEXT,
    UNIQUE (unit, rank)
);
CREATE TABLE IF NOT EXISTS marks_log (
    id    INTEGER PRIMARY KEY AUTOINCREMENT,
    pec   TEXT NOT NULL REFERENCES program_elements(pec),
    fiscal_year TEXT NOT NULL,
    delta REAL NOT NULL,
    justification TEXT,
    ts    TEXT DEFAULT (datetime('now'))
);
"""


def connect(path: str = "pom.db") -> sqlite3.Connection:
    con = sqlite3.connect(path)
    con.execute("PRAGMA foreign_keys = ON")
    con.executescript(SCHEMA)
    return con


# ── Object -> DB ───────────────────────────────────────────────────────────
def save_portfolio(con: sqlite3.Connection, wp: WingPortfolio):
    cur = con.cursor()
    # Units first, then PEs, then UFRs/capabilities (FK order)
    for sq in wp.squadrons.values():
        cur.execute("INSERT OR REPLACE INTO units VALUES (?,?,?)",
                    (sq.designation, sq.group, sq.mission))
    for pe in wp.pes.values():
        pe_type = ("weapon" if isinstance(pe, WeaponSystemPE)
                   else "infra" if isinstance(pe, InfrastructurePE) else "base")
        extra = (str(pe.tail_count) if pe_type == "weapon"
                 else pe.facility if pe_type == "infra" else None)
        cur.execute("""INSERT OR REPLACE INTO program_elements
            VALUES (?,?,?,?,?,?,?)""",
            (pe.pec, pe.title, pe.approp, pe.unit, pe_type,
             int(pe.fenced), extra))
        for fy, amt in pe.fydp_snapshot().items():
            cur.execute("INSERT OR REPLACE INTO fydp_funding VALUES (?,?,?)",
                        (pe.pec, fy, amt))
        for m in pe.marks:
            cur.execute("""INSERT INTO marks_log
                (pec, fiscal_year, delta, justification) VALUES (?,?,?,?)""",
                (pe.pec, m["fy"], m["delta"], m["just"]))
    for sq in wp.squadrons.values():
        for u in sq.ufrs:
            cur.execute("""INSERT OR REPLACE INTO ufrs
                (unit, unit_priority, wing_priority, title, pec,
                 fiscal_year, amount_m, justification, funded)
                VALUES (?,?,?,?,?,?,?,?,?)""",
                (u.unit, u.unit_priority, u.wing_priority, u.title, u.pec,
                 u.fiscal_year, u.amount_m, u.justification, int(u.funded)))
        for c in sq.capabilities:
            cur.execute("""INSERT OR REPLACE INTO capabilities
                (unit, rank, title, linked_pec, risk_if_unfunded, nds_loe)
                VALUES (?,?,?,?,?,?)""",
                (c.unit, c.rank, c.title, c.linked_pec,
                 c.risk_if_unfunded, c.nds_loe))
    con.commit()


# ── DB -> Object ───────────────────────────────────────────────────────────
def load_portfolio(con: sqlite3.Connection, cycle: str,
                   controls: dict[str, float]) -> WingPortfolio:
    wp = WingPortfolio(cycle, controls)
    cur = con.cursor()

    for des, grp, mission in cur.execute("SELECT * FROM units").fetchall():
        wp.add_squadron(Squadron(des, grp, mission))

    for pec, title, approp, unit, pe_type, fenced, extra in cur.execute(
            "SELECT * FROM program_elements").fetchall():
        fydp = dict(cur.execute(
            "SELECT fiscal_year, amount_m FROM fydp_funding WHERE pec=?",
            (pec,)).fetchall())
        if pe_type == "weapon":
            pe = WeaponSystemPE(pec, title, approp, unit, fydp,
                                fenced=bool(fenced),
                                tail_count=int(extra or 0))
        elif pe_type == "infra":
            pe = InfrastructurePE(pec, title, approp, unit, fydp,
                                  fenced=bool(fenced), facility=extra or "")
        else:
            pe = ProgramElement(pec, title, approp, unit, fydp,
                                fenced=bool(fenced))
        wp.add_pe(pe)

    for (unit, pri, wpri, title, pec, fy, amt, just, funded) in cur.execute(
            """SELECT unit, unit_priority, wing_priority, title, pec,
                      fiscal_year, amount_m, justification, funded FROM ufrs"""):
        wp.squadrons[unit].ufrs.append(
            UFR(pri, title, unit, pec, fy, amt, just, bool(funded), wpri))

    for (unit, rank, title, pec, risk, nds) in cur.execute(
            "SELECT unit, rank, title, linked_pec, risk_if_unfunded, "
            "nds_loe FROM capabilities"):
        wp.squadrons[unit].capabilities.append(
            Capability(rank, title, unit, pec, risk, nds))
    return wp


# ── Reporting queries (used by artifact generators) ────────────────────────
Q_FYDP_DUMP = """
SELECT pe.pec, pe.title, pe.approp, pe.unit, pe.pe_type, pe.fenced,
       f.fiscal_year, f.amount_m
FROM program_elements pe JOIN fydp_funding f ON f.pec = pe.pec
ORDER BY pe.pec, f.fiscal_year"""

Q_WING_UFRS = """
SELECT wing_priority, unit, unit_priority, title, pec, fiscal_year,
       amount_m, justification, funded
FROM ufrs ORDER BY wing_priority"""
