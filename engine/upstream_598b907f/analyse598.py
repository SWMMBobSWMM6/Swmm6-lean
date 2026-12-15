import csv,collections,sys
R=collections.defaultdict(dict)
for fn in ('../upstream_94c5bb9e/sweep_stock_fix2.csv','sweep_s598_f598.csv'):
    for r in csv.DictReader(open(fn)):
        R[(r['deck'],r['method'],r['continuity'])][r['engine']]=r['cont']
def num(x):
    try:
        v=float(x); return None if v!=v else v
    except: return None
def cmp(A,B,label):
    print('==',label)
    for m in ('SLOT','DYNAMIC_SLOT'):
      for c in ('EXPLICIT','SEMI_IMPLICIT'):
        better=worse=same=to1=cross=nores=0; worst=[]; n=0
        for (d,mm,cc),e in R.items():
            if (mm,cc)!=(m,c): continue
            n+=1
            a,b=num(e.get(A)),num(e.get(B))
            if a is None or b is None: nores+=1; continue
            if abs(b-a)<=0.05: same+=1; continue
            if abs(b)<abs(a): better+=1
            else: worse+=1; worst.append((abs(b)-abs(a),d,a,b))
            if abs(a)>=10 and abs(b)<1: to1+=1
            if abs(a)<1 and abs(b)>1: cross+=1
        worst.sort(reverse=True)
        print(f"{m:12s} {c:13s} n {n} better {better:3d} worse {worse:3d} same {same:3d} 10%+->under1% {to1:2d} under1%->over1% {cross:2d} no result {nores}")
        for w in worst[:3]: print('     worse:',w[1],f'{w[2]}% -> {w[3]}%')
cmp('stock','s598','stock 94c5 -> stock 598b (what Caleb changed)')
cmp('s598','f598','stock 598b -> v2 598b')
cmp('fix2','f598','v2 94c5 -> v2 598b')
# over 1% counts
print('== decks with |error| > 1%')
for m in ('SLOT','DYNAMIC_SLOT'):
  for c in ('EXPLICIT','SEMI_IMPLICIT'):
    row=[]
    for e in ('stock','s598','f598'):
        k=sum(1 for (d,mm,cc),v in R.items() if (mm,cc)==(m,c) and num(v.get(e)) is not None and abs(num(v[e]))>1)
        row.append(k)
    print(f"{m:12s} {c:13s} stock94c5 {row[0]:3d}  stock598b {row[1]:3d}  v2-598b {row[2]:3d}")
