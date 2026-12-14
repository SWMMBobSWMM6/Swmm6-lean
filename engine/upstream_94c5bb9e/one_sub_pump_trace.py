"""One_Sub_Pump_Model under SLOT EXPLICIT: stock 94c5bb9e against the first open patch (v1).
Prints JCT-14's head, ORI-13 and CDT-15 flows from hour 55.7, where the two runs part.
usage: python3 one_sub_pump_trace.py STOCK.out PATCH_V1.out"""
import sys
from outread import Out
A, B = Out(sys.argv[1]), Out(sys.argv[2])
first = next(t for t in range(A.nper) if abs(A.node('JCT-14', 1, t) - B.node('JCT-14', 1, t)) > 0.05)
for t in range(max(0, first - 3), first + 12):
    print(f"{t*A.step/3600:7.2f} h  DAM2 {B.node('DAM2',1,t):7.3f}  JCT-14 stock {A.node('JCT-14',1,t):7.3f} v1 {B.node('JCT-14',1,t):7.3f}"
          f"  ORI-13 {A.link('ORI-13',0,t):6.3f} {B.link('ORI-13',0,t):6.3f}  CDT-15 {A.link('CDT-15',0,t):6.3f} {B.link('CDT-15',0,t):6.3f}")
