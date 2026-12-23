"""Checks on how catalogue times are read, and that the split did not move."""
import csv, json
from collections import Counter
from clean import travel, reason, clock_gap
from geo import ROOT
E = dict(eventValidity=4, latitude=1., longitude=1., year=2000, month=1, day=1, hour=0, minute=0)
def row(**k): return dict(dict(typeMeasurementId=2, doubtful="n", latitude=1., longitude=1.), **k)
def test_blank_hours_are_zero():
    r = row(travMins=48); assert abs(travel(r) - .8) < 1e-9 and reason(r, E) is None
def test_zero_time_is_dropped(): assert reason(row(travHours=0, travMins=0), E) == "travel time zero or negative"
def test_clock_conflict():
    assert clock_gap(row(travHours=2, travMins=0, arrDay=1, arrHour=2, arrMin=0), E) == 0
    assert "disagree" in reason(row(travHours=2, travMins=0, arrDay=1, arrHour=3, arrMin=0), E)
def test_split():
    ev = list(csv.DictReader(open(ROOT / "data/events.csv"))); assert Counter(e["group"] for e in ev) == dict(practice=59, seen=66, fresh=38)
    trial = set(json.loads((ROOT / "data/trial_ids.json").read_text())["ran"]); assert not [e for e in ev if e["group"] == "fresh" and int(e["event_id"]) in trial]
def test_every_timed_row_is_kept_or_dropped_once():
    a = [r["row_id"] for r in csv.DictReader(open(ROOT / "data/arrivals.csv"))]; d = [r["row_id"] for r in csv.DictReader(open(ROOT / "data/dropped.csv"))]
    raw = [str(r["id"]) for r in json.loads((ROOT / "raw/runups.json").read_text()) if r.get("travHours") is not None or r.get("travMins") is not None]
    assert sorted(a + d) == sorted(raw)
