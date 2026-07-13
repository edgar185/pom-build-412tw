"""
generate_artifacts.py — Seeds the POM29 database and produces:
  1. rapids_push_sheet_pom29.xlsx  (baseline / mark / revised per FY)
  2. fydp_data_dump_pom29.csv      (long-format FYDP extract)
  3. ufr_tracker_pom29.xlsx        (wing rollup + per-squadron top-5 + capabilities)

ALL DATA NOTIONAL — process demonstration only.
"""
import os
import pandas as pd
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

from pom_models import (ProgramElement, WeaponSystemPE, InfrastructurePE,
                        Squadron, UFR, Capability, WingPortfolio, FYDP_YEARS)
import pom_db

OUT = "/mnt/user-data/outputs"
CYCLE = "POM29"
CONTROLS = {"FY29": 420.0, "FY30": 455.0, "FY31": 460.0,
            "FY32": 452.0, "FY33": 456.0}

# ── Styling helpers ─────────────────────────────────────────────────────────
ARIAL = Font(name="Arial", size=10)
HDR = Font(name="Arial", size=10, bold=True, color="FFFFFF")
HDR_FILL = PatternFill("solid", fgColor="00308F")
INPUT_FONT = Font(name="Arial", size=10, color="0000FF")   # blue = input
FENCE_FILL = PatternFill("solid", fgColor="FEF3E2")
TOTAL_FONT = Font(name="Arial", size=10, bold=True)
THIN = Border(bottom=Side(style="thin", color="D4DAE3"))
MONEY = "$#,##0.0;($#,##0.0);-"


def style_header(ws, row, ncols):
    for c in range(1, ncols + 1):
        cell = ws.cell(row=row, column=c)
        cell.font = HDR
        cell.fill = HDR_FILL
        cell.alignment = Alignment(horizontal="center", vertical="center")


