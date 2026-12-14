"""Corpus sweep: dynamic wave decks from Bob's 1729-SWMM5-Models-2030 corpus, each run as
  e5    EPA SWMM 5.2.4
  x     OpenSWMM 6, the deck as it is (EXPLICIT, the deck's own surcharge method)
  si    OpenSWMM 6 with NODE_CONTINUITY SEMI_IMPLICIT
  dps   OpenSWMM 6 with SURCHARGE_METHOD DYNAMIC_SLOT
  dpsf  OpenSWMM 6 + dps_start_seed.patch with SURCHARGE_METHOD DYNAMIC_SLOT
Writes one CSV row per run. Usage:
  python3 sweep.py <corpus dir> <deck list> <out.csv> <e5> <e6> <e6lib> <e6fix> <e6fixlib> [timeout_s]"""
import sys, os, re, csv, subprocess, tempfile, shutil, time, multiprocessing as mp
corpus, listf, outf, E5, E6, L6, E6F, L6F = sys.argv[1:9]
TO = int(sys.argv[9]) if len(sys.argv) > 9 else 60
VARIANTS = {"e5": (E5, None, None), "x": (E6, L6, None), "si": (E6, L6, ("NODE_CONTINUITY", "SEMI_IMPLICIT")),
            "dps": (E6, L6, ("SURCHARGE_METHOD", "DYNAMIC_SLOT")), "dpsf": (E6F, L6F, ("SURCHARGE_METHOD", "DYNAMIC_SLOT"))}
def set_option(text, key, val):
    lines = text.split("\n"); out = []; in_opt = False; done = False
    for ln in lines:
        s = ln.strip().upper()
        if s.startswith("["):
            if in_opt and not done: out.append(f"{key} {val}"); done = True
            in_opt = s.startswith("[OPTIONS]")
            out.append(ln); continue
        if in_opt and s.split()[:1] == [key]: out.append(f"{key} {val}"); done = True; continue
        out.append(ln)
    if not done: out.append(f"\n[OPTIONS]\n{key} {val}")
    return "\n".join(out)
def num(t, title, label):
    i = t.find(title)
    if i < 0: return ""
    m = re.search(re.escape(label) + r"\s*\.*\s+(-?[\d.]+|nan|-nan|inf)", t[i:i + 3000])
    return m.group(1) if m else ""
def col2(t, title, label):
    i = t.find(title)
    if i < 0: return ""
    m = re.search(re.escape(label) + r"\s*\.*\s+(-?[\d.]+)\s+(-?[\d.]+)", t[i:i + 3000])
    return m.group(2) if m else ""
def job(args):
    deck, var = args
    eng, lib, opt = VARIANTS[var]
    src = os.path.join(corpus, deck); d = os.path.dirname(src)
    tmp = tempfile.mkdtemp(dir="/tmp")
    try:
        text = open(src, errors="replace").read()
        if opt: text = set_option(text, *opt)
        inp = os.path.join(d, f".sweep_{os.getpid()}_{var}.inp")
        open(inp, "w").write(text)
        env = dict(os.environ); 
        if lib: env["LD_LIBRARY_PATH"] = lib
        t0 = time.time(); status = "ok"
        try:
            subprocess.run([eng, inp, tmp + "/a.rpt", tmp + "/a.out"], cwd=d, env=env, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=TO)
        except subprocess.TimeoutExpired:
            status = "timeout"
        dt = time.time() - t0
        os.remove(inp)
        t = open(tmp + "/a.rpt", errors="replace").read() if os.path.exists(tmp + "/a.rpt") else ""
        if status == "ok" and "Flow Routing Continuity" not in t: status = "noresult"
        err = next((l.strip()[:80] for l in t.splitlines() if "ERROR" in l), "")
        return [deck, var, status, f"{dt:.2f}", num(t, "Flow Routing Continuity", "Continuity Error (%)"),
                num(t, "Runoff Quantity Continuity", "Continuity Error (%)"),
                col2(t, "Flow Routing Continuity", "External Inflow"), col2(t, "Flow Routing Continuity", "External Outflow"),
                col2(t, "Flow Routing Continuity", "Flooding Loss"), col2(t, "Flow Routing Continuity", "Initial Stored Volume"),
                col2(t, "Flow Routing Continuity", "Final Stored Volume"),
                num(t, "Routing Time Step Summary", "Average Iterations per Step :"),
                num(t, "Routing Time Step Summary", "% of Steps Not Converging   :"), err]
    except Exception as e:
        return [deck, var, "exception", "", "", "", "", "", "", "", "", "", "", str(e)[:80]]
    finally:
        shutil.rmtree(tmp, ignore_errors=True)
if __name__ == "__main__":
    decks = [l.strip() for l in open(listf) if l.strip()]
    done = set()
    if os.path.exists(outf):
        done = {(r[0], r[1]) for r in csv.reader(open(outf)) if r and r[0] != "deck"}
    todo = [(dk, v) for dk in decks for v in VARIANTS if (dk, v) not in done]
    new = not os.path.exists(outf)
    with open(outf, "a", newline="") as fh:
        w = csv.writer(fh)
        if new: w.writerow(["deck", "variant", "status", "seconds", "routing_cont", "runoff_cont", "ext_in", "ext_out", "flooding", "init_stored", "final_stored", "avg_iter", "pct_nonconv", "error"])
        with mp.Pool(2) as pool:
            for r in pool.imap_unordered(job, todo):
                w.writerow(r); fh.flush()
