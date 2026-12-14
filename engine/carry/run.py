"""Do the SWMM5 findings carry over to OpenSWMM 6? Each deck is built by the SWMM5 generator
in engine/, run on stock EPA SWMM 5.2.4 and on OpenSWMM 6, and compared on report numbers only.
  python3 swmm6/engine/carry/run.py    (from the repo root; SWMM524 and SWMM6 set)"""
import sys, os, re, tempfile, subprocess, importlib.util
R = os.getcwd()
sys.path.insert(0, os.path.join(R, "swmm6/engine/common")); import run2
def mod(path):
    spec = importlib.util.spec_from_file_location(os.path.basename(path)[:-3], os.path.join(R, path))
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m); return m
D = tempfile.mkdtemp()
def both(f, fn):
    return [fn(run2.run(e, f)) for e in (run2.E5, run2.E6)]
def show(label, vals):
    print(f"  {label:58s} 5.2.4: {vals[0]!s:28s} SWMM6: {vals[1]!s}")
rc = lambda t: run2.cont(t)
roc = lambda t: run2.cont(t, "Runoff Quantity Continuity")

print("== 22: continuity imbalance under 1 ft3 reported as 0.000% (lab flume)")
f = os.path.join(R, "engine/massbal/lab_flume.inp")
def flume(t):
    g = lambda lab: (run2.row(t, "Flow Routing Continuity", lab) or (0, 0))[-1]
    i = sum(g(l) for l in ("Dry Weather Inflow", "Wet Weather Inflow", "Groundwater Inflow", "RDII Inflow", "External Inflow", "Initial Stored Volume"))
    o = sum(g(l) for l in ("External Outflow", "Flooding Loss", "Evaporation Loss", "Exfiltration Loss", "Final Stored Volume"))
    return f"reported {rc(t)}% (inflow row {g('External Inflow')} 10^6 L)"
show("lab flume", both(f, flume))

