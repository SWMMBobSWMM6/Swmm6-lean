"""Virtual junctions on the surcharge chain deck (engine/dps/dps_model.py): J2 and J3 are
pass-through junctions between identical pipes with zero offsets and no inflow, so both qualify.
Runs SWMM6 with them as ordinary junctions, as BASIC and as FULL virtual junctions.
  python3 swmm6/engine/vj/vj_run.py   (SWMM6 set)"""
import sys, os, tempfile
H = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(H, "..", "dps")); sys.path.insert(0, os.path.join(H, "..", "common"))
import dps_model, run2
def vj(path, mode):
    s = open(path).read()
    s = s.replace("J2  99.5  6  0  10  0\n", "").replace("J3  99.0  6  0  10  0\n", "")
    s = s.replace("[OUTFALLS]", "[VIRTUAL_JUNCTIONS]\nJ2  99.5\nJ3  99.0\n\n[OUTFALLS]")
    s = s.replace("[JUNCTIONS]", "[JUNCTIONS]", 1).replace("SURCHARGE_METHOD", f"VIRTUAL_JUNCTION_MOMENTUM {mode}\nSURCHARGE_METHOD")
    open(path, "w").write(s)
d = tempfile.mkdtemp(); f = os.path.join(d, "v.inp")
def stats(t):
    j1 = run2.table_rows(t, "Node Depth Summary", "J1"); c3 = run2.table_rows(t, "Link Flow Summary", "C3"); c1 = run2.table_rows(t, "Link Flow Summary", "C1")
    it = run2.row(t, "Routing Time Step Summary", "Average Iterations per Step :")
    if not (j1 and c3): return "n/a " + str(run2.errors(t)) + str([l for l in t.splitlines() if "WARNING" in l][:2])
    return f"cont {run2.cont(t):7.3f}%  J1 max {float(j1[3]):6.3f} m  C1 max {float(c1[2]):.4f}  C3 max {float(c3[2]):.4f} m3/s  it {it[0] if it else '?'}"
for peak, stage, step in ((0.3, None, 5), (0.9, None, 5), (0.9, 101.0, 5), (0.9, None, 20)):
    print(f"== peak {peak}, outfall {'free' if stage is None else stage}, {step} s")
    for m in ("EXTRAN", "DYNAMIC_SLOT"):
        for c in ("EXPLICIT", "SEMI_IMPLICIT"):
            for v in ("none", "BASIC", "FULL"):
                dps_model.make(f, m, c, "NO", peak, step, stage)
                if v != "none": vj(f, v)
                print(f"  {m:12s} {c:13s} VJ {v:5s}: {stats(run2.run(run2.E6, f))}")
