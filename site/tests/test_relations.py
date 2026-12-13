"""Accounting checks for the competitor and input-output tables (run with GAAP_RELATIONS_DATA set).

    GAAP_RELATIONS_DATA=path/to/relations python -m pytest site/tests/test_relations.py
"""
import os, sys, math
from pathlib import Path
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'portal'))
pytestmark = pytest.mark.skipif(not os.environ.get('GAAP_RELATIONS_DATA'), reason='relation tables not available')
import relations as R  # noqa: E402


def test_concordance_maps_known_codes():
    assert R.sector_for_sic('7372') == 'J62_63'
    assert R.sector_for_sic('3711') == 'C29'
    assert R.sector_for_sic('2834') == 'C21'
    assert R.sector_for_sic('6798') == 'L'
    assert R.sector_for_sic('9999') is None


def test_every_economy_has_a_productive_table():
    for iso in R.economies():
        sec, A, L, Z = R._economy(iso)
        for j in range(50):
            if sec[j]['output'] > 0:
                assert sum(A[i][j] for i in range(50)) < 1
                assert math.isclose(sum(L[i][j] for i in range(50)), sec[j]['output_multiplier'], rel_tol=1e-9)


@pytest.mark.parametrize('iso,sector', [('USA', 'J62_63'), ('DEU', 'C29'), ('JPN', 'C26'), ('BRA', 'A01')])
def test_customer_shares_account_for_output(iso, sector):
    link = R.links(iso, sector, 50)
    total = sum(c['share_of_output'] for c in link['customers']) + sum(link['final_demand'].values())
    assert abs(total - 1) < 0.02


def test_propagation_is_linear_and_lands_mostly_on_the_shocked_industry():
    a = R.propagate('USA', {'C29': -0.10})
    b = R.propagate('USA', {'C29': -0.20})
    pa = {s['code']: s['pct'] for s in a['sectors']}
    pb = {s['code']: s['pct'] for s in b['sectors']}
    assert math.isclose(pb['C29'], 2 * pa['C29'], rel_tol=1e-9)
    assert pa['C29'] == min(v for v in pa.values() if v is not None)


def test_competitor_group_shares_and_hhi():
    c = R.competitors('012141', 'USD', 40)
    assert c['firm']['sic'] == '7372'
    shares = [c['firm']['share']] + [r['share'] for r in c['rivals']]
    assert all(0 <= s <= 1 for s in shares)
    assert c['group']['hhi'] >= 10000 * c['firm']['share'] ** 2
    assert c['group']['concentration'] == R.concentration(c['group']['hhi'])


def test_upstream_requirement_matches_leontief():
    up = R.upstream('USA', 'J62_63', 1000.0, 50)
    sec, A, L, Z = R._economy('USA')
    j = R._sector_index()['J62_63'][0]
    assert math.isclose(up['total_induced'], 1000.0 * (sum(L[i][j] for i in range(50)) - 1), rel_tol=1e-9)
