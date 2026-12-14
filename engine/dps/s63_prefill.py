"""S6-3 probe 4: the chain started full (junctions at the outfall level, 101 m), so no water
moves on the first step. Stored volume after one 5 s step and after 4 h, both engines.
  python3 s63_prefill.py   (SWMM524, SWMM6 set)"""
import sys, os
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); sys.path.insert(0, os.path.join(H, "..", "common"))
import dps_model, run2, tempfile
f = os.path.join(tempfile.mkdtemp(), "p.inp")
print("engine method end: initial stored m3, final stored m3, routing continuity %")
for e in (run2.E5, run2.E6):
    for m in ("EXTRAN", "SLOT", "DYNAMIC_SLOT"):
        if e == run2.E5 and m == "DYNAMIC_SLOT": continue
        for end in ("00:00:10", "04:00:00"):
            dps_model.make(f, m, "EXPLICIT", "NO", 0.9, 5, 101.0)
            s = open(f).read().replace("J1  100.0  6  0  10  0", "J1  100.0  6  1.0  10  0").replace("J2  99.5  6  0  10  0", "J2  99.5  6  1.5  10  0") \
                .replace("J3  99.0  6  0  10  0", "J3  99.0  6  2.0  10  0").replace("END_TIME 04:00:00", f"END_TIME {end}")
            open(f, "w").write(s); t = run2.run(e, f)
            g = lambda l: (run2.row(t, "Flow Routing Continuity", l) or (0, 0))[-1] * 1000
            print(f"{'5.2.4' if e == run2.E5 else 'SWMM6'} {m:12s} {end}: {g('Initial Stored Volume'):6.1f} {g('Final Stored Volume'):6.1f} {run2.cont(t)}")