print("== 20, 21: negative evaporation adjustment; Hargreaves at high latitude")
subprocess.run([sys.executable, os.path.join(R, "engine/climate/climate_model.py"), D], cwd=os.path.join(R, "engine/climate"), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
ev = lambda t: f"evap {(run2.row(t, 'Runoff Quantity Continuity', 'Evaporation Loss') or ('?',))[0]} ha-m, cont {roc(t)}%"
for m in ("adj0", "adjneg", "harg60", "harg70"):
    p = os.path.join(D, m + ".inp")
    if os.path.exists(p): show(m, both(p, lambda t: ev(t) + (" NaN in report" if "nan" in t.lower() else "")))
    else: print("  (deck", m, "not built)")

print("== 28: kinematic wave conduit above full flow (CUTOFF divider deck, 30 s)")
kw = mod("engine/kinwave/kw_model.py")
for pk in (0.5, 0.8, 1.8):
    f = os.path.join(D, "k.inp"); kw.make(f, "CUTOFF", "30", pk)
    show(f"peak {pk}", both(f, lambda t: f"routing {rc(t)}%"))

print("== 31: on-sag street inlet under dynamic wave")
im = mod("engine/inlets/inlet2_model.py")
for d_, pl in (("GRATE", "ON_SAG"), ("CURB", "ON_SAG"), ("COMBO", "ON_SAG"), ("GRATE", "ON_GRADE")):
    f = os.path.join(D, "i.inp"); im.make(f, d_, pl, "TWO")
    show(f"{d_} {pl} two-sided street", both(f, lambda t: f"routing {rc(t)}%"))

print("== 29: snow plowed to a subcatchment of a different size")
sn = mod("engine/snow/snow_model.py")
for args, lab in (((300, 3600, 2, 1, 0), "plow to S3 at 20 ha"), ((300, 3600, 2, 0, 0), "equal areas (control)")):
    f = os.path.join(D, "s.inp"); sn.make(f, *args)
    show(lab, both(f, lambda t: f"runoff {roc(t)}%"))

print("== 14: mitered culvert slope term (code 5, slope 2%); code 1 control. Peak headwater, m")
cv = mod("engine/culvert/culvert_model.py")
def hw(t):
    r = run2.table_rows(t, "Node Depth Summary", "UP"); return f"peak depth {r[3]} m" if r else "n/a"
for code in (5, 1):
    f = os.path.join(D, "c.inp"); cv.make(f, code, 0.02)
    show(f"code {code}", both(f, hw))

print("== 12: rooftop disconnection with surface roughness 0 (LID deck, RD only)")
ld = mod("engine/lid/lid_model.py")
f = os.path.join(D, "rd.inp"); ld.make(f, 300, only=["RD"])
s = open(f).read(); open(os.path.join(D, "rd0.inp"), "w").write(s.replace("L_RD  SURFACE 50 0.0 0.1 1.0 5", "L_RD  SURFACE 50 0.0 0 1.0 5"))
def lidrow(t):
    r = run2.table_rows(t, "LID Performance Summary", "S_RD") or run2.table_rows(t, "LID Performance Summary", "L_RD")
    return " ".join(r[2:7]) if r else "n/a"   # inflow, evap, infil, surface outflow, drain
for g, lab in (("rd.inp", "roughness 0.1 (control)"), ("rd0.inp", "roughness 0")):
    show(lab + ": LID row mm", both(os.path.join(D, g), lidrow))
    show(lab + ": runoff continuity", both(os.path.join(D, g), lambda t: f"{roc(t)}%"))

print("== 9: Green-Ampt seepage from a storage pond at a 10 s routing step")
here = os.getcwd(); os.chdir(D); mod("engine/greenampt/ga_model.py") if False else subprocess.run([sys.executable, os.path.join(R, "engine/greenampt/ga_model.py")], cwd=D, stdout=subprocess.DEVNULL); os.chdir(here)
show("pond exfiltration (10^6 L) and routing continuity", both(os.path.join(D, "ga_pond.inp"),
     lambda t: f"{(run2.row(t, 'Flow Routing Continuity', 'Exfiltration Loss') or ('?','?'))[-1]}, {rc(t)}%"))

# ---- second round (findings 2, 11, 15, 17, 10/23, 30) ----
print("== 2: rect-triangular with a triangle taller than the section (accepted? full area)")
def xs(t):
    r = run2.table_rows(t, "Cross Section Summary", "C1"); err = run2.errors(t)
    return ("full area " + r[3] + " m2") if r else str(err)
show("RECT_TRIANGULAR 1.0 x 2.0, triangle 1.5", both(os.path.join(R, "swmm6/engine/carry/rect_triang_tall.inp"), xs))

print("== 11: groundwater books end-of-step fluxes (continuity error by DRY_STEP)")
gw = mod("engine/gwater/gw_model.py")
for ds in ("01:00:00", "00:01:00"):
    f = os.path.join(D, "g.inp"); gw.make(f, 0.0, 1, 1.5)
    w = "00:05:00" if ds == "01:00:00" else ds
    s = open(f).read().replace("DRY_STEP 01:00:00", f"DRY_STEP {ds}").replace("WET_STEP 00:05:00", f"WET_STEP {w}"); open(f, "w").write(s)
    show(f"DRY_STEP {ds}", both(f, lambda t: f"groundwater {run2.cont(t, 'Groundwater Continuity')}%"))

print("== 15: IF SIMULATION TIME = T between rule evaluations (control actions taken)")
cm = mod("engine/controls/ctl_model.py")
for rs, hrs in (("0", "0.1"), ("00:05:00", "0.1"), ("00:05:00", "0.25")):
    f = os.path.join(D, "ct.inp"); cm.make(f, rs, hrs, "5")
    show(f"RULE_STEP {rs}, TIME = {hrs} h", both(f, lambda t: f"actions {t.count('R1 setting changed')}, R1 summary max flow {(run2.table_rows(t, 'Link Flow Summary', 'R1') or ['','','?'])[2]}"))

print("== 17: PID holding a pond at 2 m, by RULE_STEP (pond depth at 3 h and at 12 h, m)")
sys.path.insert(0, os.path.join(R, "engine/common")); from swmmout import Out
pm = mod("engine/controls/pid_model.py")
def pid(e, f):
    d = tempfile.mkdtemp(); subprocess.run([e, f, d + "/a.rpt", d + "/a.out"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    o = Out(d + "/a.out"); s = o.series("node", "UP", 0)
    return f"{s[35]:.3f} / {s[-1]:.3f}"
for rs in ("0", "00:05:00", "00:15:00"):
    f = os.path.join(D, "pid.inp"); pm.make(f, rs, "-0.5", "10", "0")
    s = open(f).read().replace("NODES NONE", "NODES ALL").replace("LINKS NONE", "LINKS ALL"); open(f, "w").write(s)
    show(f"RULE_STEP {rs}", [pid(e, f) for e in (run2.E5, run2.E6)])

print("== 10, 23: RDII volumes (report RDII inflow, m3, against the RTK triangles integrated by hand)")
r3 = mod("engine/rdii/rdii3_model.py")
for case in r3.CASES:
    f = os.path.join(D, "r3.inp"); gage, expect = r3.make(f, case)
    def rd(t):
        v = run2.row(t, "Flow Routing Continuity", "RDII Inflow")
        return f"{v[-1] * 1000:.1f} (hand {expect:.1f})" if v and isinstance(v[-1], float) else str(run2.errors(t))
    show(case, both(f, rd))

print("== 30: treatment at a storage unit, 100 mg/L in (outfall TSS at the end, mg/L; hand: REMOVAL 40, CONCEN 25)")
bt = mod("engine/quality/bt_model.py")
def outc(e, f):
    d = tempfile.mkdtemp(); subprocess.run([e, f, d + "/a.rpt", d + "/a.out"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    o = Out(d + "/a.out"); return f"{o.series('node', 'OUT', 6)[-1]:.3f}"
for k in ("REMOVAL", "CONCEN"):
    for st in ("5", "30"):
        f = os.path.join(D, "t.inp"); bt.make(f, "treat", k, st)
        show(f"{k}, routing step {st} s", [outc(e, f) for e in (run2.E5, run2.E6)])

print("== 19, 13: submerged bottom orifice chatter. reversals of the orifice flow larger than 1 L/s, 1 s report steps over 6 h")
bo = mod("engine/regulators/bottom_model.py")
def chatter(e, f):
    d = tempfile.mkdtemp(); subprocess.run([e, f, d + "/a.rpt", d + "/a.out"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    q = Out(d + "/a.out").series("link", "R1", 0)
    dq = [b - a for a, b in zip(q, q[1:])]
    rev = sum(1 for a, b in zip(dq, dq[1:]) if a * b < 0 and max(abs(a), abs(b)) > 1e-3)
    t = open(d + "/a.rpt", errors="replace").read()
    return f"{rev} reversals, peak {max(q):.4f} m3/s, routing {run2.cont(t)}%"
for tw in (0.2,):
    for cont in ("EXPLICIT", "SEMI_IMPLICIT"):
        f = os.path.join(D, "bo.inp"); bo.make(f, tw)
        s = open(f).read().replace("REPORT_STEP 00:01:00", "REPORT_STEP 00:00:01").replace("NODES NONE", "NODES ALL").replace("LINKS NONE", "LINKS ALL")
        if cont != "EXPLICIT": s = s.replace("VARIABLE_STEP 0", "VARIABLE_STEP 0\nNODE_CONTINUITY SEMI_IMPLICIT")
        open(f, "w").write(s)
        vals = [chatter(e, f) for e in (run2.E5, run2.E6)] if cont == "EXPLICIT" else ["(option not in 5.2.4)", chatter(run2.E6, f)]
        show(f"tailwater {tw} m above crest, {cont}", vals)

print("== 8: evaporation and infiltration both charged for the last ponded water (runoff continuity)")
here = os.getcwd(); subprocess.run([sys.executable, os.path.join(R, "engine/runoff/runoff_model.py")], cwd=D, stdout=subprocess.DEVNULL)
for k in ("horton", "ga", "cn"):
    p = os.path.join(D, f"runoff_{k}.inp")
    if os.path.exists(p): show(f"runoff_{k}", both(p, lambda t: f"runoff {roc(t)}%"))

print("== 13: side orifice and surcharging weir as the upstream level rises through the crown (flow reversals > 1 L/s, 1 s report, 12 h)")
rg = mod("engine/regulators/reg_model.py")
def chat2(e, f, link):
    d = tempfile.mkdtemp(); subprocess.run([e, f, d + "/a.rpt", d + "/a.out"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    o = Out(d + "/a.out"); q = o.series("link", link, 0)
    dq = [b - a for a, b in zip(q, q[1:])]
    return f"{sum(1 for a, b in zip(dq, dq[1:]) if a * b < 0 and max(abs(a), abs(b)) > 1e-3)} reversals"
for k in ("ORIFICE", "WEIR"):
    for tw in (0.15, -0.3):
        for cont in ("EXPLICIT", "SEMI_IMPLICIT"):
            f = os.path.join(D, "r.inp"); rg.make(f, k, tw)
            s = open(f).read().replace("REPORT_STEP 00:01:00", "REPORT_STEP 00:00:01").replace("NODES NONE", "NODES ALL").replace("LINKS NONE", "LINKS ALL")
            if cont != "EXPLICIT": s = s.replace("VARIABLE_STEP 0", "VARIABLE_STEP 0\nNODE_CONTINUITY SEMI_IMPLICIT")
            open(f, "w").write(s)
            link = [l.split()[0] for l in s.split("[ORIFICES]" if k == "ORIFICE" else "[WEIRS]")[1].splitlines() if l.strip()][0]
            vals = [chat2(e, f, link) for e in (run2.E5, run2.E6)] if cont == "EXPLICIT" else ["(option not in 5.2.4)", chat2(run2.E6, f, link)]
            show(f"{k}, tailwater {tw} m, {cont}", vals)
