import sys,os
exec(open('/tmp/quick.py').read().split('engines=')[0])
deck=os.path.join('/home/claude/src/corpus',sys.argv[1]); extra=[tuple(x.split('=')) for x in sys.argv[3].split(';')] if len(sys.argv)>3 else []
for m in ('EXTRAN','SLOT','DYNAMIC_SLOT'):
  for nc in ('EXPLICIT','SEMI_IMPLICIT'):
    res=[f"{n} {run(f'/home/claude/src/{n}/openswmm',f'/home/claude/src/{n}',deck,[('SURCHARGE_METHOD',m),('NODE_CONTINUITY',nc)]+extra)}" for n in sys.argv[2].split(',')]
    print(f"{m:12s} {nc[:4]} "+'  '.join(res),flush=True)
