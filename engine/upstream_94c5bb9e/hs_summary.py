import csv,sys
def f(x):
    try: return float(x)
    except: return None
for fn in sys.argv[1:]:
  rows=list(csv.DictReader(open(fn)))
  for k in sorted({r['engine'] for r in rows}):
    lo=hi=eq=0;absd=[];rc=[]
    for r in rows:
        if r['engine']!=k: continue
        a,b=f(r['first_final']),f(r['restart_initial'])
        if a is None or b is None: continue
        if abs(b-a)<=0.0005: eq+=1
        elif b<a: lo+=1
        else: hi+=1
        absd.append(abs(b-a)/a*100 if a>0 else 0)
        c=f(r['restart_cont'])
        if c is not None: rc.append(abs(c))
    absd.sort();rc.sort()
    print(f"{fn:24s} {k:6s} below {lo:2d} above {hi:2d} equal {eq:2d} median|gap| {absd[len(absd)//2]:.2f}% median|restart cont| {rc[len(rc)//2]:.3f}% n {len(absd)}")
