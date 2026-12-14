"""Summarise sweep.csv: per variant, how many decks ran, routing continuity distribution,
and paired changes against the deck's own SWMM6 run (x) and 5.2.4 (e5).
  python3 analyse.py sweep.csv"""
import sys, csv, collections, statistics
rows = [r for r in csv.DictReader(open(sys.argv[1]))]
by = collections.defaultdict(dict)
for r in rows: by[r["deck"]][r["variant"]] = r
V = ["e5", "x", "si", "dps", "dpsf"]
def f(r, k):
    try: return float(r[k])
    except (ValueError, KeyError, TypeError): return None
full = [d for d, v in by.items() if all(x in v for x in V)]
print(f"decks with all five runs: {len(full)} of {len(by)}")
ok = [d for d in full if all(by[d][x]["status"] == "ok" and f(by[d][x], "routing_cont") is not None for x in V)]
print(f"decks where all five ran to a result: {len(ok)}")
for x in V:
    st = collections.Counter(by[d][x]["status"] for d in full)
    print(f"  {x:5s} status {dict(st)}")
def bands(vals):
    a = [abs(v) for v in vals]
    return f"median |cont| {statistics.median(a):.3f}%, >1%: {sum(v > 1 for v in a)}, >5%: {sum(v > 5 for v in a)}, >10%: {sum(v > 10 for v in a)}"
for x in V:
    print(f"{x:5s}: {bands([f(by[d][x], 'routing_cont') for d in ok])}")
def paired(a, b, tol=0.05):
    w = [(d, f(by[d][a], "routing_cont"), f(by[d][b], "routing_cont")) for d in ok]
    better = sum(1 for _, p, q in w if abs(q) < abs(p) - tol); worse = sum(1 for _, p, q in w if abs(q) > abs(p) + tol)
    same = len(w) - better - worse
    return better, worse, same, sorted(w, key=lambda t: abs(t[2]) - abs(t[1]))
for a, b in (("e5", "x"), ("x", "si"), ("x", "dps"), ("dps", "dpsf")):
    bt, wr, sm, w = paired(a, b)
    print(f"\n{b} against {a}: |cont| better by >0.05 pts {bt}, worse {wr}, within 0.05 {sm}")
    print("  largest worsening:", "; ".join(f"{d} {p:.3f}->{q:.3f}" for d, p, q in w[-5:][::-1]))
    print("  largest improvement:", "; ".join(f"{d} {p:.3f}->{q:.3f}" for d, p, q in w[:5]))
it = [(f(by[d]["x"], "avg_iter"), f(by[d]["si"], "avg_iter")) for d in ok if f(by[d]["x"], "avg_iter") and f(by[d]["si"], "avg_iter")]
if it: print(f"\navg iterations per step, median: x {statistics.median(a for a, _ in it):.2f}, si {statistics.median(b for _, b in it):.2f}")
same_f = sum(1 for d in ok if by[d]["dps"]["routing_cont"] == by[d]["dpsf"]["routing_cont"] and by[d]["dps"]["final_stored"] == by[d]["dpsf"]["final_stored"])
print(f"dpsf report identical to dps (continuity and final storage): {same_f} of {len(ok)}")
