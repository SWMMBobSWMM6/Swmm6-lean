"""Corpus sample at 94c5bb9e: stock against s6_open_on_94c5bb9e.patch.
SLOT and DYNAMIC_SLOT, EXPLICIT and SEMI_IMPLICIT, each deck's own step, 20 s per run."""
import os, re, sys, subprocess, tempfile, csv
from multiprocessing import Pool
C='/home/claude/src/corpus'
E={'stock':'/home/claude/src/stock_94c5','fix':'/home/claude/src/fix_94c5','fix2':'/home/claude/src/fix2_94c5','s598':'/home/claude/src/stock_598b','f598':'/home/claude/src/fix2_598b'}
for a in sys.argv[2:]:
    k,v=a.split('='); E[k]=v
def set_option(text,key,val):
    out,in_opt,done=[],False,False
    for ln in text.split('\n'):
        s=ln.strip().upper()
        if s.startswith('['):
            if in_opt and not done: out.append(f'{key} {val}');done=True
            in_opt=s.startswith('[OPTIONS]');out.append(ln);continue
        if in_opt and s.split()[:1]==[key]: out.append(f'{key} {val}');done=True;continue
        out.append(ln)
    if not done: out.append(f'\n[OPTIONS]\n{key} {val}')
    return '\n'.join(out)
def run(job):
    deck,m,c,eng=job; d=os.path.join(C,os.path.dirname(deck))
    t=open(os.path.join(C,deck),errors='replace').read()
    t=set_option(set_option(t,'SURCHARGE_METHOD',m),'NODE_CONTINUITY',c)
    fd,inp=tempfile.mkstemp(suffix='.inp',dir=d);os.close(fd);open(inp,'w').write(t)
    rpt,out=inp[:-4]+'.rpt',inp[:-4]+'.out'
    try:
        subprocess.run([E[eng]+'/openswmm',inp,rpt,out],capture_output=True,timeout=20,cwd=d,env=dict(os.environ,LD_LIBRARY_PATH=E[eng]))
        r=open(rpt,errors='replace').read() if os.path.exists(rpt) else ''
        mm=re.search(r"Flow Routing Continuity.*?Continuity Error \(%\) \.+\s*(-?[\d.]+|nan|-nan)",r,re.S)
        v=mm.group(1) if mm else 'none'
    except subprocess.TimeoutExpired: v='timeout'
    finally:
        for f in (inp,rpt,out):
            if os.path.exists(f): os.remove(f)
    return (deck,m,c,eng,v)
if __name__=='__main__':
    decks=[l.strip() for l in open('decks.txt') if l.strip()]
    engs=sys.argv[1].split(',')
    jobs=[(d,m,c,e) for d in decks for m in ('SLOT','DYNAMIC_SLOT') for c in ('EXPLICIT','SEMI_IMPLICIT') for e in engs]
    fn='sweep_%s.csv'%'_'.join(engs); done=set()
    if os.path.exists(fn):
        rows=[r for r in csv.reader(open(fn)) if len(r)==5][1:]
        done={tuple(r[:4]) for r in rows}
        fh=open(fn,'w'); w=csv.writer(fh); w.writerow(['deck','method','continuity','engine','cont']); w.writerows(rows)
    else:
        fh=open(fn,'w'); w=csv.writer(fh); w.writerow(['deck','method','continuity','engine','cont'])
    jobs=[j for j in jobs if j not in done]; print('todo',len(jobs),flush=True)
    with Pool(2) as p:
        for i,r in enumerate(p.imap_unordered(run,jobs,chunksize=4)):
            w.writerow(r); fh.flush()
            if i%200==0: print(i,len(jobs),flush=True)
