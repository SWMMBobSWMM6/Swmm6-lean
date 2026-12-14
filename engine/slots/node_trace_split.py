import sys,collections
agg=collections.defaultdict(lambda:[0,0.0])
for ln in open(sys.argv[1]):
    if not ln.startswith('NODE'): continue
    parts=ln.split('|'); h=parts[0].split(); yo,y,dV,A=map(float,h[2:6])
    share=0; key=[]
    for p in parts[1:]:
        f=p.split(); j=f[0]; cls=int(f[1]); sa,y1,y2,ym,dVl,q,yf=map(float,f[2:9])
        share+=0.5*dVl
        n=(y1>yf)+(y2>yf); key.append(f"{j}:n{n}{'M' if ym>yf else 'm'}")
    a=agg[' '.join(key)]; a[0]+=1; a[1]+=dV-share
for k,v in sorted(agg.items(),key=lambda kv:-abs(kv[1][1]))[:8]: print(f"{k:30s} steps {v[0]:7d} recv-booked {v[1]:+9.1f} ft3")
print('total',sum(v[1] for v in agg.values()))
