"""S6-3 probe 3: the loss is made while the empty pipes fill from the fixed-stage outfall.
Runs of 10 s to 5 min, and the full run with the junctions started at the outfall level.
(SWMM6 set)"""
import sys, os, tempfile
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); sys.path.insert(0, os.path.join(H, "..", "common"))
import dps_model, run2
d = tempfile.mkdtemp(); f = os.path.join(d, "s.inp")
def imb(t):
    g = lambda lab: (run2.row(t, "Flow Routing Continuity", lab) or (0, 0))[-1]
    i = sum(g(l) for l in ("External Inflow", "Initial Stored Volume"))
    o = sum(g(l) for l in ("External Outflow", "Flooding Loss", "Final Stored Volume"))
    return 1000 * (i - o)
cases = (("EXTRAN", "EXPLICIT"), ("SLOT", "EXPLICIT"), ("SLOT", "SEMI_IMPLICIT"), ("DYNAMIC_SLOT", "EXPLICIT"), ("DYNAMIC_SLOT", "SEMI_IMPLICIT"))
print("imbalance m3 (in - out - stored), 1 s steps")
for end in ("00:00:10", "00:00:30", "00:01:00", "00:02:00", "00:05:00"):
    row = []
    for m, c in cases:
        dps_model.make(f, m, c, "NO", 0.9, 1, 101.0)
        s = open(f).read().replace("END_TIME 04:00:00", f"END_TIME {end}"); open(f, "w").write(s)
        row.append(f"{m[:4]}/{c[:4]} {imb(run2.run(run2.E6, f)):5.0f}")
    print(end, " | ".join(row))
print("full 4 h, 5 s steps, junctions started at the outfall level (101 m): continuity %")
row = []
for m, c in cases:
    dps_model.make(f, m, c, "NO", 0.9, 5, 101.0)
    s = open(f).read().replace("J1  100.0  6  0  10  0", "J1  100.0  6  1.0  10  0").replace("J2  99.5  6  0  10  0", "J2  99.5  6  1.5  10  0").replace("J3  99.0  6  0  10  0", "J3  99.0  6  2.0  10  0")
    open(f, "w").write(s); t = run2.run(run2.E6, f)
    row.append(f"{m[:4]}/{c[:4]} {run2.cont(t):7.3f}% ({imb(t):.0f} m3)")
print(" | ".join(row))
