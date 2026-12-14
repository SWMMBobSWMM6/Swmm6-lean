"""S6-10 fix candidate (slot_newton.patch) under both SWMM6 node-continuity solutions.

For every deck in DECKS_TXT, runs SURCHARGE_METHOD SLOT with NODE_CONTINUITY EXPLICIT
and SEMI_IMPLICIT on the clean and the patched engine (deck step, 20 s limit), and
DYNAMIC_SLOT EXPLICIT on both as a control (the patch must leave it identical).
Prints one CSV row per run and a summary per variant.

usage: python3 slot_both_check.py CORPUS_DIR DECKS_TXT CLEAN_EXE CLEAN_LIB PATCHED_EXE PATCHED_LIB
env EXTRA_OPTIONS="KEY VAL;KEY VAL" adds [OPTIONS] lines to every run (e.g. ANDERSON_ACCEL YES);
env VARIANTS="SLOT/EXPLICIT,SLOT/SEMI_IMPLICIT" replaces the variant list.
"""
import os, re, sys, subprocess, tempfile

corpus, decks_txt, e_clean, l_clean, e_fix, l_fix = sys.argv[1:7]
VARIANTS = [('SLOT', 'EXPLICIT'), ('SLOT', 'SEMI_IMPLICIT'), ('DYNAMIC_SLOT', 'EXPLICIT')]
if os.environ.get('VARIANTS'):
    VARIANTS = [tuple(v.split('/')) for v in os.environ['VARIANTS'].split(',')]
EXTRA = [tuple(kv.split(None, 1)) for kv in os.environ.get('EXTRA_OPTIONS', '').split(';') if kv.strip()]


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


def run(exe, lib, deck, method, cont, timeout=20):
    t = set_option(set_option(open(deck, errors='replace').read(), 'SURCHARGE_METHOD', method),
                   'NODE_CONTINUITY', cont)
    for k, v in EXTRA:
        t = set_option(t, k, v)
    d = os.path.dirname(deck)
    fd, inp = tempfile.mkstemp(suffix='.inp', dir=d); os.close(fd)
    open(inp, 'w').write(t)
    rpt, out = inp[:-4] + '.rpt', inp[:-4] + '.out'
    try:
        r = subprocess.run([exe, inp, rpt, out], capture_output=True, text=True, timeout=timeout,
                           cwd=d, env=dict(os.environ, LD_LIBRARY_PATH=lib))
        txt = open(rpt, errors='replace').read() if os.path.exists(rpt) else ''
        m = re.search(r"Flow Routing Continuity.*?Continuity Error \(%\) \.+\s*(-?[\d.]+)", txt, re.S)
        if m:
            return float(m.group(1))
        e = re.search(r'ERROR (\d+)', r.stdout + r.stderr + txt)
        return f'ERROR {e.group(1)}' if e else 'none'
    except subprocess.TimeoutExpired:
        return 'timeout'
    finally:
        for f in (inp, rpt, out):
            if os.path.exists(f): os.remove(f)


decks = [ln.strip() for ln in open(decks_txt) if ln.strip()]
rows = []
print('deck,method,continuity,clean,patched', flush=True)
for d in decks:
    p = os.path.join(corpus, d)
    for m, c in VARIANTS:
        a = run(e_clean, l_clean, p, m, c)
        if not isinstance(a, float):
            continue
        b = run(e_fix, l_fix, p, m, c)
        rows.append((d, m, c, a, b))
        print(f'"{d}",{m},{c},{a},{b}', flush=True)

print('\nSUMMARY')
for m, c in VARIANTS:
    R = [r for r in rows if r[1] == m and r[2] == c]
    f = [r for r in R if isinstance(r[4], float)]
    same = sum(1 for r in f if abs(r[3] - r[4]) <= 0.05)
    moved = [r for r in f if abs(r[3] - r[4]) > 0.05]
    better = sum(1 for r in moved if abs(r[4]) < abs(r[3]))
    nores = [r for r in R if not isinstance(r[4], float)]
    fixed = [r for r in moved if abs(r[3]) >= 10 and abs(r[4]) < 1]
    broke = [r for r in moved if abs(r[3]) < 1 <= abs(r[4])]
    ident = sum(1 for r in f if r[3] == r[4])
    print(f'{m} {c}: runs {len(R)}, identical {ident}, within 0.05 {same}, moved {len(moved)} '
          f'(better {better}, worse {len(moved) - better}), no result {len(nores)}, '
          f'>=10% to <1% {len(fixed)}, <1% to >=1% {len(broke)}')
    for r in sorted(broke, key=lambda r: -abs(r[4])):
        print(f'   broke: {r[0]} {r[3]} -> {r[4]}')
    for r in nores:
        print(f'   no result: {r[0]} {r[3]} -> {r[4]}')
