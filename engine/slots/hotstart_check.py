"""S6-11: does a hot start under SLOT open with the water the saving run closed with?

For each deck whose SLOT result the S6-10 candidate moves (slot_both_results.csv), run it
in two halves (SAVE HOTSTART at the midpoint, USE HOTSTART for the rest) on several
engines, under SURCHARGE_METHOD SLOT with the given NODE_CONTINUITY, and report the
first half's Final Stored Volume against the second half's Initial Stored Volume
(10^6 gal or acre-ft column as the deck's units print it) and each half's continuity.

usage: python3 hotstart_check.py CORPUS_DIR RESULTS_CSV CONTINUITY NAME=EXE[:LIB] ...
(CONTINUITY '-' writes no NODE_CONTINUITY line, for EPA 5.2.4)
"""
import csv, datetime as dt, os, re, subprocess, sys, tempfile

corpus, results_csv, cont = sys.argv[1:4]
engines = []
for a in sys.argv[4:]:
    name, rest = a.split('=', 1)
    exe, _, lib = rest.partition(':')
    engines.append((name, exe, lib))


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


def opt(text, key):
    m = re.search(r'(?mi)^\s*' + key + r'\s+(\S+)', text)
    return m.group(1) if m else None


def when(d, t):
    d = dt.datetime.strptime(d, '%m/%d/%Y')
    parts = [int(x) for x in (t or '0:00:00').split(':')] + [0, 0]
    return d + dt.timedelta(hours=parts[0], minutes=parts[1], seconds=parts[2])


def ledger(path):
    r = open(path, errors='replace').read() if os.path.exists(path) else ''
    j = r.find('Flow Routing Continuity')
    if j < 0:
        return None
    seg = r[j:j + 1400]
    g = lambda k: re.search(re.escape(k) + r'\s*\.+\s+(\S+)\s+(\S+)', seg)
    c = re.search(r'Continuity Error \(%\) \.+\s*(\S+)', seg)
    try:
        return {'fin': float(g('Final Stored Volume').group(1)),
                'ini': float(g('Initial Stored Volume').group(1)), 'cont': float(c.group(1))}
    except (AttributeError, ValueError):
        return None


def run(exe, lib, deck_dir, text, tag, timeout=60):
    fd, inp = tempfile.mkstemp(suffix=f'_{tag}.inp', dir=deck_dir); os.close(fd)
    open(inp, 'w').write(text)
    rpt, out = inp[:-4] + '.rpt', inp[:-4] + '.out'
    try:
        subprocess.run([exe, inp, rpt, out], capture_output=True, timeout=timeout, cwd=deck_dir,
                       env=dict(os.environ, LD_LIBRARY_PATH=lib) if lib else None)
        return ledger(rpt)
    except subprocess.TimeoutExpired:
        return None
    finally:
        for f in (inp, rpt, out):
            if os.path.exists(f): os.remove(f)


decks = []
for r in csv.reader(open(results_csv)):
    if len(r) == 5 and r[1] == 'SLOT' and r[2] == 'EXPLICIT':
        try:
            if abs(float(r[3]) - float(r[4])) > 0.05:
                decks.append(r[0])
        except ValueError:
            pass

print('deck,engine,first_final,restart_initial,first_cont,restart_cont', flush=True)
for d in decks:
    path = os.path.join(corpus, d)
    src = open(path, errors='replace').read()
    if re.search(r'(?mi)^\s*\[FILES\]', src):
        continue
    try:
        t0 = when(opt(src, 'START_DATE'), opt(src, 'START_TIME'))
        t1 = when(opt(src, 'END_DATE'), opt(src, 'END_TIME'))
    except (TypeError, ValueError):
        continue
    mid = t0 + (t1 - t0) / 2
    mid = mid.replace(second=0, microsecond=0)
    md, mt = mid.strftime('%m/%d/%Y'), mid.strftime('%H:%M:%S')
    base = set_option(src, 'SURCHARGE_METHOD', 'SLOT')
    if cont != '-':
        base = set_option(base, 'NODE_CONTINUITY', cont)
    ddir = os.path.dirname(path)
    for name, exe, lib in engines:
        hsf = os.path.join(tempfile.gettempdir(), f'hs_{os.getpid()}.hsf')
        a = set_option(set_option(base, 'END_DATE', md), 'END_TIME', mt)
        a += f'\n[FILES]\nSAVE HOTSTART "{hsf}"\n'
        b = base
        for k, v in (('START_DATE', md), ('START_TIME', mt), ('REPORT_START_DATE', md),
                     ('REPORT_START_TIME', mt)):
            b = set_option(b, k, v)
        b += f'\n[FILES]\nUSE HOTSTART "{hsf}"\n'
        A = run(exe, lib, ddir, a, 'a')
        B = run(exe, lib, ddir, b, 'b') if A else None
        if os.path.exists(hsf):
            os.remove(hsf)
        if A and B:
            print(f'"{d}",{name},{A["fin"]},{B["ini"]},{A["cont"]},{B["cont"]}', flush=True)
        else:
            print(f'"{d}",{name},,,,', flush=True)
