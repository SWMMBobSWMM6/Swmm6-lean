"""S6-3 probe: the permanently surcharged chain (outfall held at 101 m), routing continuity
by surcharge method, node continuity, routing step and head tolerance / trials (SWMM6).
  python3 s63_probe.py   (SWMM6 set)"""
import sys, os, tempfile
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); sys.path.insert(0, os.path.join(H, "..", "common"))
import dps_model, run2
d = tempfile.mkdtemp(); f = os.path.join(d, "s.inp")
def run(m, c, step, tol, trials):
    dps_model.make(f, m, c, "NO", 0.9, step, 101.0)
    s = open(f).read().replace("MAX_TRIALS 8", f"MAX_TRIALS {trials}").replace("HEAD_TOLERANCE 0.0015", f"HEAD_TOLERANCE {tol}")
    open(f, "w").write(s); t = run2.run(run2.E6, f)
    nc = run2.row(t, "Routing Time Step Summary", "% of Steps Not Converging   :")
    return f"{run2.cont(t):7.3f}% (nc {nc[0] if nc else '?'}%)"
print("routing continuity % (steps not converging %)")
for m in ("EXTRAN", "SLOT", "DYNAMIC_SLOT"):
    for c in ("EXPLICIT", "SEMI_IMPLICIT"):
        row = []
        for step in (1, 5, 10):
            for tol, tr in ((0.0015, 8), (0.00001, 40)):
                row.append(f"dt {step:>2} tol {tol} x{tr}: {run(m, c, step, tol, tr)}")
        print(f"{m:12s} {c:13s}\n    " + "\n    ".join(row))
