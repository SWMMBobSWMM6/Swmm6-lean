import sys,collections
prev={}; agg=collections.defaultdict(lambda:[0,0.0,0.0]); tprev=None; tcur=None
for ln in open(sys.argv[1]):
    if not ln.startswith('DPSS'): continue
    f=ln.split(); t=float(f[1])
    if t!=tcur: tprev,tcur=tcur,t
    j=int(f[2]); As=float(f[3]); y1=float(f[4]); y2=float(f[5]); ym=float(f[6]); yf=float(f[7]); L=float(f[8])
    s1=float(f[10]); s2=float(f[11]); vol=float(f[12]); ovol=float(f[15])
    p=prev.get(j)
    if p and p[0]==tprev:
        _,pAs,py1,py2,pym=p
        n=(y1>yf)+(y2>yf); pn=(py1>yf)+(py2>yf)
        if pAs>0 and As==0: c='As cleared'
        elif n!=pn: c=f'end crosses ({pn}->{n})'
        elif (ym>yf)!=(pym>yf): c='mid crosses'
        elif ym>yf: c=f'mid above, {n} crowned'
        else: c=f'mid below, {n} crowned'
        a=agg[c]; a[0]+=1; a[1]+=vol-ovol; a[2]+=s1*(y1-py1)+s2*(y2-py2)
    prev[j]=(t,As,y1,y2,ym)
tot=0
for k,(n,b,c) in sorted(agg.items(),key=lambda kv:-abs(kv[1][2]-kv[1][1])):
    tot+=c-b; print(f"{k:22s} steps {n:9d} booked {b:+11.1f} credited {c:+11.1f} credit-booked {c-b:+10.1f} ft3")
print(f"total credit-booked {tot:+.1f} ft3")
