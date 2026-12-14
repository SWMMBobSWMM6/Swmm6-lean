"""S6-10 test patch (slot_floor.patch) against the clean engine.

Part 1: the three force-main decks, EXPLICIT, at the deck's own step.
Part 2: regression over the corpus sweep's deck list (decks.txt), SLOT and
DYNAMIC_SLOT, EXPLICIT: how many decks change and by how much.

usage: python3 floor_patch_check.py CORPUS_DIR DECKS_TXT CLEAN_EXE CLEAN_LIBDIR PATCHED_EXE PATCHED_LIBDIR
"""
import os, re, sys, subprocess, tempfile

corpus, decks_txt, e_clean, l_clean, e_fix, l_fix = sys.argv[1:7]


def set_option(text, key, val):
    out, in_opt, done = [], False, False
    for ln in text.split('\n'):
        s = ln.strip().upper()
        if s.startswith('['):
            if in_opt and not done:
                out.append(f'{key} {val}'); done = True
            in_opt = s.startswith('[OPTIONS]')
            out.append(ln); continue
        if in_opt and s.split()[:1] == [key]:
            out.append(f'{key} {val}'); done = True; continue
        out.append(ln)
    if not done:
        out.append(f'\n[OPTIONS]\n{key} {val}')
    return '\n'.join(out)


def run(exe, lib, deck, method, timeout=120):
    src = open(deck, errors='replace').read()
    t = set_option(src, 'SURCHARGE_METHOD', method)
    d = os.path.dirname(deck)                      # data files are relative to the deck
    fd, inp = tempfile.mkstemp(suffix='.inp', dir=d); os.close(fd)
    open(inp, 'w').write(t)
    rpt, out = inp[:-4] + '.rpt', inp[:-4] + '.out'
    try:
        subprocess.run([exe, inp, rpt, out], capture_output=True, timeout=timeout, cwd=d,
                       env=dict(os.environ, LD_LIBRARY_PATH=lib))
        r = open(rpt, errors='replace').read() if os.path.exists(rpt) else ''
        m = re.search(r"Flow Routing Continuity.*?Continuity Error \(%\) \.+\s*(-?[\d.]+|nan|-nan)", r, re.S)
        return float(m.group(1)) if m else None
    except subprocess.TimeoutExpired:
        return 'timeout'
    finally:
        for f in (inp, rpt, out):
            if os.path.exists(f): os.remove(f)


fm = ['EPA/Small_Pump_FM.inp', 'Hydraulics/pump_exam.inp',
      'Simon_EPA/Session67_EPANET_SWMM Hazen Williams comparison.inp']
print('Part 1. Force mains, EXPLICIT, deck step')
for d in fm:
    for m in ('SLOT', 'DYNAMIC_SLOT'):
        a = run(e_clean, l_clean, os.path.join(corpus, d), m, 900)
        b = run(e_fix, l_fix, os.path.join(corpus, d), m, 900)
        print(f'  {d:62s} {m:12s} clean {a}%  patched {b}%', flush=True)

print('Part 2. Corpus regression, EXPLICIT, deck step')
decks = [ln.strip() for ln in open(decks_txt) if ln.strip()]
same = changed = 0
rows = []
for d in decks:
    for m in ('SLOT', 'DYNAMIC_SLOT'):
        a = run(e_clean, l_clean, os.path.join(corpus, d), m, 20)
        if not isinstance(a, float):
            continue
        b = run(e_fix, l_fix, os.path.join(corpus, d), m, 20)
        if not isinstance(b, float):
            rows.append((d, m, a, b)); changed += 1; continue
        if abs(a - b) <= 0.05:
            same += 1
        else:
            changed += 1; rows.append((d, m, a, b))
print(f'  runs within 0.05 points: {same}; changed: {changed}')
for d, m, a, b in sorted(rows, key=lambda r: -abs(r[2]) if isinstance(r[2], float) else 0):
    print(f'  {d:62s} {m:12s} clean {a}%  patched {b}%')
