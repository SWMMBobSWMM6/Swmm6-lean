import sys,os
exec(open('/tmp/quick.py').read().split('engines=')[0])
deck=os.path.join('/home/claude/src/corpus',sys.argv[1])
for nc in ('EXPLICIT','SEMI_IMPLICIT'):
    res=[]
    for m in sys.argv[2].split(','):
        os.environ['DPS_CREDIT_MODE']=m
        res.append(f"m{m} {run('/home/claude/src/modeledger/openswmm','/home/claude/src/modeledger',deck,[('SURCHARGE_METHOD','DYNAMIC_SLOT'),('NODE_CONTINUITY',nc)],timeout=300)}")
    print(f"{sys.argv[1][:40]:40s} {nc:13s} "+'  '.join(res),flush=True)
