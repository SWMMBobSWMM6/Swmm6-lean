"""Run one .inp on EPA SWMM 5.2.4 and OpenSWMM 6 and read the report.
Engines: SWMM524 and SWMM6 environment variables (paths to the command-line programs)."""
import os, re, subprocess, tempfile, shutil
E5 = os.environ.get("SWMM524", "swmm524")
E6 = os.environ.get("SWMM6", "openswmm")

def run(engine, inp):
    d = tempfile.mkdtemp()
    rpt, out = os.path.join(d, "a.rpt"), os.path.join(d, "a.out")
    subprocess.run([engine, inp, rpt, out], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=900)
    txt = open(rpt, errors="replace").read() if os.path.exists(rpt) else ""
    shutil.rmtree(d, ignore_errors=True)
    return txt

def block(txt, title):
    i = txt.find(title)
    return txt[i:i + 2500] if i >= 0 else ""

def cont(txt, title="Flow Routing Continuity"):
    m = re.search(r"Continuity Error \(%\) \.+\s+(-?[\d.]+)", block(txt, title))
    return float(m.group(1)) if m else None

def row(txt, title, label):
    b = block(txt, title)
    m = re.search(re.escape(label) + r"\s*\.*\s+(\S+)(?:[ \t]+(\S+))?", b)
    if not m: return None
    def num(g):
        try: return float(g)
        except ValueError: return g
    return tuple(num(g) for g in m.groups() if g is not None)

def table_rows(txt, title, name):
    b = block(txt, title)
    for line in b.splitlines():
        p = line.split()
        if p and p[0] == name:
            return p
    return None

def errors(txt):
    return [l.strip() for l in txt.splitlines() if "ERROR" in l][:3]
