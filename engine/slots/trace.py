"""S6-8 traced: the corpus decks that fail under SLOT / DYNAMIC_SLOT, run by routing step and
node continuity on both engines.
  python3 trace.py <corpus dir> <5.2.4> <SWMM6>      (prints routing continuity %)"""
import sys, os, re, subprocess
corpus, E5, E6 = sys.argv[1:4]
def set_option(text, key, val):
    out, in_opt, done = [], False, False
    for ln in text.split("\n"):
        s = ln.strip().upper()
        if s.startswith("["):
            if in_opt and not done: out.append(f"{key} {val}"); done = True
            in_opt = s.startswith("[OPTIONS]"); out.append(ln); continue
        if in_opt and s.split()[:1] == [key]: out.append(f"{key} {val}"); done = True; continue
        out.append(ln)
    return "\n".join(out)
def cont(t):
    m = re.search(r"Flow Routing Continuity.*?Continuity Error \(%\) \.+\s*(-?[\d.]+)", t, re.S)
    return m.group(1) if m else "n/a"
decks = ["OWA_EXTRAN/extran1_control_rules.inp", "OWA_ROUTING/routing_allow_ponding.inp", "OWA_ROUTING/test1.inp",
         "OWA_ROUTING/routing_cms_units.inp", "EPA/Small_Pump_FM.inp", "Hydraulics/pump_exam.inp"]
for deck in decks:
    src = open(os.path.join(corpus, deck), errors="replace").read(); d = os.path.join(corpus, os.path.dirname(deck))
    print("==", deck)
    for eng, lab in ((E5, "5.2.4"), (E6, "SWMM6")):
        for meth in ("EXTRAN", "SLOT", "DYNAMIC_SLOT"):
            if lab == "5.2.4" and meth == "DYNAMIC_SLOT": continue
            row = []
            for step in (None, "5", "1"):
                for co in ("EXPLICIT", "SEMI_IMPLICIT"):
                    if lab == "5.2.4" and co != "EXPLICIT": continue
                    t = set_option(src, "SURCHARGE_METHOD", meth)
                    if step: t = set_option(set_option(t, "ROUTING_STEP", step), "VARIABLE_STEP", "0")
                    if co != "EXPLICIT": t = set_option(t, "NODE_CONTINUITY", co)
                    p = os.path.join(d, ".trace.inp"); open(p, "w").write(t)
                    try:
                        subprocess.run([eng, p, "/tmp/trace.rpt", "/tmp/trace.out"], cwd=d, capture_output=True, timeout=300)
                        row.append(f"{step or 'deck'}/{co[:4]} {cont(open('/tmp/trace.rpt', errors='replace').read())}")
                    except subprocess.TimeoutExpired: row.append(f"{step or 'deck'}/{co[:4]} timeout")
                    os.remove(p)
            print(f"  {lab} {meth:12s} " + " | ".join(row))
