"""
import_marks.py — Round-trip importer: reads Mark columns from a RAPIDS push
sheet (rapids_push_sheet_pom29.xlsx) and applies them to the database through
the validated object model, so spreadsheet inputs and app state reconcile.

Usage: python3 import_marks.py <push_sheet.xlsx> <pom.db>

Every mark goes through ProgramElement.apply_pom_mark(), so fence rules and
the negative-funding floor apply identically to Excel-entered marks. Applied
marks land in marks_log; rejections are reported, never silently dropped.
"""
import sys
from openpyxl import load_workbook
from pom_models import FYDP_YEARS, PomError
import pom_db

CYCLE = "POM29"
CONTROLS = {"FY29": 420.0, "FY30": 455.0, "FY31": 460.0,
            "FY32": 452.0, "FY33": 456.0}
HDR_ROW = 4
PEC_COL = 1
FIRST_FY_COL = 6          # FY29 Base; each FY block is Base/Mark/Rev (3 cols)


def read_marks(xlsx_path: str) -> list[dict]:
    wb = load_workbook(xlsx_path, data_only=True)
    ws = wb.active
    marks = []
    r = HDR_ROW + 1
    while True:
        pec = ws.cell(row=r, column=PEC_COL).value
        if not pec or not str(pec).endswith("F"):
            break
        for i, fy in enumerate(FYDP_YEARS):
            mark_col = FIRST_FY_COL + i * 3 + 1
            val = ws.cell(row=r, column=mark_col).value
            if isinstance(val, (int, float)) and abs(val) > 1e-9:
                marks.append({"pec": str(pec), "fy": fy,
                              "delta": round(float(val), 1)})
        r += 1
    return marks


def apply_marks(db_path: str, marks: list[dict]) -> dict:
    con = pom_db.connect(db_path)
    wp = pom_db.load_portfolio(con, CYCLE, CONTROLS)
    applied, rejected = [], []
    for m in marks:
        pe = wp.pes.get(m["pec"])
        if pe is None:
            rejected.append({**m, "reason": "unknown PEC"})
            continue
        try:
            msg = pe.apply_pom_mark(m["fy"], m["delta"],
                                    "Imported from push sheet")
            applied.append(msg)
        except PomError as e:
            rejected.append({**m, "reason": str(e)})
    pom_db.save_portfolio(con, wp)
    con.close()
    return {"applied": applied, "rejected": rejected,
            "balance": wp.balance_report()}


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit("usage: python3 import_marks.py <push_sheet.xlsx> <pom.db>")
    marks = read_marks(sys.argv[1])
    print(f"Found {len(marks)} non-zero mark(s) in push sheet")
    result = apply_marks(sys.argv[2], marks)
    for a in result["applied"]:
        print("  APPLIED :", a)
    for rj in result["rejected"]:
        print(f"  REJECTED: {rj['pec']} {rj['fy']} {rj['delta']:+.1f} — "
              f"{rj['reason']}")
    print("Post-import balance:")
    for fy, row in result["balance"].items():
        print(f"  {fy}: {row['portfolio']:.1f} vs control "
              f"{row['control']:.0f} (delta {row['delta']:+.1f})")
