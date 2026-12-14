"""S6-10: under SLOT the MIN_SURFAREA floor raises surcharged junctions for water nobody books.

Runs EPA/Small_Pump_FM.inp (corpus) under SURCHARGE_METHOD SLOT on EPA 5.2.4 and
OpenSWMM 6, with the deck's MIN_SURFAREA (12.557 ft2) and with the floor lowered
below the slot area, and compares the unbooked volume with the Lean model
(Swmm6/SlotFloor.lean): unbooked = (A_min - A_slot) * (y_end - crown) per junction.

usage: python3 floor_trace.py CORPUS_DIR   (env SWMM524, OPENSWMM6 = engine binaries)
"""
import os, re, sys, subprocess
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', '..', '..', 'engine', 'common'))
from swmmout import Out          # noqa: E402


def set_option(text, key, val):
    """Replace or add KEY VAL in [OPTIONS] (same helper as corpus/sweep.py)."""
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

E5 = os.environ.get('SWMM524', 'swmm524')
E6 = os.environ.get('OPENSWMM6', 'openswmm')
deck = os.path.join(sys.argv[1], 'EPA', 'Small_Pump_FM.inp')
src = open(deck, errors='replace').read()

CROWN = 0.333333                      # 4-inch force mains, junction max depth 0
W = 0.01 * CROWN                      # 5.2.4 / SWMM6 slot width: 1% of full depth
L = 656.167979
A_SLOT = {'Junction1': W * L / 2, 'Junction2': 2 * W * L / 2}


def ledger(rpt):
    i = rpt.find('Flow Routing Continuity')
    seg = rpt[i:i + 1400]
    g = lambda k: float(re.search(re.escape(k) + r"\s*\.+\s+(\S+)", seg).group(1)) * 43560
    lost = (g('Dry Weather Inflow') + g('External Inflow') + g('Initial Stored Volume')
            - g('External Outflow') - g('Final Stored Volume'))
    cont = re.search(r"Continuity Error \(%\) \.+\s*(-?[\d.]+)", seg).group(1)
    return lost, cont


for eng, exe in (('EPA 5.2.4', E5), ('OpenSWMM 6', E6)):
    for a_min, step in ((None, None), ('1.0', '0.25'), ('0.5', '0.1')):
        t = set_option(src, 'SURCHARGE_METHOD', 'SLOT')
        if a_min:
            t = set_option(t, 'MIN_SURFAREA', a_min)
        if step:
            t = set_option(set_option(t, 'ROUTING_STEP', step), 'VARIABLE_STEP', '0')
        open('ft.inp', 'w').write(t)
        subprocess.run([exe, 'ft.inp', 'ft.rpt', 'ft.out'], capture_output=True, timeout=900)
        lost, cont = ledger(open('ft.rpt', errors='replace').read())
        line = f"{eng:10s} MIN_SURFAREA {a_min or '12.557':6s} step {step or 'deck':4s} cont {cont:>8s}%  unbooked {lost:7.0f} ft3"
        if eng == 'OpenSWMM 6':
            o = Out('ft.out')
            amin = float(a_min) if a_min else 12.557
            pred = sum(max(amin - a, 0) * max(o.series('node', n, 0)[-1] - CROWN, 0)
                       for n, a in A_SLOT.items())
            line += f"  Lean prediction {pred:7.0f} ft3"
        print(line)
