"""Revision B artefacts are current and internally consistent. Run: python3 models/test_revision_b.py"""
import csv
from pathlib import Path
import gen_revision_b as g

ROOT = Path(__file__).resolve().parents[1]


def test_generated_files_current():
    assert (ROOT / "specs/11_revision_b_audit_response.md").read_text() == g.volume_11()
    assert (ROOT / "specs/pinmap_atc1_revB.csv").read_text() == g.csv_text(g.pin_rows())
    assert (ROOT / "specs/atb1_netlist_revB.csv").read_text() == g.csv_text(g.netlist_rows())


def test_pin_map_counts():
    rows = list(csv.DictReader(open(ROOT / "specs/pinmap_atc1_revB.csv")))
    assert len(rows) == 88 and [int(r["lead"]) for r in rows] == list(range(1, 89))
    bonded = [r for r in rows if r["kind"] != "nc"]
    assert len(bonded) == 74
    assert sum(r["kind"] == "supply" for r in rows) == 18
    assert sum(r["kind"] in ("io", "spare") for r in rows) == 56
    assert sorted(int(r["die_pad"]) for r in bonded) == list(range(1, 75))
    nets = [r["net"] for r in bonded if r["kind"] != "supply"]
    assert len(nets) == len(set(nets))                       # every signal appears once
    for need in ("XM_DQ15", "TCK", "CLK_IN", "TRIG_OUT", "SPI_MISO", "SCAN_OUT"):
        assert need in nets


def test_netlist_covers_dut_signals():
    rows = list(csv.DictReader(open(ROOT / "specs/atb1_netlist_revB.csv")))
    pins = {r["pin"] for r in rows if r["pin"]}
    for r in csv.DictReader(open(ROOT / "specs/pinmap_atc1_revB.csv")):
        if r["kind"] in ("io", "supply"):
            assert f"U1.{r['lead']}" in pins, r
    assert any("288-4205-01" in r["part"] for r in rows)


if __name__ == "__main__":
    for k, v in list(globals().items()):
        if k.startswith("test_"):
            v()
    print("revision B artefacts checked")
