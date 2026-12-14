"""Summarise hotstart_check.py output: per engine, how often a restart opens with less or
more stored water than the first half closed with, and the median restart continuity."""
import csv, collections, sys
rows = [r for r in csv.reader(open(sys.argv[1])) if len(r) == 6 and r[0] != 'deck']
by = collections.defaultdict(dict)
order = []
for d, e, f, i, c1, c2 in rows:
    if e not in order: order.append(e)
    if f == '': continue
    by[d][e] = (float(f), float(i), float(c1), float(c2))
decks = [d for d in by if len(by[d]) == len(order)]
print(f'decks with every engine: {len(decks)}')
if not decks:
    raise SystemExit
for e in order:
    g = [by[d][e][0] - by[d][e][1] for d in decks]
    med = sorted(abs(by[d][e][3]) for d in decks)[len(decks) // 2]
    print(f'{e:10s} opens with less: {sum(1 for x in g if x > 0.0005):3d}  more: {sum(1 for x in g if x < -0.0005):3d}  '
          f'sum |gap| {sum(abs(x) for x in g):7.3f}  median |restart continuity| {med:.3f}%')
