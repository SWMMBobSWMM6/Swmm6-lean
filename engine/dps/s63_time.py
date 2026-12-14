"""S6-3 probe 2: absolute routing imbalance (m3) of the permanently surcharged chain, for runs
ending at different times, so the loss can be placed in time. 5 s steps. (SWMM6 set)"""
import sys, os, tempfile
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); sys.path.insert(0, os.path.join(H, "..", "common"))
import dps_model, run2
d = tempfile.mkdtemp(); f = os.path.join(d, "s.inp")
def imb(t):
    g = lambda lab: (run2.row(t, "Flow Routing Continuity", lab) or (0, 0))[-1]
    i = sum(g(l) for l in ("External Inflow", "Initial Stored Volume"))
    o = sum(g(l) for l in ("External Outflow", "Flooding Loss", "Final Stored Volume"))
    return 1000 * (i - o), 1000 * g("External Inflow"), 1000 * g("Initial Stored Volume")
print("end time | method continuity: imbalance m3 (inflow m3)")
for end in ("00:05:00", "00:30:00", "01:00:00", "02:00:00", "04:00:00"):
    row = []
    for m, c in (("EXTRAN", "EXPLICIT"), ("SLOT", "EXPLICIT"), ("SLOT", "SEMI_IMPLICIT"), ("DYNAMIC_SLOT", "EXPLICIT"), ("DYNAMIC_SLOT", "SEMI_IMPLICIT")):
        dps_model.make(f, m, c, "NO", 0.9, 5, 101.0)
        s = open(f).read().replace("END_TIME 04:00:00", f"END_TIME {end}"); open(f, "w").write(s)
        a, b, i0 = imb(run2.run(run2.E6, f)); row.append(f"{m[:4]}/{c[:4]} {a:6.0f} ({b:.0f})")
    print(end, " | ".join(row))
