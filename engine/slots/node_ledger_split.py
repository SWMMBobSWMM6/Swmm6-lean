import sys,collections
agg=collections.defaultdict(lambda:[0,0.0,0.0,0.0])
for ln in open(sys.argv[1]):
    if not ln.startswith('NODE'): continue
    parts=ln.split('|'); h=parts[0].split(); yo,y,dV,A=map(float,h[2:6])
    links=[]
    for p in parts[1:]:
        f=p.split(); links.append((f[0],int(f[1]),*map(float,f[2:])))
    share=sum(0.5*l[6] for l in links)
    l16=[l for l in links if l[0]=='L16'][0]; l13=[l for l in links if l[0]=='L13'][0]
    y1,y2,ym,yf=l16[3],l16[4],l16[5],l16[8]
    key=(f"L13 cls{l13[1]}",f"L16 cls{l16[1]}", 'DIV crowned' if y2>yf else 'DIV below', 'mid>crown' if ym>yf else 'mid<=crown')
    a=agg[key]; a[0]+=1; a[1]+=dV-share; a[2]+=dV; a[3]+=A*(y-yo)
tot=0
for k,v in sorted(agg.items(),key=lambda kv:-abs(kv[1][1])):
    tot+=v[1]; print(f"{' '.join(k):55s} steps {v[0]:6d} recv-booked {v[1]:+11.1f}  recv {v[2]:+11.1f}  A*dy {v[3]:+11.1f} ft3")
print('total',tot)
