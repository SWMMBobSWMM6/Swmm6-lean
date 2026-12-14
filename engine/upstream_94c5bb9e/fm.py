import os, re, sys, subprocess, tempfile
C='/home/claude/src/corpus'
E={'fix':('/home/claude/src/fix_94c5/openswmm','/home/claude/src/fix_94c5'),'old':('/home/claude/src/build6/bin/Release/openswmm','/home/claude/src/build6/bin/Release'),
   'new':('/home/claude/src/stock_94c5/openswmm','/home/claude/src/stock_94c5')}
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
def run(eng,deck,opts,timeout=900):
    exe,lib=E[eng];t=open(deck,errors='replace').read()
    for k,v in opts.items(): t=set_option(t,k,v)
    d=os.path.dirname(deck);fd,inp=tempfile.mkstemp(suffix='.inp',dir=d);os.close(fd);open(inp,'w').write(t)
    rpt,out=inp[:-4]+'.rpt',inp[:-4]+'.out'
    try:
        subprocess.run([exe,inp,rpt,out],capture_output=True,timeout=timeout,cwd=d,env=dict(os.environ,LD_LIBRARY_PATH=lib))
        r=open(rpt,errors='replace').read() if os.path.exists(rpt) else ''
        m=re.search(r"Flow Routing Continuity.*?Continuity Error \(%\) \.+\s*(-?[\d.]+|nan|-nan)",r,re.S)
        return m.group(1) if m else 'none'
    except subprocess.TimeoutExpired: return 'timeout'
    finally:
        for f in (inp,rpt,out):
            if os.path.exists(f): os.remove(f)
cases=[]
for d in ['EPA/Small_Pump_FM.inp','Hydraulics/pump_exam.inp','Simon_EPA/Session67_EPANET_SWMM Hazen Williams comparison.inp']:
    for m in ('SLOT','DYNAMIC_SLOT'):
        for c in ('EXPLICIT','SEMI_IMPLICIT'): cases.append(('S6-10',d,{'SURCHARGE_METHOD':m,'NODE_CONTINUITY':c}))
for m,c in (('DYNAMIC_SLOT','EXPLICIT'),('DYNAMIC_SLOT','SEMI_IMPLICIT'),('SLOT','EXPLICIT'),('EXTRAN','EXPLICIT')):
    cases.append(('S6-12/13','NCIMM_ROUTING/outletdividers.inp',{'SURCHARGE_METHOD':m,'NODE_CONTINUITY':c}))
for tag,d,o in cases:
    r={e:run(e,os.path.join(C,d),o) for e in ('new','fix')}
    print(f"{tag:9s} {os.path.basename(d)[:40]:40s} {o['SURCHARGE_METHOD']:12s} {o['NODE_CONTINUITY']:13s} 94c5bb9e {r['new']:>9s}%  +patch {r['fix']:>9s}%",flush=True)
