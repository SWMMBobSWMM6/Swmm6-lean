"""Surcharge method x node continuity x Anderson on the chain decks (SWMM6; EXTRAN/SLOT also on 5.2.4).
Prints routing continuity %, J1 max depth (m) and C3 max flow (m3/s).
  python3 matrix.py   (SWMM524, SWMM6 set)"""
import sys, os, tempfile
sys.path.insert(0, os.path.dirname(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "common"))
import dps_model, run2
d = tempfile.mkdtemp(); f = os.path.join(d, "d.inp")
def stats(t):
    j1 = run2.table_rows(t, "Node Depth Summary", "J1"); c3 = run2.table_rows(t, "Link Flow Summary", "C3")
    it = run2.row(t, "Routing Time Step Summary", "Average Iterations per Step :")
    nc = run2.row(t, "Routing Time Step Summary", "% of Steps Not Converging   :")
    extra = f" it {it[0]:5.2f} nc {nc[0]:6.2f}%" if it and nc else ""
    return (f"{run2.cont(t):8.3f} {float(j1[3]):7.3f} {float(c3[2]):7.4f}" + extra) if j1 and c3 else "n/a " + str(run2.errors(t))
for peak, stage, step in ((0.9, None, 5), (1.5, None, 5), (0.9, 101.0, 5), (0.9, None, 20)):
    print(f"== peak {peak} m3/s, outfall {'free' if stage is None else 'fixed ' + str(stage) + ' m'}, {step} s step: cont% / J1 max depth m / C3 max flow m3/s / avg iterations / % steps not converging")
    for m in ("EXTRAN", "SLOT", "DYNAMIC_SLOT"):
        for c in ("EXPLICIT", "SEMI_IMPLICIT"):
            for aa in ("NO", "YES"):
                dps_model.make(f, m, c, aa, peak, step, stage)
                s6 = stats(run2.run(run2.E6, f))
                s5 = ""
                if c == "EXPLICIT" and aa == "NO" and m != "DYNAMIC_SLOT":
                    dps_model.make(f, m, "EXPLICIT", "NO", peak, step, stage); s5 = "   | 5.2.4: " + stats(run2.run(run2.E5, f))
                print(f"  {m:12s} {c:13s} AA {aa:3s}: {s6}{s5}")
