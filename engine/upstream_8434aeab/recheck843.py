import os,re,subprocess,tempfile,sys
C='/home/claude/src/corpus'
E={'h843':'/home/claude/src/stock_843','s94':'/home/claude/src/stock_94c5','s598':'/home/claude/src/stock_598b','f598':'/home/claude/src/fix2_598b'}
src=open('/home/claude/check/sweep/sweep.py').read()
ns={}; exec(src.split("if __name__")[0],ns); set_option=ns['set_option']
def run(eng,deck,m,c,timeout=900):
    d=os.path.join(C,os.path.dirname(deck)); t=open(os.path.join(C,deck),errors='replace').read()
    t=set_option(set_option(t,'SURCHARGE_METHOD',m),'NODE_CONTINUITY',c)
    fd,inp=tempfile.mkstemp(suffix='.inp',dir=d);os.close(fd);open(inp,'w').write(t)
    rpt,out=inp[:-4]+'.rpt',inp[:-4]+'.out'
    try:
        subprocess.run([E[eng]+'/openswmm',inp,rpt,out],capture_output=True,timeout=timeout,cwd=d,env=dict(os.environ,LD_LIBRARY_PATH=E[eng]))
        r=open(rpt,errors='replace').read() if os.path.exists(rpt) else ''
        mm=re.search(r"Flow Routing Continuity.*?Continuity Error \(%\) \.+\s*(-?[\d.]+|nan|-nan)",r,re.S)
        return mm.group(1) if mm else 'none'
    except subprocess.TimeoutExpired: return 'timeout'
    finally:
        for f in (inp,rpt,out):
            if os.path.exists(f): os.remove(f)
decks=['EPA/Small_Pump_FM.inp','Hydraulics/pump_exam.inp','Simon_EPA/Session67_EPANET_SWMM Hazen Williams comparison.inp','Hydraulics/One_Sub_Pump_Model.inp','NCIMM_ROUTING/outletdividers.inp','EPA/air_release_valve.inp','NCIMM_ROUTING/FM_OFFSET_ISSUE.inp']
for d in decks:
  for m in ('SLOT','DYNAMIC_SLOT'):
    for c in ('EXPLICIT','SEMI_IMPLICIT'):
      r=[run(e,d,m,c) for e in ('s598','f598','h843')]
      print(f"{d.split('/')[-1][:30]:30s} {m:12s} {c:13s} 598b {r[0]:>8s}  598b+v2 {r[1]:>8s}  8434aeab {r[2]:>8s}",flush=True)