# ── 1. Seed the portfolio ───────────────────────────────────────────────────
def build_portfolio() -> WingPortfolio:
    wp = WingPortfolio(CYCLE, CONTROLS)

    squadron_defs = [
        ("411 FLTS", "412 OG",  "F-22 developmental test"),
        ("416 FLTS", "412 OG",  "F-16 developmental test"),
        ("418 FLTS", "412 OG",  "Global Reach (mobility/tanker) test"),
        ("419 FLTS", "412 OG",  "Global Power (bomber) test"),
        ("461 FLTS", "412 OG",  "F-35 integrated test"),
        ("771 TS",   "412 EWG", "Electronic warfare ground test"),
    ]
    for d, g, m in squadron_defs:
        wp.add_squadron(Squadron(d, g, m))

    pes = [
        WeaponSystemPE("0207138F", "F-22 Test Squadron Support", "3400",
                       "411 FLTS", {"FY29": 58.2, "FY30": 59.4, "FY31": 60.7,
                                    "FY32": 62.0, "FY33": 63.3}, tail_count=6),
        WeaponSystemPE("0207133F", "F-16 Test Squadron Support", "3400",
                       "416 FLTS", {"FY29": 44.6, "FY30": 45.5, "FY31": 46.4,
                                    "FY32": 47.4, "FY33": 48.4}, tail_count=9),
        ProgramElement("0401119F", "Mobility Test Support", "3400",
                       "418 FLTS", {"FY29": 31.8, "FY30": 32.5, "FY31": 33.2,
                                    "FY32": 33.9, "FY33": 34.6}),
        ProgramElement("0101113F", "Bomber Test Support", "3600",
                       "419 FLTS", {"FY29": 47.3, "FY30": 52.1, "FY31": 54.0,
                                    "FY32": 50.6, "FY33": 49.2}),
        WeaponSystemPE("0207142F", "F-35 Integrated Test Force Support",
                       "3600", "461 FLTS",
                       {"FY29": 88.4, "FY30": 95.2, "FY31": 97.8,
                        "FY32": 96.1, "FY33": 98.0},
                       tail_count=11, fenced=True),
        InfrastructurePE("0604759F", "EW Test Infrastructure (BAF/IBAR)",
                         "3600", "771 TS",
                         {"FY29": 62.4, "FY30": 71.0, "FY31": 68.3,
                          "FY32": 64.9, "FY33": 66.1},
                         facility="Benefield Anechoic Facility", fenced=True),
        ProgramElement("0605807F", "Test & Evaluation Support (Wing)",
                       "3600", "412 TW/XPO",
                       {"FY29": 86.9, "FY30": 98.6, "FY31": 99.1,
                        "FY32": 96.4, "FY33": 95.8}),
    ]
    # Wing-level owner needs a unit row too
    wp.add_squadron(Squadron("412 TW/XPO", "412 TW", "Wing plans & programs"))
    for pe in pes:
        wp.add_pe(pe)

    # -- Top-5 UFRs per squadron (notional titles/amounts) -------------------
    ufr_seed = {
        "411 FLTS": [("F-22 avionics regression rig refresh", 6.8),
                     ("Additional instrumentation pallets", 4.2),
                     ("Secure debrief facility upgrade", 3.5),
                     ("Chase aircraft flight-hour plus-up", 2.9),
                     ("Test data storage expansion", 1.6)],
        "416 FLTS": [("F-16 datalink test pod procurement", 5.9),
                     ("Loads flight-test instrumentation", 4.7),
                     ("Simulator concurrency update", 3.1),
                     ("Weapons separation camera suite", 2.4),
                     ("Maintenance backshop tooling", 1.2)],
        "418 FLTS": [("Aerial refueling test boom sensors", 7.4),
                     ("Cargo airdrop test rigging sets", 3.8),
                     ("Telemetry relay for extended sorties", 3.3),
                     ("Loadmaster training devices", 2.1),
                     ("Ramp test equipment recap", 1.4)],
        "419 FLTS": [("Bomber weapons bay instrumentation", 8.6),
                     ("Long-duration sortie telemetry", 5.2),
                     ("Egress test fixture modernization", 3.9),
                     ("Mission planning cell hardware", 2.6),
                     ("Spares for legacy test assets", 1.8)],
        "461 FLTS": [("F-35 mission systems lab expansion", 9.5),
                     ("Coolant cart and support equipment", 4.9),
                     ("Additional ITF data engineers (CME)", 4.1),
                     ("Hot-pit refueling test mods", 2.7),
                     ("Classified storage expansion", 1.9)],
        "771 TS":   [("Threat emitter fidelity upgrade", 12.5),
                     ("Anechoic chamber crane recap", 6.3),
                     ("Open-air range RF instrumentation", 5.7),
                     ("EW reprogramming lab licenses", 3.2),
                     ("Chamber HVAC reliability mod", 2.2)],
    }
    unit_pec = {"411 FLTS": "0207138F", "416 FLTS": "0207133F",
                "418 FLTS": "0401119F", "419 FLTS": "0101113F",
                "461 FLTS": "0207142F", "771 TS": "0604759F"}
    for unit, items in ufr_seed.items():
        for i, (title, amt) in enumerate(items, 1):
            wp.squadrons[unit].ufrs.append(
                UFR(i, title, unit, unit_pec[unit], "FY29", amt,
                    f"{unit} #{i} priority; restores planned {title.lower()} "
                    f"deferred at wing corporate."))

    # -- Top-5 capabilities per unit, mapped to 2026 NDS lines of effort ------
    # LOE keys: HD = Homeland Defense & Deterring Strategic Attack
    #           PRC = Deterring China / Indo-Pacific Denial
    #           ALLY = Allied Burden-Sharing & Interoperability
    #           DIB = Mobilizing the Defense Industrial Base & Modernization
    NDS_LOE = {
        "HD":   "NDS LOE 1 — Homeland Defense & Deterring Strategic Attack",
        "PRC":  "NDS LOE 2 — Deterring China / Indo-Pacific Denial",
        "ALLY": "NDS LOE 3 — Allied Burden-Sharing & Interoperability",
        "DIB":  "NDS LOE 4 — Defense Industrial Base & Modernization",
    }
    cap_seed = {
        "411 FLTS": [("F-22 OFP regression test", "PRC"),
                     ("Envelope expansion sorties", "PRC"),
                     ("Sensor fusion evaluation", "PRC"),
                     ("Weapons integration test", "PRC"),
                     ("Sustainment mod verification", "DIB")],
        "416 FLTS": [("F-16 OFP & datalink test", "PRC"),
                     ("Store separation test", "PRC"),
                     ("Loads & flutter test", "DIB"),
                     ("AGCAS/Auto-GCAS verification", "HD"),
                     ("FMS configuration test", "ALLY")],
        "418 FLTS": [("Aerial refueling certification", "PRC"),
                     ("Airdrop test", "PRC"),
                     ("Mobility avionics upgrades", "DIB"),
                     ("Aeromedical config test", "HD"),
                     ("Austere field operations test", "PRC")],
        "419 FLTS": [("Bomber weapons certification", "PRC"),
                     ("Long-range strike test", "PRC"),
                     ("Defensive systems evaluation", "PRC"),
                     ("Nuclear surety test support", "HD"),
                     ("Comms/connectivity upgrades", "DIB")],
        "461 FLTS": [("F-35 mission systems test", "PRC"),
                     ("Block upgrade flight test", "DIB"),
                     ("Weapons envelope clearance", "PRC"),
                     ("Interoperability trials", "ALLY"),
                     ("Reliability & maintainability data", "DIB")],
        "771 TS":   [("Installed-systems EW test (BAF)", "PRC"),
                     ("RF threat simulation", "PRC"),
                     ("EW reprogramming validation", "PRC"),
                     ("Spectrum interference test", "HD"),
                     ("Open-air EW range events", "PRC")],
    }
    for unit, caps in cap_seed.items():
        for i, (title, loe) in enumerate(caps, 1):
            wp.squadrons[unit].capabilities.append(
                Capability(i, title, unit, unit_pec[unit],
                           risk_if_unfunded="Schedule slip and reduced test "
                                            "point throughput" if i <= 2 else
                                            "Deferred capability; workaround "
                                            "with legacy assets",
                           nds_loe=NDS_LOE[loe]))
    return wp


