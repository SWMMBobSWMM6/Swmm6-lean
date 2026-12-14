"""Finding 6 on both engines: shared wet-well pumps. Decks from engine/pumps/pump_model.py.
   python3 swmm6/engine/pumps/run.py   (run from the repo root; SWMM524, SWMM6 set)"""
import sys, os, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "common"))
sys.path.insert(0, "engine/pumps")
import run2, pump_model
d = tempfile.mkdtemp()
print("wet well | pumps | first | weir | curves || 5.2.4: pumped 10^6 L, routing cont % || SWMM6: pumped, cont %")
for ww in ("JUNCTION", "STORAGE"):
    for cfg in ("P1 1 0 FLAT", "P1 2 0 FLAT", "P2 2 0 FLAT", "P1 2 1 FLAT", "P1 2 0 HEAD", "P1 3 0 FLAT", "P2 3 1 FLAT", "P1 3 1 SMALL"):
        a = cfg.split(); f = os.path.join(d, "pm.inp")
        pump_model.make(f, ww, a[0], int(a[1]), int(a[2]), a[3])
        res = []
        for e in (run2.E5, run2.E6):
            t = run2.run(e, f)
            vol = sum(float(r[6]) for p in ("P1", "P2", "P3") if (r := run2.table_rows(t, "Pumping Summary", p)))
            res.append(f"{vol:7.3f} {run2.cont(t):9.3f}")
        print(f"{ww:8s} | {a[1]} | {a[0]} | {a[2]} | {a[3]:5s} || {res[0]} || {res[1]}")
