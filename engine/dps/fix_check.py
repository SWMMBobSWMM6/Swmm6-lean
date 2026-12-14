"""S6-3 fix: stock SWMM6 against SWMM6 with dps_start_seed.patch (the dynamic slot takes the head a
conduit starts with as its datum). Usage:
  python3 fix_check.py <stock openswmm> <stock libdir> <patched openswmm> <patched libdir>
Prints routing continuity and stored volumes; EXTRAN and SLOT runs must be byte-identical."""
import sys, os, subprocess, tempfile, hashlib
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); sys.path.insert(0, os.path.join(H, "..", "common"))
import dps_model, run2
E = [(sys.argv[1], sys.argv[2]), (sys.argv[3], sys.argv[4])]
d = tempfile.mkdtemp()
def go(k, f):
    e, lib = E[k]; r, o = f + f".{k}.rpt", f + f".{k}.out"
    subprocess.run([e, f, r, o], env=dict(os.environ, LD_LIBRARY_PATH=lib), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    t = open(r, errors="replace").read()
    g = lambda l: (run2.row(t, "Flow Routing Continuity", l) or (0, 0))[-1] * 1000
    j1 = run2.table_rows(t, "Node Depth Summary", "J1"); c3 = run2.table_rows(t, "Link Flow Summary", "C3")
    return (f"{run2.cont(t):7.3f}% stored {g('Initial Stored Volume'):5.0f}->{g('Final Stored Volume'):5.0f} m3 "
            f"J1 {j1[3] if j1 else '?'} C3 {c3[2] if c3 else '?'}"), hashlib.md5(open(o, "rb").read()).hexdigest()[:10]
prefill = lambda s: s.replace("J1  100.0  6  0  10  0", "J1  100.0  6  1.0  10  0").replace("J2  99.5  6  0  10  0", "J2  99.5  6  1.5  10  0").replace("J3  99.0  6  0  10  0", "J3  99.0  6  2.0  10  0")
cases = [("started full, outfall 101 m", 0.9, 5, 101.0, prefill), ("filled from empty, outfall 101 m", 0.9, 5, 101.0, None),
         ("free outfall, 0.9 m3/s", 0.9, 5, None, None), ("free outfall, 1.5 m3/s", 1.5, 5, None, None),
         ("free outfall, 0.9 m3/s, 20 s", 0.9, 20, None, None), ("started full, 1 s", 0.9, 1, 101.0, prefill)]
for lab, pk, st, stage, mod in cases:
    print("==", lab)
    for m in ("EXTRAN", "SLOT", "DYNAMIC_SLOT"):
        for c in ("EXPLICIT", "SEMI_IMPLICIT"):
            f = os.path.join(d, "x.inp"); dps_model.make(f, m, c, "NO", pk, st, stage)
            if mod: s = mod(open(f).read()); open(f, "w").write(s)
            (a, ha), (b, hb) = go(0, f), go(1, f)
            same = "identical .out" if ha == hb else "differs"
            print(f"  {m:12s} {c:13s} stock {a} | patched {b} | {same}")
