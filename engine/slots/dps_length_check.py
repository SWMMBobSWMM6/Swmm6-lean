import sys,os,csv,subprocess
from concurrent.futures import ProcessPoolExecutor
src=open('/tmp/quick.py').read().split('engines=')[0]
exec(src)
def job(a):
    d,nc,m=a
    os.environ['DPS_CREDIT_MODE']=m
    return a, run('/home/claude/src/dpsmode/openswmm','/home/claude/src/dpsmode',os.path.join('/home/claude/src/corpus',d),[('SURCHARGE_METHOD','DYNAMIC_SLOT'),('NODE_CONTINUITY',nc)],timeout=180)
if __name__=='__main__':
    decks=[d for d in open('/tmp/len_decks.txt').read().split('\n') if d]
    clean={(r[0],r[2]):r[3] for r in csv.reader(open('/home/claude/src/swmm5-xsect-lean/swmm6/engine/slots/dps_results.csv')) if len(r)>3 and r[1]=='DYNAMIC_SLOT'}
    jobs=[(d,nc,m) for d in decks for nc in ('EXPLICIT','SEMI_IMPLICIT') for m in ('0','6')]
    res={}
    with ProcessPoolExecutor(2) as ex:
        for a,v in ex.map(job,jobs): res[a]=v
    w=csv.writer(open('/home/claude/src/swmm5-xsect-lean/swmm6/engine/slots/dps_length_results.csv','w'))
    w.writerow(['deck','continuity','stock','half_mod_length','half_true_length'])
    for d in decks:
        for nc in ('EXPLICIT','SEMI_IMPLICIT'):
            w.writerow([d,nc,clean.get((d,nc),''),res[(d,nc,'0')],res[(d,nc,'6')]])
