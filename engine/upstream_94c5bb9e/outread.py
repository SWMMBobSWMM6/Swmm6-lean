import struct
class Out:
    def __init__(s,fn):
        b=open(fn,'rb').read(); s.b=b
        idpos,inpos,outpos,nper,err,magic=struct.unpack('6i',b[-24:])
        _,ver,fu,ns,nn,nl,npo=struct.unpack('7i',b[:28])
        s.ns,s.nn,s.nl,s.nper=ns,nn,nl,nper
        p=idpos; names=[]
        for _ in range(ns+nn+nl+npo):
            n=struct.unpack('i',b[p:p+4])[0]; names.append(b[p+4:p+4+n].decode()); p+=4+n
        s.sub=names[:ns]; s.nodes=names[ns:ns+nn]; s.links=names[ns+nn:ns+nn+nl]
        p=inpos
        def ints(k):
            nonlocal p; v=struct.unpack(f'{k}i',b[p:p+4*k]); p+=4*k; return v
        c=ints(1)[0]; ints(c); p+=4*c*ns
        c=ints(1)[0]; ints(c); p+=4*c*nn
        c=ints(1)[0]; ints(c); p+=4*c*nl
        s.nsv=ints(1)[0]; ints(s.nsv); s.nnv=ints(1)[0]; ints(s.nnv); s.nlv=ints(1)[0]; ints(s.nlv); s.nyv=ints(1)[0]; ints(s.nyv)
        s.start=struct.unpack('d',b[p:p+8])[0]; s.step=struct.unpack('i',b[p+8:p+12])[0]
        s.outpos=outpos; s.rec=8+4*(ns*s.nsv+nn*s.nnv+nl*s.nlv+s.nyv)
    def node(s,name,var,t):
        i=s.nodes.index(name); o=s.outpos+t*s.rec+8+4*(s.ns*s.nsv+i*s.nnv+var); return struct.unpack('f',s.b[o:o+4])[0]
    def link(s,name,var,t):
        i=s.links.index(name); o=s.outpos+t*s.rec+8+4*(s.ns*s.nsv+s.nn*s.nnv+i*s.nlv+var); return struct.unpack('f',s.b[o:o+4])[0]
