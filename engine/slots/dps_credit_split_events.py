import sys,collections
CF=7.48052/1e6
prev={}; agg=collections.defaultdict(lambda:[0,0.0,0.0])
for ln in open(sys.argv[1]):
    if not ln.startswith('DPSS'): continue
    f=ln.split(); j=int(f[2]); As,y1,y2,ym,yf,L,Ts,s1,s2,vol=map(float,f[3:13])
    p=prev.get(j)
    if p:
        pAs,py1,py2,pym,pvol=p
        dV=vol-pvol; cred=s1*(y1-py1)+s2*(y2-py2)
        na,pna=(y1>yf)+(y2>yf),(py1>yf)+(py2>yf)
        if (pAs>0 and As==0): case='As reset (drop)'
        elif na!=pna: case='end crosses crown'
        elif (ym>yf)!=(pym>yf): case='mid crosses crown'
        elif ym>yf: case=f'mid above, {na} ends above'
        else: case=f'mid below, {na} ends above'
        a=agg[(j,case)]; a[0]+=1; a[1]+=dV; a[2]+=cred
    prev[j]=(As,y1,y2,ym,vol)
tot=0
for k in sorted(agg):
    n,dV,c=agg[k]; tot+=c-dV
    print(f"link {k[0]:3d} {k[1]:22s} steps {n:7d} booked {dV*CF:+.5f} credited {c*CF:+.5f} credit-booked {(c-dV)*CF:+.5f} MG")
print(f"total credit-booked {tot*CF:+.5f} MG")
