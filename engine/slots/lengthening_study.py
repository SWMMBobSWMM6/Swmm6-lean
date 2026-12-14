import sys,os,csv
from concurrent.futures import ProcessPoolExecutor, as_completed
exec(open('/tmp/quick.py').read().split('engines=')[0])
E524='/home/claude/src/epa524vol/swmm524vol'; E6='/home/claude/src/clean6/openswmm'; L6='/home/claude/src/clean6'
RUNS=[('524','EXTRAN','step'),('524','EXTRAN','0'),('524','EXTRAN','volmod'),('524','SLOT','step'),('524','SLOT','0'),('524','SLOT','volmod'),
      ('6','EXTRAN','step'),('6','EXTRAN','0'),('6','SLOT','step'),('6','SLOT','0'),('6','DYNAMIC_SLOT','step'),('6','DYNAMIC_SLOT','0')]
def job(a):
    d,(eng,m,v)=a
    os.environ.pop('VOL_MOD_LENGTH',None)
    opts=[('SURCHARGE_METHOD',m)]
    if v=='0': opts.append(('LENGTHENING_STEP','0'))
    if v=='volmod': os.environ['VOL_MOD_LENGTH']='1'
    deck=os.path.join('/home/claude/src/corpus',d)
    r = run(E524,'',deck,opts,timeout=20) if eng=='524' else run(E6,L6,deck,opts,timeout=20)
    return d,f'{eng}_{m}_{v}',r
if __name__=='__main__':
    decks=[x for x in open('/tmp/len_all.txt').read().split('\n') if x][::8]
    out='/home/claude/src/swmm5-xsect-lean/swmm6/engine/slots/lengthening_results.csv'
    res={}
    with ProcessPoolExecutor(2) as ex:
        futs=[ex.submit(job,(d,r)) for d in decks for r in RUNS]
        lf=open('/tmp/lenstudy.lines','a')
        for i,f in enumerate(as_completed(futs)):
            d,k,v=f.result(); res.setdefault(d,{})[k]=v
            lf.write(f'{d}\t{k}\t{v}\n'); lf.flush()
    cols=[f'{e}_{m}_{v}' for e,m,v in RUNS]
    w=csv.writer(open(out,'w')); w.writerow(['deck']+cols)
    for d in decks: w.writerow([d]+[res[d].get(c,'') for c in cols])
    print('done',len(decks))
