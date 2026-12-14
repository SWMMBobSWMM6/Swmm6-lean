"""Slot area SWMM6 drops when a DYNAMIC_SLOT conduit depressurises, and what it is worth.
Needs the instrumented engine (DPSDROP lines on stderr; see README). ft units inside the engine.
  python3 drop_check.py <instrumented openswmm> <libdir>"""
import sys, os, subprocess, tempfile
sys.path.insert(0, os.path.dirname(__file__)); sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "common"))
import dps_model, run2
eng, lib = sys.argv[1], sys.argv[2]
d = tempfile.mkdtemp()
for peak, step, stage in ((0.9, 5, None), (1.5, 5, None), (1.5, 1, None), (0.9, 5, 101.0), (1.5, 10, 101.0)):
    f = os.path.join(d, "d.inp"); dps_model.make(f, "DYNAMIC_SLOT", "EXPLICIT", "NO", peak, step, stage)
    env = dict(os.environ, DPS_LOG="1", LD_LIBRARY_PATH=lib)
    p = subprocess.run([eng, f, f + ".rpt", f + ".out"], env=env, capture_output=True, text=True)
    drops = [l.split() for l in p.stderr.splitlines() if l.startswith("DPSDROP")]
    vol = 0.0; worst = 0.0
    for r in drops:
        As, y1, y2, ym, yf, L = map(float, r[3:9])
        ends = (y1 > yf) + (y2 > yf)          # ends that carried af + As into the volume
        vol += As * L * ends / 2 * 0.0283168  # ft3 -> m3
        worst = max(worst, As / (3.14159265 / 4 * yf * yf))
    t = open(f + ".rpt").read()
    inflow = run2.row(t, "Flow Routing Continuity", "External Inflow")[0] * 1e4  # ha-m -> m3
    print(f"peak {peak} step {step} outfall {stage}: drops {len(drops)}, largest As/Afull {worst:.4f}, "
          f"volume dropped {vol:.3f} m3 of {inflow:.0f} m3 in ({100*vol/inflow:.5f}%), routing continuity {run2.cont(t)}%")
