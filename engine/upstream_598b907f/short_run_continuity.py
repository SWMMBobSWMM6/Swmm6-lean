import sys,os,re,subprocess,datetime
argv=sys.argv[:]; sys.argv=sys.argv[:2]; sys.path.insert(0,'/home/claude/check/sweep'); from sweep import set_option; sys.argv=argv
C='/home/claude/src/corpus'
deck,m,c,mins=sys.argv[1],sys.argv[2],sys.argv[3],int(sys.argv[4])
t=open(os.path.join(C,deck),errors='replace').read()
sd=re.search(r'^\s*START_DATE\s+(\S+)',t,re.M|re.I).group(1); st=re.search(r'^\s*START_TIME\s+(\S+)',t,re.M|re.I).group(1)
mo,dd,yy=map(int,sd.split('/')); hms=[int(x) for x in st.split(':')]+[0,0]
s=datetime.datetime(yy,mo,dd,hms[0],hms[1],hms[2]); e=s+datetime.timedelta(minutes=mins)
t=set_option(set_option(t,'SURCHARGE_METHOD',m),'NODE_CONTINUITY',c)
t=set_option(set_option(t,'END_DATE',e.strftime('%m/%d/%Y')),'END_TIME',e.strftime('%H:%M:%S'))
d=os.path.join(C,os.path.dirname(deck)); inp=os.path.join(d,'_short.inp'); open(inp,'w').write(t)
out=[]
for en in ('e6new','e6s598'):
    subprocess.run(['/home/claude/bin/'+en,inp,'/tmp/reg/s.rpt','/tmp/reg/s.out'],cwd=d,capture_output=True,timeout=300)
    r=open('/tmp/reg/s.rpt',errors='replace').read(); blk=r[r.find('Flow Routing Continuity'):][:1400]
    g=lambda k: re.search(k+r' \.+\s+(-?[\d.]+)',blk).group(1)
    out.append('%s init %s final %s err %s'%(en,g('Initial Stored Volume'),g('Final Stored Volume'),g(r'Continuity Error \(%\)')))
os.remove(inp); print(deck.split('/')[-1],mins,'min |',' | '.join(out))
