import collections,statistics,sys
R=collections.defaultdict(dict)
for ln in open(sys.argv[1]):
    d,k,v=ln.rstrip('\n').split('\t'); R[d][k]=v
def f(x):
    try: return float(x)
    except: return None
pairs=[('524_EXTRAN','step','0'),('524_SLOT','step','0'),('6_EXTRAN','step','0'),('6_SLOT','step','0'),('6_DYNAMIC_SLOT','step','0'),('524_EXTRAN','step','volmod'),('524_SLOT','step','volmod')]
print(f"decks with any result: {len(R)}")
for base,a,b in pairs:
    xs=[];better=worse=same=0; big=[]
    for d,r in R.items():
        x,y=f(r.get(f'{base}_{a}')),f(r.get(f'{base}_{b}'))
        if x is None or y is None: continue
        xs.append((abs(x),abs(y)))
        if abs(abs(y)-abs(x))<=0.05: same+=1
        elif abs(y)<abs(x): better+=1
        else: worse+=1
        if abs(x)>=1 and abs(y)<1: big.append(d)
    if not xs: continue
    print(f"{base:16s} {a}->{b:7s} n={len(xs):3d}  median |err| {statistics.median([p[0] for p in xs]):.3f} -> {statistics.median([p[1] for p in xs]):.3f}  mean {statistics.mean([p[0] for p in xs]):.3f} -> {statistics.mean([p[1] for p in xs]):.3f}  over 1%: {sum(p[0]>=1 for p in xs)} -> {sum(p[1]>=1 for p in xs)}  better {better} worse {worse} same {same}")
