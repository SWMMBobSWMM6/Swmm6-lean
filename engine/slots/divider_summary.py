import collections
R=collections.defaultdict(dict)
for ln in open('/tmp/divstudy.lines'):
    d,k,v=ln.rstrip('\n').split('\t'); R[d][k]=v
def f(x):
    try: return float(x)
    except: return None
print('decks',len(R))
for base in ['6|SLOT|EXPLICIT','6|SLOT|SEMI_IMPLICIT','6|DYNAMIC_SLOT|EXPLICIT','6|DYNAMIC_SLOT|SEMI_IMPLICIT','524|SLOT|-']:
    moved=[];b=w=0;n=0
    for d,r in sorted(R.items()):
        x,y=f(r.get(base+'|0')),f(r.get(base+'|1'))
        if x is None or y is None: continue
        n+=1
        if abs(x-y)>0.0005:
            ext=r.get(('6|EXTRAN|EXPLICIT|0' if base.startswith('6') else '524|EXTRAN|-|0'),'')
            moved.append((d,x,y,ext))
            if abs(y)<abs(x)-0.05: b+=1
            elif abs(y)>abs(x)+0.05: w+=1
    print(f"\n{base}: ran {n}, moved {len(moved)}, better {b}, worse {w}")
    for d,x,y,e in moved: print(f"   {d[:58]:58s} {x:9.3f} -> {y:9.3f}   EXTRAN {e}")
