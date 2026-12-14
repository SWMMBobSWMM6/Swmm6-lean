"""Summarise a floor_patch_check.py results file (Part 2): better, worse, newly broken, fixed."""
import re, sys
rows = []
part2 = False
for ln in open(sys.argv[1]):
    if ln.startswith('Part 2'): part2 = True; continue
    m = re.match(r"\s+(.+?)\s+(SLOT|DYNAMIC_SLOT)\s+clean (\S+)%\s+patched (\S+)%", ln)
    if part2 and m: rows.append(m.groups())
num = lambda x: float(x) if re.match(r'^-?[\d.]+$', x) else None
tot = re.search(r'runs within 0.05 points: (\d+); changed: (\d+)', open(sys.argv[1]).read())
print(f'within 0.05 points {tot.group(1)}, moved {tot.group(2)}')
better = worse = nores = 0; newbad = []; fixed = []; under1 = [0, 0]
for d, m, a, b in rows:
    A, B = num(a), num(b)
    if B is None: nores += 1; print('  no result:', d, m, a, b); continue
    better += abs(B) < abs(A); worse += abs(B) >= abs(A)
    if abs(A) < 1 <= abs(B): newbad.append((d, m, A, B))
    if abs(A) >= 10 and abs(B) < 1: fixed.append((d, m, A, B))
print(f'better {better}, worse {worse}, no result {nores}')
print(f'within 1% before, 1% or more after: {len(newbad)}'); [print('  ', x) for x in newbad]
print(f'10% or more before, under 1% after: {len(fixed)}'); [print('  ', x) for x in fixed]
