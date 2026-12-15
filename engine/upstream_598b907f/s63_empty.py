import sys, os, tempfile
H='/home/claude/src/swmm5-xsect-lean/swmm6/engine/dps'; sys.path.insert(0,H); sys.path.insert(0,os.path.join(H,'..','common'))
import dps_model, run2
d=tempfile.mkdtemp(); f=os.path.join(d,'s.inp')
for eng in ('new','s598','f598'):
    row=[]
    for m,c in (("SLOT","EXPLICIT"),("SLOT","SEMI_IMPLICIT"),("DYNAMIC_SLOT","EXPLICIT"),("DYNAMIC_SLOT","SEMI_IMPLICIT")):
        dps_model.make(f,m,c,"NO",0.9,1,101.0); t=run2.run(f'/home/claude/bin/e6{eng}',f)
        init=run2.row(t,"Flow Routing Continuity","Initial Stored Volume")
        row.append(f"{m[:4]}/{c[:4]} {run2.cont(t):7.3f}% init {init[-1] if init else '?'}")
    print(eng,' | '.join(row))
