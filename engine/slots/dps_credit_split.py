import sys,collections
prev={}; agg=collections.defaultdict(lambda: collections.defaultdict(float)); names={}
CF=1/1e6*7.48052  # ft3 -> MG
for ln in open(sys.argv[1]):
    if not ln.startswith('DPSS'): continue
    f=ln.split(); t=float(f[1]); j=int(f[2]); As,y1,y2,ym,yf,L,Ts,s1,s2,vol=map(float,f[3:13])
    p=prev.get(j)
    if p:
        pt,pAs,py1,py2,pym=p
        # assumed continuous logging; if gap, previous As effectively 0 after drop
        booked=L*(As-pAs)
        c1 = s1*(y1-py1) if y1>yf else 0.0
        c2 = s2*(y2-py2) if y2>yf else 0.0
        a1,a2,am=y1>yf,y2>yf,ym>yf
        case = 'both' if a1 and a2 else ('one,mid>crown' if am else ('one,mid<crown' if (a1 or a2) else 'none above'))
        a=agg[(j,case)]; a['n']+=1; a['booked']+=booked; a['cred']+=c1+c2
    prev[j]=(t,As,y1,y2,ym)
    # drop happens right after this log if ym<=yf (As reset): emulate
    if not (ym>yf and As>0): prev[j]=(t,0.0,y1,y2,ym); agg[(j,'drop')]['booked']+=-L*As; agg[(j,'drop')]['n']+=1 if As>0 else 0
for k in sorted(agg):
    a=agg[k]
    print(f"link {k[0]:3d} {k[1]:16s} steps {int(a['n']):7d} booked {a['booked']*CF:+.5f} MG credited {a['cred']*CF:+.5f} MG  diff {(a['cred']-a['booked'])*CF:+.5f}")
