"""Surcharge decks for SWMM6's surcharge methods and node options (SI: CMS, m).
A chain J1 -> C1 -> J2 -> C2 -> J3 -> C3 -> OUT of 0.6 m pipes, 100 m each, slope 0.5%.
Inflow at J1 ramps 0.05 -> PEAK -> 0.05 m3/s over 3 h, so the pipes surcharge and drain.
Junctions are 6 m deep with SURCHARGE_DEPTH 10 m, so nothing floods.
  python3 dps_model.py out.inp METHOD CONTINUITY ANDERSON PEAK STEP [OUTFALL_STAGE]"""
import sys
def make(path, method="EXTRAN", cont="EXPLICIT", aa="NO", peak=0.9, step=5, stage=None):
    opts = ["FLOW_UNITS CMS", "FLOW_ROUTING DYNWAVE", "START_DATE 01/01/2026", "START_TIME 00:00:00",
            "REPORT_START_DATE 01/01/2026", "REPORT_START_TIME 00:00:00", "END_DATE 01/01/2026",
            "END_TIME 04:00:00", "REPORT_STEP 00:01:00", f"ROUTING_STEP {step}", "VARIABLE_STEP 0",
            "MAX_TRIALS 8", "HEAD_TOLERANCE 0.0015", f"SURCHARGE_METHOD {method}"]
    if cont != "EXPLICIT": opts.append(f"NODE_CONTINUITY {cont}")
    if aa != "NO": opts.append(f"ANDERSON_ACCEL {aa}")
    out = f"OUT  98.5  FIXED  {stage}  NO" if stage is not None else "OUT  98.5  FREE  NO"
    L = ["[TITLE]", f"surcharge deck {method} {cont} AA={aa} peak={peak} step={step}", "", "[OPTIONS]", *opts, "",
         "[JUNCTIONS]", "J1  100.0  6  0  10  0", "J2  99.5  6  0  10  0", "J3  99.0  6  0  10  0", "",
         "[OUTFALLS]", out, "",
         "[CONDUITS]", "C1  J1  J2  100  0.013  0  0  0  0", "C2  J2  J3  100  0.013  0  0  0  0",
         "C3  J3  OUT  100  0.013  0  0  0  0", "",
         "[XSECTIONS]", "C1  CIRCULAR  0.6  0  0  0  1", "C2  CIRCULAR  0.6  0  0  0  1", "C3  CIRCULAR  0.6  0  0  0  1", "",
         "[INFLOWS]", "J1  FLOW  TSIN  FLOW  1.0  1.0", "",
         "[TIMESERIES]", "TSIN  0:00  0.05", "TSIN  0:30  0.05", f"TSIN  1:00  {peak}", f"TSIN  1:30  {peak}",
         "TSIN  2:00  0.05", "TSIN  4:00  0.05", "",
         "[REPORT]", "INPUT NO", "NODES ALL", "LINKS ALL", ""]
    open(path, "w").write("\n".join(L))
if __name__ == "__main__":
    a = sys.argv
    make(a[1], a[2], a[3], a[4], float(a[5]), float(a[6]), float(a[7]) if len(a) > 7 else None)