# ── 2. RAPIDS-style push sheet ──────────────────────────────────────────────
def make_push_sheet(wp: WingPortfolio, path: str):
    wb = Workbook()
    ws = wb.active
    ws.title = "POM29 Push Sheet"

    ws["A1"] = "412 TW / XPO — POM FY29-33 RAPIDS Push Sheet (NOTIONAL)"
    ws["A1"].font = Font(name="Arial", size=12, bold=True)
    ws["A2"] = ("Legend: BLUE cells (Mark columns) are inputs — enter POM "
                "marks in $M (negative = cut). Revised and totals are "
                "formulas. Example: a -5.0 mark is prefilled at 0605807F "
                "FY29. Fenced PEs are shaded; do not mark without wing "
                "corporate approval. All figures notional.")
    ws["A2"].font = Font(name="Arial", size=9, italic=True)
    ws.merge_cells("A2:S2")

    hdr_row = 4
    headers = ["PEC", "Title", "Approp", "Unit", "Fenced"]
    for fy in FYDP_YEARS:
        headers += [f"{fy} Base ($M)", f"{fy} Mark ($M)", f"{fy} Rev ($M)"]
    headers += ["FYDP Rev Total ($M)"]
    for c, h in enumerate(headers, 1):
        ws.cell(row=hdr_row, column=c, value=h)
    style_header(ws, hdr_row, len(headers))

    r = hdr_row + 1
    first_data = r
    for pe in wp.pes.values():
        ws.cell(row=r, column=1, value=pe.pec).font = ARIAL
        ws.cell(row=r, column=2, value=pe.title).font = ARIAL
        ws.cell(row=r, column=3, value=pe.approp).font = ARIAL
        ws.cell(row=r, column=4, value=pe.unit).font = ARIAL
        ws.cell(row=r, column=5, value="Y" if pe.fenced else "").font = ARIAL
        col = 6
        rev_cells = []
        for fy in FYDP_YEARS:
            base = ws.cell(row=r, column=col, value=pe.get_funding(fy))
            base.font = ARIAL; base.number_format = MONEY
            mark = ws.cell(row=r, column=col + 1, value=0.0)
            mark.font = INPUT_FONT; mark.number_format = MONEY
            bcol = base.coordinate; mcol = mark.coordinate
            rev = ws.cell(row=r, column=col + 2, value=f"={bcol}+{mcol}")
            rev.font = ARIAL; rev.number_format = MONEY
            rev_cells.append(rev.coordinate)
            col += 3
        tot = ws.cell(row=r, column=col,
                      value="=" + "+".join(rev_cells))
        tot.font = TOTAL_FONT; tot.number_format = MONEY
        if pe.fenced:
            for c in range(1, col + 1):
                ws.cell(row=r, column=c).fill = FENCE_FILL
        for c in range(1, col + 1):
            ws.cell(row=r, column=c).border = THIN
        r += 1
    last_data = r - 1

    # Example mark per legend: -5.0 on unfenced wing PE 0605807F, FY29 mark col (G)
    for row in range(first_data, last_data + 1):
        if ws.cell(row=row, column=1).value == "0605807F":
            ws.cell(row=row, column=7, value=-5.0).font = INPUT_FONT
            ws.cell(row=row, column=7).number_format = MONEY

    # Totals / controls / delta rows
    lbls = ["Wing revised total", "TOA control", "Delta to control"]
    for i, lbl in enumerate(lbls):
        ws.cell(row=r + i, column=2, value=lbl).font = TOTAL_FONT
    col = 6
    for j, fy in enumerate(FYDP_YEARS):
        rev_col_letter = ws.cell(row=hdr_row, column=col + 2).coordinate[:-1]
        rng = f"{rev_col_letter}{first_data}:{rev_col_letter}{last_data}"
        t = ws.cell(row=r, column=col + 2, value=f"=SUM({rng})")
        t.font = TOTAL_FONT; t.number_format = MONEY
        ctl = ws.cell(row=r + 1, column=col + 2, value=CONTROLS[fy])
        ctl.font = INPUT_FONT; ctl.number_format = MONEY
        d = ws.cell(row=r + 2, column=col + 2,
                    value=f"={t.coordinate}-{ctl.coordinate}")
        d.font = TOTAL_FONT; d.number_format = MONEY
        col += 3

    widths = {"A": 11, "B": 34, "C": 8, "D": 11, "E": 7}
    for k, w in widths.items():
        ws.column_dimensions[k].width = w
    from openpyxl.utils import get_column_letter
    for c in range(6, len(headers) + 1):
        ws.column_dimensions[get_column_letter(c)].width = 13
    ws.freeze_panes = "A5"
    wb.save(path)


