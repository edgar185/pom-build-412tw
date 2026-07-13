"""
test_pom.py — Business-rule coverage for the 412 TW POM build.
Run: pytest test_pom.py -v
"""
import pytest
from pom_models import (ProgramElement, WeaponSystemPE, Disconnect, PomError,
                        WingPortfolio, Squadron, UFR, snapshot, diff_snapshots,
                        FYDP_YEARS)
from generate_artifacts import build_portfolio, CONTROLS


def make_pe(**kw):
    base = dict(pec="0000000F", title="Test PE", approp="3600", unit="TEST",
                fydp={fy: 10.0 for fy in FYDP_YEARS})
    base.update(kw)
    return ProgramElement(**base)


# ── Fence semantics ─────────────────────────────────────────────────────────
def test_fence_blocks_cut():
    pe = make_pe(fenced=True)
    with pytest.raises(PomError):
        pe.apply_pom_mark("FY29", -1.0)


def test_fence_allows_increase():
    pe = make_pe(fenced=True)
    pe.apply_pom_mark("FY29", 2.5)
    assert pe.get_funding("FY29") == 12.5


# ── Funding floor ───────────────────────────────────────────────────────────
def test_negative_funding_rejected():
    pe = make_pe()
    with pytest.raises(PomError):
        pe.apply_pom_mark("FY29", -10.1)
    assert pe.get_funding("FY29") == 10.0  # unchanged after rejection


def test_unknown_fy_rejected():
    pe = make_pe()
    with pytest.raises(PomError):
        pe.apply_pom_mark("FY99", -1.0)


# ── Wing UFR rollup ordering ────────────────────────────────────────────────
def test_rollup_tiered_ordering():
    wp = build_portfolio()
    rollup = wp.wing_ufr_rollup()
    assert len(rollup) == 30
    # Every unit's #1 outranks any #2 (tier boundaries at 6/12/18/24)
    tiers = [u.unit_priority for u in rollup]
    assert tiers == sorted(tiers)
    # Within a tier: descending dollar value
    for t in range(1, 6):
        amts = [u.amount_m for u in rollup if u.unit_priority == t]
        assert amts == sorted(amts, reverse=True)
    # Wing priorities are 1..30 with no gaps
    assert [u.wing_priority for u in rollup] == list(range(1, 31))


# ── Disconnect / zero-sum offset ────────────────────────────────────────────
def test_disconnect_is_zero_sum():
    wp = build_portfolio()
    before = wp.year_total("FY29")
    Disconnect("0605807F", "0401119F", "FY29", 5.0, "test offset").execute(wp)
    assert wp.year_total("FY29") == before
    assert wp.pes["0401119F"].get_funding("FY29") == 36.8


def test_disconnect_rejects_fenced_billpayer():
    wp = build_portfolio()
    with pytest.raises(PomError):
        Disconnect("0207142F", "0401119F", "FY29", 5.0).execute(wp)
    # receiver untouched because the take failed first
    assert wp.pes["0401119F"].get_funding("FY29") == 31.8


def test_disconnect_can_give_to_fenced():
    wp = build_portfolio()
    Disconnect("0605807F", "0207142F", "FY29", 3.0).execute(wp)
    assert wp.pes["0207142F"].get_funding("FY29") == 91.4


def test_disconnect_rejects_insolvent_billpayer():
    wp = build_portfolio()
    with pytest.raises(PomError):
        Disconnect("0401119F", "0605807F", "FY29", 999.0).execute(wp)


# ── Polymorphic exercises ───────────────────────────────────────────────────
def test_atb_skips_fenced():
    wp = build_portfolio()
    f35 = wp.pes["0207142F"].get_funding("FY29")
    for pe in wp.pes.values():
        pe.apply_atb_cut(0.05)
    assert wp.pes["0207142F"].get_funding("FY29") == f35


def test_civpay_bill_hits_only_om():
    pe36, pe34 = make_pe(approp="3600"), make_pe(approp="3400")
    assert pe36.apply_civpay_bill(0.02) == []
    assert pe34.apply_civpay_bill(0.02) != []
    assert pe34.get_funding("FY29") == 10.2


def test_fuel_adjustment_polymorphism():
    base = make_pe()
    wpn = WeaponSystemPE("0000001F", "Wpn", "3400", "TEST",
                         {fy: 10.0 for fy in FYDP_YEARS}, tail_count=4)
    assert base.apply_fuel_adjustment(0.03, "FY29") == []      # base: no-op
    assert wpn.apply_fuel_adjustment(0.03, "FY29") != []       # flying unit
    assert wpn.get_funding("FY29") == 10.3


# ── Scenario snapshot / diff ────────────────────────────────────────────────
def test_snapshot_diff_only_changes():
    wp = build_portfolio()
    a = snapshot(wp, "PB Position")
    wp.pes["0605807F"].apply_pom_mark("FY29", -5.0, "board mark")
    b = snapshot(wp, "Wing Recommended")
    rows = diff_snapshots(a, b)
    assert rows == [{"pec": "0605807F", "fy": "FY29",
                     "a": 86.9, "b": 81.9, "delta": -5.0}]


# ── Escalation extension ────────────────────────────────────────────────────
def test_extend_fydp_uses_approp_index():
    pe36, pe34 = make_pe(approp="3600"), make_pe(approp="3400")
    assert pe36.extend_fydp() == ("FY34", 10.2)   # 2.1%
    assert pe34.extend_fydp() == ("FY34", 10.2)   # 2.4% rounds to 10.2
    pe_big = make_pe(approp="3400",
                     fydp={fy: 100.0 for fy in FYDP_YEARS})
    assert pe_big.extend_fydp() == ("FY34", 102.4)
