import sys,os
exec(open('/tmp/quick.py').read().split('engines=')[0])
deck=os.path.join('/home/claude/src/corpus',sys.argv[1])
V={'v2':{}, 'book':{'DPS_BOOK':'1'}, 'keep':{'DPS_KEEP_AS':'1'}, 'both':{'DPS_BOOK':'1','DPS_KEEP_AS':'1'}}
for nc in ('EXPLICIT','SEMI_IMPLICIT'):
    res=[]
    for name in sys.argv[2].split(','):
        for k in ('DPS_BOOK','DPS_KEEP_AS'): os.environ.pop(k,None)
        os.environ.update(V[name])
        res.append(f"{name} {run('/home/claude/src/dpsbook/openswmm','/home/claude/src/dpsbook',deck,[('SURCHARGE_METHOD','DYNAMIC_SLOT'),('NODE_CONTINUITY',nc)],timeout=300)}")
    print(f"{sys.argv[1][:40]:40s} {nc[:4]} "+'  '.join(res),flush=True)