# ── 3. FYDP data dump ───────────────────────────────────────────────────────
def make_fydp_dump(con, path: str):
    df = pd.read_sql_query(pom_db.Q_FYDP_DUMP, con)
    df.insert(0, "cycle", CYCLE)
    df["fenced"] = df["fenced"].map({0: "N", 1: "Y"})
    df.to_csv(path, index=False)


# ── 4. UFR tracker workbook ─────────────────────────────────────────────────
def make_ufr_tracker(wp: WingPortfolio, path: str):
    wb = Workbook()

    # -- Wing rollup tab --
    ws = wb.active
    ws.title = "Wing Rollup"
    ws["A1"] = "412 TW UFR Tracker — POM FY29-33 (NOTIONAL)"
    ws["A1"].font = Font(name="Arial", size=12, bold=True)
    ws["A2"] = ("Wing priority merges each squadron's top-5: every unit's #1 "
                "outranks any #2 (tiered), larger dollar value first within a "
                "tier. Cumulative column is a running-sum formula for "
                "supplemental what-ifs. All figures notional.")
    ws["A2"].font = Font(name="Arial", size=9, italic=True)
    ws.merge_cells("A2:I2")

    heads = ["Wing Pri", "Unit", "Unit Pri", "Title", "Parent PEC", "FY",
             "Amount ($M)", "Cumulative ($M)", "Funded"]
    for c, h in enumerate(heads, 1):
        ws.cell(row=4, column=c, value=h)
    style_header(ws, 4, len(heads))

    rollup = wp.wing_ufr_rollup()
    r = 5
    for u in rollup:
        vals = [u.wing_priority, u.unit, u.unit_priority, u.title, u.pec,
                u.fiscal_year, u.amount_m]
        for c, v in enumerate(vals, 1):
            cell = ws.cell(row=r, column=c, value=v)
            cell.font = ARIAL
            cell.border = THIN
        ws.cell(row=r, column=7).number_format = MONEY
        cum = ws.cell(row=r, column=8,
                      value=f"=SUM($G$5:G{r})")
        cum.font = ARIAL; cum.number_format = MONEY; cum.border = THIN
        f = ws.cell(row=r, column=9, value="Y" if u.funded else "N")
        f.font = INPUT_FONT; f.border = THIN
        r += 1
    tot = ws.cell(row=r, column=7, value=f"=SUM(G5:G{r-1})")
    tot.font = TOTAL_FONT; tot.number_format = MONEY
    ws.cell(row=r, column=4, value="Total unfunded").font = TOTAL_FONT

    for k, w in {"A": 9, "B": 11, "C": 8, "D": 42, "E": 12, "F": 6,
                 "G": 13, "H": 15, "I": 8}.items():
        ws.column_dimensions[k].width = w
    ws.freeze_panes = "A5"

    # -- One tab per squadron --
    for sq in wp.squadrons.values():
        if not sq.ufrs:
            continue
        t = wb.create_sheet(sq.designation.replace("/", "-"))
        t["A1"] = f"{sq.designation} ({sq.group}) — Top 5 UFRs & Capabilities"
        t["A1"].font = Font(name="Arial", size=11, bold=True)

        heads = ["Unit Pri", "UFR Title", "Parent PEC", "FY", "Amount ($M)",
                 "Justification"]
        for c, h in enumerate(heads, 1):
            t.cell(row=3, column=c, value=h)
        style_header(t, 3, len(heads))
        r = 4
        for u in sq.top_ufrs():
            for c, v in enumerate([u.unit_priority, u.title, u.pec,
                                   u.fiscal_year, u.amount_m,
                                   u.justification], 1):
                cell = t.cell(row=r, column=c, value=v)
                cell.font = ARIAL; cell.border = THIN
            t.cell(row=r, column=5).number_format = MONEY
            r += 1
        st = t.cell(row=r, column=5, value=f"=SUM(E4:E{r-1})")
        st.font = TOTAL_FONT; st.number_format = MONEY
        t.cell(row=r, column=2, value="Squadron total").font = TOTAL_FONT

        r += 2
        t.cell(row=r, column=1, value="Top 5 Capabilities").font = \
            Font(name="Arial", size=10, bold=True)
        r += 1
        for c, h in enumerate(["Rank", "Capability", "Linked PEC",
                               "NDS Alignment", "Risk if Unfunded"], 1):
            t.cell(row=r, column=c, value=h)
        style_header(t, r, 5)
        r += 1
        for cap in sq.top_capabilities():
            for c, v in enumerate([cap.rank, cap.title, cap.linked_pec,
                                   cap.nds_loe, cap.risk_if_unfunded], 1):
                cell = t.cell(row=r, column=c, value=v)
                cell.font = ARIAL; cell.border = THIN
            r += 1
        for k, w in {"A": 9, "B": 42, "C": 12, "D": 52, "E": 45,
                     "F": 60}.items():
            t.column_dimensions[k].width = w

    wb.save(path)


# ── Main ────────────────────────────────────────────────────────────────────
if __name__ == "__main__":
    os.makedirs(OUT, exist_ok=True)
    wp = build_portfolio()
    wp.wing_ufr_rollup()                       # assign wing priorities

    con = pom_db.connect(os.path.join(OUT, "pom29.db"))
    pom_db.save_portfolio(con, wp)

    make_push_sheet(wp, os.path.join(OUT, "rapids_push_sheet_pom29.xlsx"))
    make_fydp_dump(con, os.path.join(OUT, "fydp_data_dump_pom29.csv"))
    make_ufr_tracker(wp, os.path.join(OUT, "ufr_tracker_pom29.xlsx"))

    print("Balance report:", wp.balance_report())
    print("UFRs rolled up:", len(wp.wing_ufr_rollup()))
    print("Artifacts written to", OUT)
