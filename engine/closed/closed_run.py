"""A conduit closed by a control rule, under each surcharge method, on both engines.
The surcharge chain deck (engine/dps/dps_model.py) with C2 closed from SIMULATION TIME 1.25 h
(during the peak) and reopened from 2.5 h, or closed for good.
  python3 closed_run.py   (SWMM524, SWMM6 set)"""
import sys, os, re, tempfile, subprocess
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, "..", "dps")); sys.path.insert(0, os.path.join(H, "..", "common"))
import dps_model, run2
def cont(t):
    m = re.search(r"Flow Routing Continuity.*?Continuity Error \(%\) \.+\s*(-?[\d.]+)", t, re.S)
    return float(m.group(1)) if m else None
f = os.path.join(tempfile.mkdtemp(), "c.inp")
for rule, lab in (("RULE R1\nIF SIMULATION TIME > 1.25\nTHEN CONDUIT C2 STATUS = CLOSED\nELSE CONDUIT C2 STATUS = OPEN\n", "closed for good from 1.25 h"),
                  ("RULE R1\nIF SIMULATION TIME > 1.25\nAND SIMULATION TIME < 2.5\nTHEN CONDUIT C2 STATUS = CLOSED\nELSE CONDUIT C2 STATUS = OPEN\n", "closed 1.25-2.5 h")):
    print("==", lab)
    for peak in (0.3, 0.9):
        for m in ("EXTRAN", "SLOT", "DYNAMIC_SLOT"):
            row = []
            for e in (run2.E5, run2.E6):
                if e == run2.E5 and m == "DYNAMIC_SLOT": row.append("—"); continue
                dps_model.make(f, m, "EXPLICIT", "NO", peak, 5, None)
                s = open(f).read().replace("[REPORT]", "[CONTROLS]\n" + rule + "\n[REPORT]"); open(f, "w").write(s)
                t = run2.run(e, f)
                g = lambda l: (run2.row(t, "Flow Routing Continuity", l) or (0, 0))[-1]
                row.append(f"{cont(t)}% (in {g('External Inflow')}, out {g('External Outflow')}, flood {g('Flooding Loss')} 10^6 L)")
            print(f"  peak {peak} {m:12s} 5.2.4: {row[0]:52s} SWMM6: {row[1]}")
