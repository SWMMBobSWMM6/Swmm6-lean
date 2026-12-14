import sys,os,csv
from concurrent.futures import ProcessPoolExecutor, as_completed
exec(open('/tmp/quick.py').read().split('engines=')[0])
E6='/home/claude/src/divtest/openswmm'; L6='/home/claude/src/divtest'; E5='/home/claude/src/epa524div/swmm524div'
RUNS=[]
for m in ('SLOT','DYNAMIC_SLOT'):
    for nc in ('EXPLICIT','SEMI_IMPLICIT'):
        for dv in ('0','1'): RUNS.append(('6',m,nc,dv))
for dv in ('0','1'): RUNS.append(('524','SLOT','-',dv))
RUNS.append(('6','EXTRAN','EXPLICIT','0')); RUNS.append(('524','EXTRAN','-','0'))
def job(a):
    d,(eng,m,nc,dv)=a
    os.environ.pop('S610_DIV',None)
    if dv=='1': os.environ['S610_DIV']='1'
    opts=[('SURCHARGE_METHOD',m)]+([('NODE_CONTINUITY',nc)] if eng=='6' else [])
    deck=os.path.join('/home/claude/src/corpus',d)
    r=run(E6,L6,deck,opts,timeout=40) if eng=='6' else run(E5,'',deck,opts,timeout=40)
    return d,f'{eng}|{m}|{nc}|{dv}',r
if __name__=='__main__':
    decks=[x for x in open('/tmp/div_decks.txt').read().split('\n') if x]
    lf=open('/tmp/divstudy.lines','w')
    with ProcessPoolExecutor(2) as ex:
        for f in as_completed([ex.submit(job,(d,r)) for d in decks for r in RUNS]):
            d,k,v=f.result(); lf.write(f'{d}\t{k}\t{v}\n'); lf.flush()
    print('done')
