import csv,collections
R=collections.defaultdict(dict)
for r in csv.DictReader(open('sweep_stock_fix2.csv')):
    R[(r['deck'],r['method'],r['continuity'])][r['engine']]=r['cont']
def num(x):
    try:
        v=float(x); return None if v!=v else v
    except: return None
out=[]
for m in ('SLOT','DYNAMIC_SLOT'):
  for c in ('EXPLICIT','SEMI_IMPLICIT'):
    better=worse=same=to1=cross=nores=0; worst=[]
    for (d,mm,cc),e in R.items():
        if (mm,cc)!=(m,c): continue
        a,b=num(e.get('stock')),num(e.get('fix'))
        if a is None or b is None: nores+=1; continue
        if abs(abs(b)-abs(a))<=0.05 and abs(b-a)<=0.05: same+=1; continue
        if abs(b)<abs(a): better+=1
        else: worse+=1; worst.append((abs(b)-abs(a),d,a,b))
        if abs(a)>=10 and abs(b)<1: to1+=1
        if abs(a)<1 and abs(b)>1: cross+=1
    worst.sort(reverse=True)
    out.append((m,c,better,worse,same,to1,cross,nores,worst[:4]))
    print(f"{m:12s} {c:13s} better {better:3d} worse {worse:3d} same {same:3d} 10%+->under1% {to1:2d} under1%->over1% {cross:2d} no result {nores}")
    for w in worst[:4]: print('     worse:',w[1],f'{w[2]}% -> {w[3]}%')
