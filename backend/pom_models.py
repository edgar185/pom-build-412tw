"""
pom_models.py — Class architecture for the 412 TW / XPO POM FY29-33 build.

OOP pillars mapped to PPBE constructs:
  Encapsulation : FYDP funding is private; changed only via apply_pom_mark()
  Inheritance   : WeaponSystemPE / InfrastructurePE extend ProgramElement
  Polymorphism  : calculate_inflation() differs by appropriation
  Abstraction   : WingPortfolio.delta_drill() hides the spread logic

NOTIONAL DATA ONLY — for process demonstration on unaccredited systems.
"""
from __future__ import annotations
from dataclasses import dataclass, field

FYDP_YEARS = ["FY29", "FY30", "FY31", "FY32", "FY33"]

# Notional escalation indices by appropriation (polymorphism driver)
ESCALATION = {"3600": 0.021, "3400": 0.024, "3010": 0.019}


class PomError(Exception):
    """Raised when a POM action violates a business rule."""


# ──────────────────────────────────────────────────────────────────────────
@dataclass
class Capability:
    """A unit-level capability statement tied to the POM narrative."""
    rank: int                 # 1..5 within the owning unit
    title: str
    unit: str                 # e.g. "416 FLTS"
    linked_pec: str
    risk_if_unfunded: str     # short readiness-impact statement
    nds_loe: str = ""         # 2026 NDS line of effort this capability supports


@dataclass
class UFR:
    """Unfunded requirement. Links to a parent ProgramElement by PEC."""
    unit_priority: int        # 1..5 within the owning squadron
    title: str
    unit: str
    pec: str
    fiscal_year: str
    amount_m: float
    justification: str
    funded: bool = False
    wing_priority: int | None = None   # assigned at wing rollup


# ──────────────────────────────────────────────────────────────────────────
class ProgramElement:
    """Base class: a funded line in the wing portfolio."""

    def __init__(self, pec: str, title: str, approp: str, unit: str,
                 fydp: dict[str, float], fenced: bool = False):
        self.pec = pec
        self.title = title
        self.approp = approp          # '3600' | '3400' | '3010'
        self.unit = unit
        self.__fydp = dict(fydp)      # ENCAPSULATED — no direct writes
        self.fenced = fenced
        self.marks: list[dict] = []   # audit trail

    # -- safe accessors ----------------------------------------------------
    def get_funding(self, fy: str) -> float:
        return self.__fydp.get(fy, 0.0)

    def fydp_snapshot(self) -> dict[str, float]:
        return dict(self.__fydp)

    def total(self) -> float:
        return round(sum(self.__fydp.values()), 1)

    # -- validated mutation ------------------------------------------------
    def apply_pom_mark(self, fy: str, delta: float, justification: str = "") -> str:
        if self.fenced and delta < 0:
            raise PomError(f"{self.pec} is fenced; cuts rejected.")
        if fy not in self.__fydp:
            raise PomError(f"{fy} not in FYDP window {FYDP_YEARS}.")
        new_val = round(self.__fydp[fy] + delta, 1)
        if new_val < 0:
            raise PomError(f"{self.pec} {fy}: mark drives funding below zero.")
        old = self.__fydp[fy]
        self.__fydp[fy] = new_val
        self.marks.append({"fy": fy, "delta": delta, "just": justification})
        return f"{self.pec} {fy}: {old:.1f} -> {new_val:.1f} ($M)"

    # -- polymorphic exercises (POM drills) -----------------------------------
    def apply_atb_cut(self, pct: float) -> list[str]:
        """Across-the-board cut: pct off every FY. Fenced PEs are skipped."""
        if self.fenced:
            return [f"{self.pec}: fenced — exempt from ATB"]
        out = []
        for fy in FYDP_YEARS:
            delta = -round(self.get_funding(fy) * pct, 1)
            if delta:
                out.append(self.apply_pom_mark(fy, delta, f"ATB {pct:.0%} cut"))
        return out

    def apply_civpay_bill(self, pct: float) -> list[str]:
        """Civilian pay raise bill: base PEs carry no civpay; O&M overrides."""
        if self.approp != "3400":
            return []
        out = []
        for fy in FYDP_YEARS:
            delta = round(self.get_funding(fy) * pct, 1)
            if delta:
                out.append(self.apply_pom_mark(fy, delta,
                                               f"Civ pay bill +{pct:.1%}"))
        return out

    def apply_fuel_adjustment(self, pct: float, fy: str) -> list[str]:
        """Fuel price change: only flying units feel it (see WeaponSystemPE)."""
        return []

    def extend_fydp(self) -> tuple[str, float]:
        """Project the next year past the window via appropriation escalation."""
        last = FYDP_YEARS[-1]
        nxt = "FY" + str(int(last[2:]) + 1)
        return nxt, self.calculate_inflation(last)

    # -- polymorphic escalation ---------------------------------------------
    def calculate_inflation(self, fy: str) -> float:
        """Escalated value for fy+1 using the appropriation's index."""
        rate = ESCALATION.get(self.approp, 0.020)
        return round(self.get_funding(fy) * (1 + rate), 1)


class WeaponSystemPE(ProgramElement):
    """Adds airframe context (tail counts, flying-hour hooks)."""

    def __init__(self, *args, tail_count: int = 0, **kw):
        super().__init__(*args, **kw)
        self.tail_count = tail_count

    def cost_per_tail(self, fy: str) -> float:
        return round(self.get_funding(fy) / self.tail_count, 2) if self.tail_count else 0.0

    def apply_fuel_adjustment(self, pct: float, fy: str) -> list[str]:
        delta = round(self.get_funding(fy) * pct, 1)
        if not delta:
            return []
        return [self.apply_pom_mark(fy, delta,
                                    f"Fuel price adjustment {pct:+.1%} {fy}")]


class InfrastructurePE(ProgramElement):
    """Adds facility context (e.g., anechoic chamber, range assets)."""

    def __init__(self, *args, facility: str = "", **kw):
        super().__init__(*args, **kw)
        self.facility = facility


# ──────────────────────────────────────────────────────────────────────────
@dataclass
class Squadron:
    """A unit that owns capabilities and submits UFRs to the wing."""
    designation: str          # e.g. "416 FLTS"
    group: str                # e.g. "412 OG"
    mission: str
    ufrs: list[UFR] = field(default_factory=list)
    capabilities: list[Capability] = field(default_factory=list)

    def top_ufrs(self, n: int = 5) -> list[UFR]:
        return sorted(self.ufrs, key=lambda u: u.unit_priority)[:n]

    def top_capabilities(self, n: int = 5) -> list[Capability]:
        return sorted(self.capabilities, key=lambda c: c.rank)[:n]


class WingPortfolio:
    """Aggregate root: the 412 TW position for one POM cycle."""

    def __init__(self, cycle: str, controls: dict[str, float]):
        self.cycle = cycle
        self.controls = controls          # TOA guidance per FY
        self.pes: dict[str, ProgramElement] = {}
        self.squadrons: dict[str, Squadron] = {}

    # -- registration --------------------------------------------------------
    def add_pe(self, pe: ProgramElement):
        self.pes[pe.pec] = pe

    def add_squadron(self, sq: Squadron):
        self.squadrons[sq.designation] = sq

    # -- rollups --------------------------------------------------------------
    def year_total(self, fy: str) -> float:
        return round(sum(p.get_funding(fy) for p in self.pes.values()), 1)

    def balance_report(self) -> dict[str, dict]:
        out = {}
        for fy in FYDP_YEARS:
            tot, ctl = self.year_total(fy), self.controls.get(fy, 0.0)
            out[fy] = {"portfolio": tot, "control": ctl,
                       "delta": round(tot - ctl, 1)}
        return out

    def wing_ufr_rollup(self) -> list[UFR]:
        """Merge each squadron's top-5 into one wing-prioritized list.
        Round-robin by unit priority so every unit's #1 outranks any #2."""
        ranked: list[UFR] = []
        for tier in range(1, 6):
            tier_ufrs = [u for sq in self.squadrons.values()
                         for u in sq.top_ufrs() if u.unit_priority == tier]
            ranked.extend(sorted(tier_ufrs, key=lambda u: -u.amount_m))
        for i, u in enumerate(ranked, 1):
            u.wing_priority = i
        return ranked

    # -- abstraction: one call hides the spread math ---------------------------
    def delta_drill(self, fy: str, cut_m: float) -> list[dict]:
        eligible = [p for p in self.pes.values()
                    if not p.fenced and p.get_funding(fy) > 0]
        pool = sum(p.get_funding(fy) for p in eligible)
        if cut_m > pool:
            raise PomError(f"Cut {cut_m} exceeds unfenced {fy} pool {pool:.1f}.")
        results = []
        for p in eligible:
            share = round(p.get_funding(fy) / pool * cut_m, 1)
            p.apply_pom_mark(fy, -share, f"Delta drill {self.cycle} {fy}")
            results.append({"pec": p.pec, "take": share,
                            "after": p.get_funding(fy)})
        return results

    def validate_against_controls(self) -> list[str]:
        errs = []
        for fy, row in self.balance_report().items():
            if row["delta"] > 0.05:
                errs.append(f"{fy}: portfolio {row['portfolio']} exceeds "
                            f"control {row['control']} by {row['delta']} $M")
        return errs


# ──────────────────────────────────────────────────────────────────────────
@dataclass
class Disconnect:
    """Zero-sum offset: the give is only accepted with a valid bill-payer."""
    from_pec: str
    to_pec: str
    fy: str
    amount_m: float
    justification: str = ""

    def execute(self, wp: "WingPortfolio") -> str:
        if self.amount_m <= 0:
            raise PomError("Offset amount must be positive.")
        payer = wp.pes.get(self.from_pec)
        recv = wp.pes.get(self.to_pec)
        if not payer or not recv:
            raise PomError("Bill-payer and receiver must both exist.")
        if payer.pec == recv.pec:
            raise PomError("Bill-payer and receiver must differ.")
        # Take side validates first (fence + solvency); give only after.
        payer.apply_pom_mark(self.fy, -self.amount_m,
                             f"Bill-payer to {self.to_pec}: {self.justification}")
        recv.apply_pom_mark(self.fy, self.amount_m,
                            f"Funded by {self.from_pec}: {self.justification}")
        return (f"Offset executed {self.fy}: {self.from_pec} -> {self.to_pec} "
                f"{self.amount_m:.1f} $M (zero-sum)")


def snapshot(wp: WingPortfolio, name: str) -> dict:
    """Freeze the portfolio position (e.g. before a corporate board)."""
    return {"name": name,
            "pes": {pec: pe.fydp_snapshot() for pec, pe in wp.pes.items()}}


def diff_snapshots(a: dict, b: dict) -> list[dict]:
    """PE x FY deltas between two positions; only non-zero rows returned."""
    rows = []
    for pec in sorted(set(a["pes"]) | set(b["pes"])):
        fa, fb = a["pes"].get(pec, {}), b["pes"].get(pec, {})
        for fy in FYDP_YEARS:
            d = round(fb.get(fy, 0.0) - fa.get(fy, 0.0), 1)
            if d:
                rows.append({"pec": pec, "fy": fy,
                             "a": fa.get(fy, 0.0), "b": fb.get(fy, 0.0),
                             "delta": d})
    return rows
